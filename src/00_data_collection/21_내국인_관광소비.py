import os
import time

import pandas as pd
import requests
from dotenv import load_dotenv
from sqlalchemy import URL, create_engine
from tqdm import tqdm


load_dotenv("./database/.env")

PORT = os.getenv("DB_PORT")
USER = os.getenv("MYSQL_USER")
DATABASE = os.getenv("MYSQL_DATABASE")
PW = os.getenv("MYSQL_PASSWORD")
HOST = os.getenv("DB_HOST", os.getenv("HOST", "localhost"))

engine = create_engine(URL.create(
    "mysql+pymysql", username=USER, password=PW, host=HOST,
    port=int(PORT), database=DATABASE, query={"charset": "utf8mb4"},
))

# 부산 시군구 코드 목록 추출
stations = pd.read_sql(
    "SELECT sgg_cd, sgg_nm FROM sigungu WHERE sido_cd = '26' ORDER BY sgg_cd",
    con=engine,
)
engine.dispose()

url = "https://datalab.visitkorea.or.kr/visualize/getTempleteData.do"
form_data = {
    "SGG_CD": "26",
    "BASE_YM1": "201801",
    "BASE_YM2": "201801",
    "srchAreaDate": "1",
    "tabDiv": "4",
    "sggIntgYnFlag": "N",
}

# 현지인+외지인 합계가 내국인 소비. 유형별 금액은 천원 단위로 저장한다.
visitor_types = [
    ("현지인", "0", "LN_04_01_008_003_01"),
    ("외지인", "1", "LN_04_01_008_003_02"),
]

# 수집 기간: 2018년 1월부터 지난달까지
st_dt = "2018-01"
ed_dt = pd.Timestamp.today().to_period("M") - 1
months = pd.period_range(st_dt, ed_dt, freq="M")

dfs = []
empty_periods = []
error_periods = []

tasks = (
    (month, station, visitor, visitor_cd, qid)
    for month in months
    for station in stations.itertuples(index=False)
    for visitor, visitor_cd, qid in visitor_types
)
total = len(months) * len(stations) * len(visitor_types)

for month, station, visitor, visitor_cd, qid in tqdm(tasks, total=total):
    start_date = month.strftime("%Y%m")
    form_data.update({
        "SGG_CD": str(station.sgg_cd),
        "SGG_NM": f"부산광역시 {station.sgg_nm}",
        "BASE_YM1": start_date,
        "BASE_YM2": start_date,
        "touDivCd": visitor_cd,
        "qid": qid,
        "dnname": f"업종별 관광소비 추이_{visitor}",
    })

    try:
        time.sleep(0.1)
        response = requests.post(url, data=form_data, timeout=60)
        response.raise_for_status()
        data = response.json()["list"]
        if not isinstance(data, list):
            raise ValueError("응답의 list가 배열이 아닙니다.")
        if not data:
            empty_periods.append((start_date, station.sgg_cd, visitor))
            continue

        df = pd.DataFrame(data)
        if not df["BASE_YM"].astype(str).eq(start_date).all():
            raise ValueError("요청한 월과 응답 월이 다릅니다.")
        df["TOU_NUM"] = pd.to_numeric(df["TOU_NUM"], errors="raise")
        if df["TOU_NUM"].isna().any() or (df["TOU_NUM"] < 0).any():
            raise ValueError("관광소비 금액이 누락되었거나 음수입니다.")
        df["SGG_CD"] = str(station.sgg_cd)
        df["YEAR_MONTH"] = month.strftime("%Y-%m")
        df["TOU_DIV_NM"] = visitor
        df = df.drop(columns=["BASE_YM"])
        dfs.append(df[["DPTR_REGN_NM", "TOU_NUM", "SGG_CD", "YEAR_MONTH", "TOU_DIV_NM"]])
    except (requests.RequestException, ValueError, KeyError) as error:
        error_periods.append((start_date, station.sgg_cd, visitor, str(error)))

# 빈 응답과 오류 내역은 별도로 확인한다.
pd.DataFrame(empty_periods, columns=["BASE_YM", "SGG_CD", "TOU_DIV_NM"]).to_csv(
    "sources/results/내국인_관광소비_미수집.csv", index=False, encoding="utf-8-sig",
)
pd.DataFrame(error_periods, columns=["BASE_YM", "SGG_CD", "TOU_DIV_NM", "ERROR"]).to_csv(
    "sources/results/내국인_관광소비_수집오류.csv", index=False, encoding="utf-8-sig",
)
if error_periods:
    raise RuntimeError(f"{len(error_periods)}개 요청 실패로 기존 CSV를 덮어쓰지 않았습니다. 수집오류 CSV를 확인하세요.")
if not dfs:
    raise RuntimeError("수집된 현지인·외지인 관광소비 데이터가 없습니다.")

df = pd.concat(dfs, ignore_index=True)
df = df.sort_values(["YEAR_MONTH", "SGG_CD", "TOU_DIV_NM", "DPTR_REGN_NM"])
df.to_csv(
    "sources/results/내국인_관광소비.csv", index=False, encoding="utf-8-sig",
)
print(f"저장 행 수: {len(df):,}")
print(f"데이터가 없는 월·구군·유형: {len(empty_periods)}개")