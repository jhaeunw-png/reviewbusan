"""학습된 직접 예측 모델 3개를 이용한 읽기 전용 시뮬레이션."""
import json
import logging
import math
import re
from functools import lru_cache
from pathlib import Path

import joblib
import pandas as pd

MODEL_ROOT = Path(__file__).resolve().parents[2] / "artifacts" / "visitor_growth"
FACTORS = ["search_count", "transport_count", "outside_spend", "foreign_spend"]
SUPPORTED_FACTORS = FACTORS + ["lodging_count", "restaurant_count", "festival_count", "festival_days",
    "korean_holidays", "foreign_holidays", "outside_ratio", "foreign_ratio"]
POLICY_FACTORS = {"lodging_count", "restaurant_count", "festival_count", "festival_days", "korean_holidays", "foreign_holidays"}
logger = logging.getLogger(__name__)


class ForecastUnavailable(Exception):
    pass


def latest_bundle():
    # smoke 모델은 사용하지 않는다. 세 모델과 입력 스냅샷이 모두 있어야 제공한다.
    if MODEL_ROOT.exists():
        active = MODEL_ROOT / "active_model.json"
        if active.is_file():
            try:
                directory = json.loads(active.read_text(encoding="utf-8"))["directory"]
                if not re.fullmatch(r"\d{4}-\d{2}", directory):
                    raise ValueError("잘못된 모델 경로")
                folders = [MODEL_ROOT / directory]
            except (ValueError, KeyError) as error:
                raise ForecastUnavailable("사용할 예측 모델 설정을 확인해 주세요.") from error
        else:
            folders = sorted(MODEL_ROOT.iterdir(), reverse=True)
        for folder in folders:
            files = [folder / "metadata.json", folder / "serving.json"] + [
                folder / f"model_{h}m.joblib" for h in (1, 2, 3)]
            if folder.is_dir() and all(path.is_file() for path in files):
                signature = tuple(path.stat().st_mtime_ns for path in files)
                try:
                    return load_bundle(str(folder), signature)
                except Exception as error:
                    logger.exception("방문 성장률 모델을 불러오지 못했습니다.")
                    raise ForecastUnavailable("예측 모델을 불러오지 못했습니다. 모델 학습 결과를 확인해 주세요.") from error
    raise ForecastUnavailable("학습된 예측 모델이 없습니다. src/04_modeling.py를 먼저 실행해 주세요.")


@lru_cache(maxsize=2)
def load_bundle(folder, signature):
    directory = Path(folder)
    metadata = json.loads((directory / "metadata.json").read_text(encoding="utf-8"))
    if metadata.get("data_source") != "database_only":
        raise ForecastUnavailable("DB 전용 모델이 아닙니다. src/04_modeling.py로 다시 학습해 주세요.")
    serving = json.loads((directory / "serving.json").read_text(encoding="utf-8"))
    models = {h: joblib.load(directory / f"model_{h}m.joblib") for h in (1, 2, 3)}
    if serving["origin"] != metadata["origin"] or any(
        pd.Timestamp(model["origin"]).strftime("%Y-%m") != serving["origin"]
        or model["horizon_months"] != h for h, model in models.items()
    ):
        raise ValueError("모델과 입력 기준월이 일치하지 않습니다.")
    return metadata, serving, models


def get_forecast(sgg_cd, changes, input_mode="percent", holiday_values=None):
    if len(sgg_cd) != 5 or not sgg_cd.isdigit():
        raise ValueError("구군 코드를 확인해 주세요.")
    if input_mode not in ("percent", "absolute"):
        raise ValueError("입력 방식을 확인해 주세요.")
    if set(changes) & {"population", "rain_days"}:
        raise ValueError("강수·인구 변수는 DB에 없어 사용할 수 없습니다.")
    if set(changes) & (set(SUPPORTED_FACTORS) - POLICY_FACTORS):
        raise ValueError("검색·교통·소비·방문 비율은 관측값으로 고정됩니다.")
    if set(changes) - set(SUPPORTED_FACTORS) or any(
        not isinstance(value, (int, float)) or not math.isfinite(value)
        or (not -30 <= value <= 30 if input_mode == "percent" else not 0 <= value <= 1e15)
        for value in changes.values()
    ):
        raise ValueError("독립변수는 유효한 양수 또는 0, 변화율은 -30~30% 범위여야 합니다.")
    if input_mode == 'absolute' and any(value % 1 != 0 for key, value in changes.items()
        if key in {'festival_count', 'festival_days', 'korean_holidays', 'foreign_holidays'}):
        raise ValueError("축제 수·개최일수·공휴일은 정수로 입력해 주세요.")
    metadata, serving, models = latest_bundle()
    holiday_values = {} if holiday_values is None else holiday_values
    valid_periods = {(pd.Timestamp(serving["origin"]) + pd.DateOffset(months=h)).strftime("%Y-%m") for h in (1, 2, 3)}
    if not isinstance(holiday_values, dict) or set(holiday_values) - valid_periods:
        raise ValueError("예측 대상 3개월의 공휴일만 변경할 수 있습니다.")
    for period, overrides in holiday_values.items():
        if not isinstance(overrides, dict) or set(overrides) - {"korean_holidays", "foreign_holidays"}:
            raise ValueError("공휴일 입력 항목을 확인해 주세요.")
        for key, value in overrides.items():
            maximum = pd.Timestamp(period).days_in_month * (5 if key == "foreign_holidays" else 1)
            if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value) or value % 1 != 0 or not 0 <= value <= maximum:
                raise ValueError("공휴일은 해당 월의 일수 범위에서 정수로 입력해 주세요. 해외는 5개국·지역 합계입니다.")
    specs = metadata.get("factor_specs", [
        {"key": key, "label": label, "unit": unit, "scale": scale, "timing": "origin_month"}
        for key, label, unit, scale in [("search_count", "지역 검색건수", "건", 1),
            ("transport_count", "대중교통 이용인원", "명", 1),
            ("outside_spend", "외지인 관광소비", "억원", 100000),
            ("foreign_spend", "외국인 관광소비", "억원", 100000)]])
    specs = [{**item, "controllable": item["key"] in POLICY_FACTORS} for item in specs]
    factors = [item["key"] for item in specs]
    if set(changes) - set(factors):
        raise ValueError("요청한 변수는 현재 모델에 학습 자료가 없어 사용할 수 없습니다.")
    if sgg_cd not in serving["history"]:
        raise ValueError("선택한 구군의 예측 자료가 없습니다.")
    points, base_values, calendar_values = [], None, []
    any_changed = False
    for horizon, bundle in models.items():
        records = [row for row in serving["inputs"][str(horizon)] if row["sgg_cd"] == sgg_cd]
        if len(records) != 1:
            raise ForecastUnavailable("선택한 구군의 모델 입력 자료가 없습니다.")
        base = pd.DataFrame(records)[bundle["features"]]
        scenario = base.copy()
        period = (pd.Timestamp(serving["origin"]) + pd.DateOffset(months=horizon)).strftime("%Y-%m")
        for factor, value in changes.items():
            if input_mode == "absolute":
                scenario[factor] = value
            else:
                scenario[factor] *= 1 + value / 100
        for key, value in holiday_values.get(period, {}).items():
            if key not in scenario:
                raise ForecastUnavailable("공휴일 변수가 포함된 모델을 먼저 학습해 주세요.")
            scenario[key] = value
        for key in ('korean_holidays', 'foreign_holidays'):
            if key in scenario:
                maximum = pd.Timestamp(period).days_in_month * (5 if key == 'foreign_holidays' else 1)
                if not 0 <= float(scenario.iloc[0][key]) <= maximum:
                    raise ValueError("공휴일 수가 해당 대상월의 범위를 초과했습니다.")
        if all(key in scenario for key in ("outside_ratio", "foreign_ratio")):
            if float(scenario.outside_ratio.iloc[0] + scenario.foreign_ratio.iloc[0]) > 1:
                raise ValueError("외지인과 외국인 방문 비율의 합은 100% 이하여야 합니다.")
        # 한 번의 배치 추론으로 기준 예측과 시나리오 예측을 함께 계산한다.
        values = bundle["model"].predict(pd.concat([base, scenario], ignore_index=True))
        if not all(math.isfinite(float(value)) for value in values):
            raise ForecastUnavailable("예측 결과를 계산하지 못했습니다.")
        baseline = round(float(values[0]), 6)
        scenario_changed = any(float(base.iloc[0][factor]) != float(scenario.iloc[0][factor]) for factor in factors)
        any_changed = any_changed or scenario_changed
        simulated = round(float(values[1]), 6) if scenario_changed else baseline
        points.append({"period": period, "horizon": horizon,
                       "baseline": baseline, "scenario": simulated,
                       "difference_pp": round(simulated - baseline, 6),
                       "model": metadata["horizons"][str(horizon)]["selected_model"]})
        if base_values is None:
            base_values = {factor: float(base.iloc[0][factor]) for factor in factors}
            scenario_values = {factor: float(scenario.iloc[0][factor]) for factor in factors}
        calendar_values.append({"period": period, **{key: float(base.iloc[0][key]) for key in
            ("korean_holidays", "foreign_holidays") if key in base}})
    return {"sgg_cd": sgg_cd, "origin": serving["origin"],
            "data_source": metadata.get("data_source"),
            "observed_through": serving["observed_through"],
            "history": serving["history"][sgg_cd], "forecast": points,
            "base_values": base_values, "scenario_values": scenario_values,
            "factor_specs": specs, "calendar": calendar_values,
            "training_ranges": metadata["horizons"].get("1", {}).get("training_ranges", {}),
            "variable_importance": {h: info["importance"] for h, info in metadata["horizons"].items() if "importance" in info},
            "missing_features": metadata.get("missing_features", []),
            "scenario_changed": any_changed, "input_mode": input_mode, "holiday_values": holiday_values,
            "changes": changes, "growth_basis": "month_over_month"}
