"""DB 원장으로 재구성한 월말 시설 수와 DB에 저장된 공휴일만 사용한다."""
import pandas as pd
from sqlalchemy import text
from model_festivals import festival_features


def holiday_calendar(records, start, end):
    if records.empty:
        raise ValueError("country_holidays에 공휴일 자료가 없습니다.")
    records = records.copy()
    records["date"] = pd.to_datetime(records.holiday_date)
    records = records.drop_duplicates(["country_code", "date"])
    countries = {"KR", "JP", "CN", "US", "TW", "HK"}
    covered = {int(year) for year, rows in records.groupby(records.date.dt.year)
               if countries.issubset(set(rows.country_code))}
    calendar = pd.DataFrame({"month": pd.date_range(start, end, freq="MS")})
    # DB에 달력이 없는 연도를 공휴일 0일로 취급하지 않는다.
    calendar = calendar[calendar.month.dt.year.isin(covered)].copy()
    records["month"] = records.date.dt.to_period("M").dt.to_timestamp()
    for column, mask in [("korean_holidays", records.country_code.eq("KR")),
                         ("foreign_holidays", records.country_code.isin(countries - {"KR"}))]:
        calendar[column] = calendar.month.map(records[mask].groupby("month").size()).fillna(0).astype(int)
    return calendar


def facility_counts(records, keys, column):
    records = records.copy()
    records["license_date"] = pd.to_datetime(records.license_date, errors="coerce")
    records["closure_date"] = pd.to_datetime(records.closure_date, errors="coerce")
    records["identity"] = records.license_no.fillna("").str.strip()
    empty = records.identity.eq("")
    records.loc[empty, "identity"] = "row-" + records.index[empty].astype(str)
    original = len(records)
    records = records.sort_values("source_modified_at", na_position="first").drop_duplicates(["sgg_cd", "identity"], keep="last")
    # 폐업일이 없는 폐업 시설은 과거 존속 기간을 확정할 수 없어 제외한다.
    unknown_end = records.status_nm.fillna("").str.contains("폐업|말소|취소|만료") & records.closure_date.isna()
    missing_start = records.license_date.isna()
    usable = records[~unknown_end & ~missing_start]
    rows = []
    for code, region_keys in keys.groupby("sgg_cd"):
        region = usable[usable.sgg_cd == code]
        for month in region_keys.month:
            end = month + pd.offsets.MonthEnd(0)
            count = ((region.license_date <= end) & (region.closure_date.isna() | (region.closure_date > end))).sum()
            rows.append({"sgg_cd": code, "month": month, column: int(count)})
    return pd.DataFrame(rows), {"source_rows": original, "deduplicated_rows": len(records),
        "missing_license_date": int(missing_start.sum()), "unknown_closure_date_excluded": int(unknown_end.sum()),
        "definition": "월말 인허가일<=월말<폐업일; 현재 원장으로 재구성한 추정치, 휴업 이력은 미반영"}


def add_database_covariates(panel, connection):
    quality = {}
    for table, column in [("stays", "lodging_count"), ("restaurants", "restaurant_count")]:
        records = pd.read_sql(text(f"""SELECT sgg_cd,license_no,license_date,closure_date,status_nm,source_modified_at
            FROM {table} WHERE sgg_cd LIKE '26%'"""), connection)
        if records.empty:
            raise ValueError(f"{table}: 시설 이력 자료가 없습니다.")
        counts, quality[column] = facility_counts(records, panel[["sgg_cd", "month"]], column)
        panel = panel.merge(counts, on=["sgg_cd", "month"], validate="one_to_one")
    records = pd.read_sql(text("SELECT country_code,holiday_date FROM country_holidays"), connection)
    calendar = holiday_calendar(records, panel.month.min(), panel.month.max() + pd.DateOffset(months=3))
    if calendar.empty:
        raise ValueError("DB 공휴일 자료와 방문 자료의 공통 기간이 없습니다.")
    # 계절성처럼 예측 대상월에 대해 미리 알려진 달력값을 사용한다.
    quality["holidays"] = {"source": "country_holidays",
        "start": calendar.month.min().strftime("%Y-%m"), "end": calendar.month.max().strftime("%Y-%m"),
        "foreign_definition": "일본·중국·미국·대만·홍콩의 국가별 공휴일 일수 합; 대체공휴일 포함",
        "limitation": "DB에 저장된 6개국·지역의 연도별 달력 범위만 사용"}
    events = pd.read_sql(text("SELECT event_id,base_ym,event_type_cd,event_nm,place_nm,start_date,end_date FROM mice_events"), connection)
    if events.empty:
        raise ValueError("mice_events에 행사 자료가 없습니다.")
    regions = pd.read_sql(text("SELECT sgg_cd,sgg_nm FROM sigungu WHERE sido_cd='26'"), connection)
    places = pd.read_sql(text("SELECT place_nm,sgg_cd FROM tourism_places WHERE place_type='관광지' AND sgg_cd LIKE '26%'"), connection)
    festivals, quality["festivals"] = festival_features(events, regions, places, panel[["sgg_cd", "month"]])
    panel = panel.merge(festivals, on=["sgg_cd", "month"], how="left", validate="one_to_one")
    return panel, calendar, quality
