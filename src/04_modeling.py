"""월별 구군 패널로 1·2·3개월 뒤 관광 방문 성장률을 각각 학습한다.

실행: python src/04_modeling.py
특정 기준월: python src/04_modeling.py --origin 2026-08
시나리오: python src/04_modeling.py --changes '{"lodging_count":10,"restaurant_count":5}'

종속변수: (해당 월 외지인+외국인 방문 수 / 직전 월 방문 수 - 1) * 100.
예측 h개월 뒤의 전월 대비 성장률이며, 기준월 대비 누적 성장률이 아니다.
DB는 조회만 한다. 결과와 모델은 artifacts/visitor_growth에 저장한다.
"""

import argparse
import json
import sys
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sqlalchemy import text
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.compose import ColumnTransformer

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))
from db import engine  # noqa: E402
from model_covariates import add_database_covariates
from model_diagnostics import feature_diagnostics


def read_panel():
    # 각 방문 유형이 모두 수집된 월만 비율을 계산한다. 결측을 0으로 대체하지 않는다.
    queries = {
        "visitors": """
            SELECT v.sgg_cd, v.base_ym,
              SUM(CASE WHEN visitor_type='현지인' THEN visitor_counts END) local_visitors,
              SUM(CASE WHEN visitor_type='외지인' THEN visitor_counts END) outside_visitors,
              SUM(CASE WHEN visitor_type='외국인' THEN visitor_counts END) foreign_visitors
            FROM visitor_type_counts v JOIN sigungu s ON s.sgg_cd=v.sgg_cd
            WHERE s.sido_cd='26'
            GROUP BY v.sgg_cd,v.base_ym
            HAVING COUNT(DISTINCT visitor_type)=3 AND COUNT(visitor_counts)=3
        """,
        "search": """
            SELECT sgg_cd,base_ym,SUM(search_cnt) search_count
            FROM navigation_search_counts WHERE audience_type='전체'
            GROUP BY sgg_cd,base_ym
        """,
        "transport": """
            SELECT sgg_cd,base_ym,SUM(use_cnt) transport_count
            FROM public_transport_counts GROUP BY sgg_cd,base_ym
        """,
        "outside_spend": """
            SELECT d.sgg_cd,d.base_ym,SUM(d.spend_amt) outside_spend
            FROM domestic_tourism_category_amounts d
            JOIN tourism_categories c ON d.industry_id=c.industry_id
            WHERE d.visitor_type='외지인' AND c.industry_nm='전체'
            GROUP BY d.sgg_cd,d.base_ym
        """,
        "foreign_spend": """
            SELECT d.sgg_cd,d.base_ym,SUM(d.spend_amt) foreign_spend
            FROM tourism_category_amounts d
            JOIN tourism_categories c ON d.industry_id=c.industry_id
            WHERE c.industry_nm='전체' GROUP BY d.sgg_cd,d.base_ym
        """,
    }
    frames, coverage = {}, {}
    with engine.connect() as connection:
        for name, query in queries.items():
            frame = pd.read_sql(text(query), connection)
            if frame.empty:
                raise ValueError(f"{name}: 조회 결과가 없습니다. 수집 자료를 확인하세요.")
            frame["sgg_cd"] = frame["sgg_cd"].astype(str)
            frame["month"] = pd.to_datetime(frame.pop("base_ym"), format="%Y-%m")
            if frame.duplicated(["sgg_cd", "month"]).any():
                raise ValueError(f"{name}: 구군·월 중복이 있습니다.")
            coverage[name] = {"start": str(frame.month.min().date()),
                              "end": str(frame.month.max().date()), "rows": len(frame)}
            frames[name] = frame

    visitors = frames.pop("visitors")
    # 월이 누락되어도 shift가 직전 '행'을 전월로 오인하지 않도록 월별 재색인.
    index = pd.MultiIndex.from_product(
        [sorted(visitors.sgg_cd.unique()),
         pd.date_range(visitors.month.min(), visitors.month.max(), freq="MS")],
        names=["sgg_cd", "month"],
    )
    panel = visitors.set_index(["sgg_cd", "month"]).reindex(index).reset_index()
    panel["tourist_visitors"] = panel.outside_visitors + panel.foreign_visitors
    total = panel.local_visitors + panel.tourist_visitors
    panel["outside_ratio"] = panel.outside_visitors / total.where(total > 0)
    panel["foreign_ratio"] = panel.foreign_visitors / total.where(total > 0)
    previous = panel.groupby("sgg_cd").tourist_visitors.shift(1)
    panel["growth"] = (panel.tourist_visitors / previous.where(previous > 0) - 1) * 100
    for frame in frames.values():
        panel = panel.merge(frame, on=["sgg_cd", "month"], how="left", validate="one_to_one")
    with engine.connect() as connection:
        panel, calendar, quality = add_database_covariates(panel, connection)
    coverage["covariates"] = quality
    return panel.replace([np.inf, -np.inf], np.nan), coverage, calendar


NUMERIC = ["outside_ratio", "foreign_ratio", "lodging_count", "restaurant_count",
           "search_count", "transport_count", "outside_spend", "foreign_spend",
           "festival_count", "festival_days",
           "korean_holidays", "foreign_holidays",
           "target_month_sin", "target_month_cos"]
FACTOR_SPECS = {
    "search_count": ("지역 검색건수", "건", 1),
    "transport_count": ("대중교통 이용인원", "명", 1),
    "outside_spend": ("외지인 관광소비", "억원", 100000),
    "foreign_spend": ("외국인 관광소비", "억원", 100000),
    "lodging_count": ("숙박업소 수", "개소", 1),
    "restaurant_count": ("음식점 수", "개소", 1),
    "festival_count": ("지역축제 수", "개", 1),
    "festival_days": ("지역축제 개최일수", "일", 1),
    "korean_holidays": ("한국 공휴일 수", "일", 1),
    "foreign_holidays": ("해외 공휴일 수", "일", 1),
    "outside_ratio": ("외지인 방문 비율", "%", .01),
    "foreign_ratio": ("외국인 방문 비율", "%", .01),
}


def horizon_frame(panel, horizon, calendar):
    frame = panel.copy()
    frame["target_month"] = frame.month + pd.DateOffset(months=horizon)
    frame["target_month_sin"] = np.sin(2 * np.pi * frame.target_month.dt.month / 12)
    frame["target_month_cos"] = np.cos(2 * np.pi * frame.target_month.dt.month / 12)
    # target shift에 사용하는 패널은 위에서 월별로 재색인되어 있다.
    frame["target"] = frame.groupby("sgg_cd").growth.shift(-horizon)
    frame = frame.merge(calendar.rename(columns={"month": "target_month"}), on="target_month", how="left", validate="many_to_one")
    return frame.dropna(subset=[column for column in NUMERIC if column in frame])


def make_model(kind, trees, numeric):
    preprocess = ColumnTransformer([
        ("district", OneHotEncoder(handle_unknown="ignore", sparse_output=False), ["sgg_cd"]),
        ("numbers", StandardScaler(), numeric),
    ])
    estimator = (Ridge(alpha=10.0) if kind == "ridge" else
                 RandomForestRegressor(n_estimators=trees, max_depth=8,
                                       min_samples_leaf=5, max_features=0.8,
                                       random_state=42, n_jobs=-1))
    return make_pipeline(preprocess, estimator)


def scores(actual, predicted):
    return {"mae_pp": float(mean_absolute_error(actual, predicted)),
            "rmse_pp": float(np.sqrt(mean_squared_error(actual, predicted))),
            "r2": float(r2_score(actual, predicted))}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--origin", help="예측 기준월 YYYY-MM. 기본: 16개 구군의 입력이 모두 있는 마지막 월")
    parser.add_argument("--changes", default="{}", help="입력 변수별 변화율(%%) JSON")
    parser.add_argument("--holdout-months", type=int, default=12)
    parser.add_argument("--trees", type=int, default=300)
    parser.add_argument("--output", type=Path, default=ROOT / "artifacts" / "visitor_growth")
    args = parser.parse_args()
    changes = json.loads(args.changes)
    allowed = {"lodging_count", "restaurant_count", "festival_count", "festival_days", "korean_holidays", "foreign_holidays"}
    if not isinstance(changes, dict) or set(changes) - allowed:
        parser.error(f"시나리오 변수는 {sorted(allowed)}만 사용할 수 있습니다.")
    if any(not isinstance(v, (int, float)) or not np.isfinite(v) or v < -100 for v in changes.values()):
        parser.error("변화율은 -100 이상의 유한한 숫자여야 합니다.")
    if args.holdout_months < 3 or args.trees < 1:
        parser.error("holdout-months는 3 이상, trees는 1 이상이어야 합니다.")

    panel, coverage, calendar = read_panel()
    prepared = {h: horizon_frame(panel, h, calendar) for h in [1, 2, 3]}
    numeric = [column for column in NUMERIC if column in prepared[1]]
    features = ["sgg_cd"] + numeric
    if set(changes) - set(numeric):
        parser.error("시나리오에 요청한 변수의 실제 학습 자료가 없습니다.")
    district_count = panel.sgg_cd.nunique()
    complete_months = None
    for frame in prepared.values():
        counts = frame.groupby("month").sgg_cd.nunique()
        months = counts[counts == district_count].index
        complete_months = months if complete_months is None else complete_months.intersection(months)
    if complete_months.empty:
        raise ValueError("모든 구군에 공통으로 사용할 수 있는 입력 월이 없습니다.")
    origin = pd.to_datetime(args.origin, format="%Y-%m") if args.origin else complete_months.max()
    if origin not in complete_months:
        raise ValueError(f"{origin:%Y-%m}: 일부 구군의 입력이 없습니다. 마지막 공통 월: {complete_months.max():%Y-%m}")
    output = args.output / origin.strftime("%Y-%m")
    output.mkdir(parents=True, exist_ok=True)
    missing = ["population", "rain_days"]
    factor_specs = [{"key": key, "label": spec[0], "unit": spec[1], "scale": spec[2],
                     "controllable": key in allowed,
                     "timing": "target_month" if key.endswith("holidays") else "origin_month"}
                    for key, spec in FACTOR_SPECS.items() if key in numeric]
    metadata = {"origin": origin.strftime("%Y-%m"), "coverage": coverage, "schema_version": 3,
                "data_source": "database_only",
                "features": features, "factor_specs": factor_specs, "missing_features": missing,
                "source_tables": ["visitor_type_counts", "navigation_search_counts", "public_transport_counts",
                    "domestic_tourism_category_amounts", "tourism_category_amounts", "tourism_categories",
                    "stays", "restaurants", "country_holidays", "sigungu", "mice_events", "tourism_places"],
                "target": "외지인+외국인 방문 수의 전월 대비 성장률(%)",
                "spend_unit": "천원", "changes_percent": changes, "horizons": {},
                "limitations": ["검색 건수는 수집된 순위 자료의 합계이며 전체 검색량이 아닐 수 있음",
                                "시나리오는 모델 민감도이며 정책의 인과 효과가 아님",
                                "현재 DB 값 기준 검증이며 수집 지연·과거 수정 시점은 재현하지 않음",
                                "시설 수는 인허가·폐업일로 재구성한 월말 존속 시설 추정치",
                                "폐업일 미상 시설 제외 및 휴업·재개 이력 부재로 과거 실제 영업 수와 차이가 있을 수 있음",
                                "강수·인구는 DB에 없어 제외",
                                "축제는 MICE 수집분 중 DB에서 지역 확인된 본행사만 집계; 전체 지역축제 전수 아님"]}
    predictions = []
    for horizon, frame in prepared.items():
        # 과거 기준월을 지정해도 기준월 이후 정답은 학습/선정/평가에 사용하지 않는다.
        labeled = frame[(frame.target_month <= origin) & frame.target.notna()].copy()
        test_start = origin - pd.DateOffset(months=args.holdout_months - 1)
        validation_start = test_start - pd.DateOffset(months=args.holdout_months)
        train = labeled[labeled.target_month < validation_start]
        validation = labeled[(labeled.month >= validation_start) & (labeled.target_month < test_start)]
        test = labeled[labeled.month >= test_start]
        if min(train.month.nunique(), validation.month.nunique(), test.month.nunique()) < 3:
            raise ValueError(f"{horizon}개월 모델: 시간순 학습/검증/평가 자료가 부족합니다.")

        validation_scores = {}
        for kind in ["ridge", "random_forest"]:
            model = make_model(kind, args.trees, numeric)
            model.fit(train[features], train.target)
            validation_scores[kind] = scores(validation.target, model.predict(validation[features]))
        selected = min(validation_scores, key=lambda k: validation_scores[k]["mae_pp"])
        # 테스트 이전 정답만으로 재학습 후, 마지막 구간은 한 번 평가한다.
        evaluation_model = make_model(selected, args.trees, numeric)
        pre_test = labeled[labeled.target_month < test_start]
        evaluation_model.fit(pre_test[features], pre_test.target)
        test_prediction = evaluation_model.predict(test[features])
        evaluation = scores(test.target, test_prediction)
        baseline = scores(test.target, test.growth)  # 현재 성장률이 지속된다는 기준선
        test_export = test[["sgg_cd", "month", "target_month", "target"]].copy()
        test_export["prediction"] = test_prediction
        test_export["persistence_baseline"] = test.growth.to_numpy()
        test_export.to_csv(output / f"test_{horizon}m.csv", index=False, encoding="utf-8-sig")

        final_model = make_model(selected, args.trees, numeric)
        final_model.fit(labeled[features], labeled.target)
        importance = feature_diagnostics(final_model, evaluation_model, test[features], test.target,
            {**{key: value[0] for key, value in FACTOR_SPECS.items()},
             "sgg_cd": "구·군", "target_month_sin": "월 계절성(sin)", "target_month_cos": "월 계절성(cos)"})
        current = frame[frame.month == origin].copy()
        baseline_prediction = final_model.predict(current[features])
        scenario = current.copy()
        for feature, percent in changes.items():
            scenario[feature] = scenario[feature] * (1 + percent / 100)
        scenario_prediction = final_model.predict(scenario[features])
        for i, row in enumerate(current.itertuples()):
            predictions.append({"sgg_cd": row.sgg_cd, "origin": origin.strftime("%Y-%m"),
                                "horizon_months": horizon, "target_month": row.target_month.strftime("%Y-%m"),
                                "baseline_growth_pct": baseline_prediction[i],
                                "scenario_growth_pct": scenario_prediction[i],
                                "difference_pp": scenario_prediction[i] - baseline_prediction[i],
                                "observed_growth_pct": row.target})
        joblib.dump({"model": final_model, "features": features, "origin": origin,
                     "horizon_months": horizon}, output / f"model_{horizon}m.joblib")
        metadata["horizons"][str(horizon)] = {
            "selected_model": selected, "validation": validation_scores,
            "test": evaluation, "persistence_baseline": baseline,
            "train_rows": len(train), "validation_rows": len(validation), "test_rows": len(test),
            "final_training_rows": len(labeled),
            "importance": importance,
            "training_ranges": {key: {"min": float(labeled[key].min()), "max": float(labeled[key].max())}
                                for key in numeric},
            "test_origin_start": test.month.min().strftime("%Y-%m"),
            "test_target_end": test.target_month.max().strftime("%Y-%m")}
        print(f"{horizon}개월 뒤: {selected}, 테스트 MAE {evaluation['mae_pp']:.2f}%p / 기준선 {baseline['mae_pp']:.2f}%p")
        print("순열 중요도 TOP5:", [(row["label"], round(row["mae_increase_pp"], 3))
                                       for row in importance["heldout_permutation"][:5]])

    pd.DataFrame(predictions).to_csv(output / "predictions.csv", index=False, encoding="utf-8-sig")
    # API는 학습 당시 기준값을 사용한다. 요청마다 DB 전체를 다시 읽지 않는다.
    serving = {"origin": origin.strftime("%Y-%m"), "inputs": {}, "history": {},
               "observed_through": panel.month.max().strftime("%Y-%m")}
    for horizon, frame in prepared.items():
        serving["inputs"][str(horizon)] = frame.loc[frame.month == origin, features].to_dict("records")
    history = panel[(panel.month >= origin - pd.DateOffset(months=11)) &
                    (panel.month <= origin + pd.DateOffset(months=3))]
    for code, rows in history.groupby("sgg_cd"):
        serving["history"][str(code)] = [
            {"period": row.month.strftime("%Y-%m"),
             "growth": float(row.growth) if pd.notna(row.growth) else None}
            for row in rows.itertuples()]
    (output / "serving.json").write_text(json.dumps(serving, ensure_ascii=False, allow_nan=False), encoding="utf-8")
    (output / "metadata.json").write_text(json.dumps(metadata, ensure_ascii=False, indent=2), encoding="utf-8")
    active_path = args.output / "active_model.json"
    temporary = active_path.with_suffix(".tmp")
    temporary.write_text(json.dumps({"directory": output.name}), encoding="utf-8")
    temporary.replace(active_path)
    print(f"기준월 {origin:%Y-%m}, 방문 자료 마지막 월 {panel.month.max():%Y-%m}")
    print(f"독립변수: {', '.join(numeric)}")
    print("주의: 입력 자료의 공통 마지막 월을 기준으로 예측합니다. 이미 관측된 대상월은 observed_growth_pct에 표시합니다.")
    print(f"저장 위치: {output}")


if __name__ == "__main__":
    main()
