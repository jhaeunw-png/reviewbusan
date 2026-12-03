# Backend API

```bash
cd backend
python main.py
```

환경변수는 실행 위치와 관계없이 `backend/.env`에서 읽습니다.
Swagger 문서는 `http://localhost:8001/docs`에 있습니다.

홀리몰리 rebuild(API 8000, 개발 화면 5173)와 동시에 실행할 수 있도록
리뷰산은 API 8001, 개발 화면 5174 포트를 사용합니다.
별도로 Uvicorn을 실행할 때도 `uvicorn main:app --port 8001`을 사용합니다.

군집 분석 의존성은 `pip install -r requirements-clustering.txt`로 설치합니다.
분석 지표·축 산식·API 사용법은 [CLUSTERING.md](CLUSTERING.md)에 정리했습니다.

기존과 같이 `routes → controllers → services → repositories`의 함수 구조를 사용합니다.
DB 조회는 기존 SQLAlchemy 연결 풀과 `text()`에 바인딩한 SQL을 사용합니다.
ORM·모델 클래스·AI 호출은 사용하지 않습니다. 정상·서비스 오류 응답은 `JSONResponse`입니다.

## 파일 구성

각 기능은 `routes`, `controllers`, `services`, `repositories` 아래의 같은 이름 파일로 이어집니다.

| 파일 이름 | 담당 기능 |
| --- | --- |
| `sidos.py`, `sigungu.py` | 지역 기준정보, 구군 방문 패턴 조합 |
| `nationalities.py` | 국가 기준정보 |
| `tourism_categories.py` | 관광 업종 기준정보 |
| `visitors.py` | 성별·연령·국적·거주지별 방문자 |
| `spending.py` | 업종별·국적별 관광소비 |
| `tourism.py` | 관심 콘텐츠·내비게이션 검색 |
| `stay_metrics.py` | 체류시간·숙박방문 비율 |
| `dashboard.py` | 화면 집계·추이·순위·구군 비교 |
| `clusters.py` | 방문자 유형별 방문 수와 공통 지표 10개 표준화·K-means 군집·PCA 좌표 |

시설 수 SQL은 `repositories/facilities.py`, 수집 기간 SQL은 `repositories/periods.py`에 둡니다.
공통 SQL 실행은 `repositories/query.py`, 기간 응답 구성은 `services/responses.py`,
검증은 `services/validation.py`, JSONResponse 처리는 `controllers/errors.py`에 둡니다.
통합 `statistics.py` 파일은 사용하지 않습니다.

## 조회 API

기간이 필요한 API는 `start_ym=2025-01&end_ym=2025-12`를 전달합니다.
`sgg_cd`를 생략하면 부산 전체이며, 지정할 때는 부산 5자리 코드만 허용합니다.

| GET 경로 | 내용 | 추가 파라미터 |
| --- | --- | --- |
| `/api/sidos` | 시도 목록 | 없음 |
| `/api/sigungu` | 시군구 목록 | `sido_cd` |
| `/api/nationalities` | 국가 목록 | 없음 |
| `/api/tourism-categories` | 업종 목록, 전체 합계 항목 제외 | 없음 |
| `/api/dashboard/periods` | 테이블별 실제 수집 월 목록·최초·최종월 | 없음 |
| `/api/dashboard/summary` | 방문·소비·시설·교통 지표, 전년 동기간 증감률 | `sgg_cd`, `visitor_type` |
| `/api/dashboard/districts` | 16개 구군별 지표, 지도 색상 데이터 | `visitor_type` |
| `/api/dashboard/rankings` | 구군별 지표 순위 | `visitor_type`, `metric`, `limit=5` |
| `/api/dashboard/trends` | 방문·소비·교통 월별/연별 추이 | `sgg_cd`, `visitor_type`, `interval=month` |
| `/api/dashboard/comparison` | 선택 구군 vs 부산 구군 평균·개선 우선 지표 | **`sgg_cd` 필수**, `visitor_type` |
| `/api/visitors/demographics` | 성별·연령별 방문자와 구성비 | `sgg_cd` |
| `/api/visitors/nationalities` | 국적별 외국인 방문자 순위 | `sgg_cd`, `limit=10` |
| `/api/visitors/residences` | 출발 거주지별 방문자 순위 | `sgg_cd`, `limit=10` |
| `/api/spending/industries` | 전체 관광소비, 업종별 금액과 구성비 | `sgg_cd` |
| `/api/spending/nationalities` | 국적별 관광소비 순위 | `sgg_cd`, `limit=10` |
| `/api/tourism/interests` | 언어권별 관심 관광 콘텐츠·좌표·URL | `sgg_cd`, `language`, `limit=10` |
| `/api/tourism/navigation` | 관광지·맛집 검색 건수 순위 | `sgg_cd`, `audience_type=전체`, `place_type`, `limit=10` |
| `/api/tourism/stay-metrics` | 월별 평균 체류시간·숙박방문 비율 | `sgg_cd` |
| `/api/sigungu/visit-patterns` | 성별·연령 구성 + 관심 콘텐츠 상위 10개 | **`sgg_cd` 필수** |
| `/api/health` | DB 연결 확인 | 없음 |

```text
/api/dashboard/summary?start_ym=2025-01&end_ym=2025-12
/api/dashboard/districts?start_ym=2025-01&end_ym=2025-12&visitor_type=외국인
/api/dashboard/rankings?start_ym=2025-01&end_ym=2025-12&metric=spend_amt&limit=5
/api/dashboard/comparison?start_ym=2025-01&end_ym=2025-12&sgg_cd=26320
/api/dashboard/trends?start_ym=2021-01&end_ym=2025-12&interval=year
```

## 파라미터

- 기간: YYYY-MM, 시작월 ≤ 종료월, 최대 120개월, 연도 1901~2100.
- `visitor_type`: 전체 / 내국인 / 현지인 / 외지인 / 외국인.
  전체는 현지인+외지인+외국인, 내국인은 현지인+외지인입니다.
- `metric`: `visitor_count`, `spend_amt`, `tourism_resource_count`,
  `restaurant_count`, `stay_count`, `transport_use_count`.
- 순위의 `limit`은 1~16, 다른 순위 목록은 1~100입니다.
- `interval`: `month` / `year`.
- `language`: 내국인 / 영어권 / 일본어 / 중간체 / 중번체. 생략 시 모든 언어권 중 상위 항목.
- `audience_type`: 전체 / 현지인 / 외지인. 전체는 원천의 '전체' 행만 사용합니다.
- `place_type`: 관광지 / 맛집. 생략 시 두 유형 모두 조회합니다.

## AI 지역 진단

`POST /api/diagnosis/analyze`는 `start_ym`, `end_ym`, `sgg_cd`, `visitor_type`을 받아 종합진단을 반환합니다.
`question`을 생략하면 자동 종합진단이며, 추가 질문은 `question`과 최대 8개의 `history` (`role`, `content`)를 전달합니다.
화면 진입/필터 변경 시 자동으로 조회하고 대화 내용은 조건별로 분리합니다.

LangChain 1.x 환경에서 `pip install -r requirements-llm.txt` 후 실행합니다. `backend/.env`에 설정합니다.

```dotenv
OPENAI_API_KEY=발급받은_API_키
OPENAI_MODEL=gpt-4.1-mini
DIAGNOSIS_CACHE_TTL_SECONDS=21600
DIAGNOSIS_DATA_VERSION=1
```

지역·기간·방문자 유형, 기초/월별 지표, 질문·대화, 모델·프롬프트 버전을 해시해 `backend/.cache/diagnosis.sqlite3`에 최대 256개 결과를 저장합니다.
기본 TTL은 6시간이고 서버 재시작 후에도 재사용합니다. 주요 지표가 바뀌면 키가 바뀝니다. 세부 자료나 집계 규칙만 변경한 경우 `DIAGNOSIS_DATA_VERSION`을 올려 즉시 무효화할 수 있습니다.
동시 중복 요청은 같은 결과를 공유하며 오류는 저장하지 않습니다. 동일 질문도 대화 문맥이 다르면 별도 결과입니다.

OpenAI에는 분석용 집계 자료·선택 조건·질문·추가 조회 결과를 전달합니다. 키와 DB 접속 정보는 프롬프트에 넣지 않습니다.
SQL 도구는 분석 테이블 허용 목록, 단일 SELECT 구문 검사, DB 읽기 전용 트랜잭션, 5초/200행/4회 제한을 적용합니다.
운영 시 DB 계정도 분석 테이블의 SELECT 권한으로 제한하는 것을 권장합니다.
더미 예측은 진단에 전달하지 않습니다. 전년 비교는 양쪽 모두 자료가 있는 동일 월을 사용하므로, KPI 카드의 연도 수집분 비교와 기간이 다를 수 있습니다.

테스트: `python -m unittest discover -s tests -p test_diagnosis.py` (외부 API 호출 없음).

## 집계 기준

- 방문자 수는 월별 누적 합계이며 기간 내 고유 인원으로 해석하면 안 됩니다.
- `visitor_type`은 대시보드 방문자 수와 관광소비에 적용됩니다. 소비는 현지인·외지인을
  `domestic_tourism_category_amounts`, 외국인을 `tourism_category_amounts`에서 조회합니다.
  내국인은 현지인+외지인, 전체는 현지인+외지인+외국인입니다. 시설·교통에는 유형 필터를 적용하지 않습니다.
  군집 분석의 소비 지표와 `/api/spending/*`는 기존 외국인 소비 자료를 유지합니다.
- 소비 합계는 업종명 '전체' 행만 합산합니다. 업종별 구성에는 '전체'를 제외해 이중 합산을 막습니다.
  업종별 소비와 국적별 소비는 서로 다른 원천이므로 합쳐서 재집계하지 않습니다.
- 관광소비 금액은 저장된 천원 단위로 반환합니다. 프런트엔드에서 원은 ×1,000, 만원은 ÷10, 억원은 ÷100,000으로 표시합니다.
- `tourism_resource_count`는 `tourism_places`의 관광지 POI 수입니다.
  음식점·숙박은 현재 `영업/정상`인 시설의 고유 관리번호 수이며, 관리번호가 비어 있으면 원본 행을 셉니다.
  시설 테이블은 현재 스냅샷이므로 연도 필터로 과거 시설 수를 재구성하지 않습니다.
- 교통은 수집된 이용자 유형의 대중교통 이용 인원 합계입니다. 교통 접근성 점수가 아닙니다.
- 대시보드 방문·소비 합계는 요청한 구군·월·방문자 유형 중 누락이 있으면 `null`입니다.
  `coverage`에서 관측 수·예상 수·수집분 합계를 확인할 수 있습니다. 수집된 0은 0으로 유지합니다.
  교통은 수집분 합계와 수집된 구군·월 수를 반환합니다.
- 세부 구성·순위 API는 수집된 행을 합산하고 없는 목록은 빈 배열을 반환합니다.
  `dashboard/periods`에서 각 데이터의 실제 수집 기간을 확인할 수 있습니다.
- 월별 추이는 빈 월도 반환하며 방문·소비값은 `null`입니다. 증감률의 비교값이 0 또는 미수집이면 `null`입니다.
- 요약 API의 `comparisons`는 선택 연도의 수집분 합계와 전년도 전체 수집분 합계를 비교합니다.
  예를 들어 2026년 소비가 1~8월까지 있으면 2026년 1~8월 합계와 2025년 1~12월 합계를 비교합니다.
  양쪽 연도의 월 수를 맞추지 않으며, 미수집 월·유형은 합계에서 건너뜁니다.
  `current_total`, `previous_total`, `months`, `previous_months`, `change_pct`를 반환합니다.
  비교값이 없거나 전년도 합계가 0이면 증감률은 `null`입니다.
  상단 카드는 이 합계와 `전년 대비` 증감률을 사용합니다. 연도 선택 시 기간은 1~12월입니다.
  `metrics`는 기존 누락 검사를 유지하고, `comparisons`는 누락 여부와 무관하게 실제 수집분만 합산합니다.
  시설 수는 현재 스냅샷이므로 전년 증감을 만들지 않습니다.
- 순위 API는 선택 연도의 수집분 합계로 정렬합니다. 방문·소비의 미수집 월 때문에 전체가 null인 경우
  `coverage.observed_total`의 실제 수집분을 사용합니다. `total_metric_value`는 부산 전체 합계이며,
  TOP 5의 비중 계산에 사용할 수 있습니다. 특정 구군을 클릭해도 비교 대상은 부산 전체 16개 구군입니다.
- 지역 비교도 방문·소비는 해당 연도 수집분 합계로 비교합니다. `aggregation`은 `collected_period_total`입니다.
- 구군 평균은 값이 있는 구군의 단순평균입니다. 지표별 분모는 `average_sample_size`로 제공합니다.
  순위 동률은 같은 등수이며 미수집 지표는 등수 `null`로 뒤에 배치합니다.
- 체류시간·숙박 비율의 부산 전체 값은 수집된 구군 월 지표의 단순평균입니다.
  방문자 가중평균이나 총 방문자 대비 새로 계산한 비율이 아닙니다.
- AI 진단·정책 상담·군집화와 방문 성장률 예측은 별도 API에서 처리합니다.

## 관광 방문 성장률 예측

프로젝트 루트에서 `python src/04_modeling.py`로 정식 모델을 학습합니다.
`artifacts/visitor_growth/YYYY-MM/`에 1·2·3개월 모델, 평가 결과와
API 입력 스냅샷(`serving.json`)을 함께 저장합니다. 해당 폴더는 Git에서 제외하므로
서버 배포 시 별도로 복사하거나 같은 Python 환경에서 다시 학습해야 합니다.
추가 추론 의존성은 `pip install -r backend/requirements-forecast.txt`로 설치합니다.

`GET /api/forecast/visitor-growth?sgg_cd=26140`은 가장 최근의 완성된 정식 모델을 사용합니다.
숙박업소 수(`lodging_count`), 음식점 수(`restaurant_count`), 축제 수(`festival_count`),
개최일수(`festival_days`), 한국·해외 공휴일을 시뮬레이션 입력으로 변경할 수 있습니다.
검색량·교통 이용량·소비액·방문 비율은 관측값으로 고정하며 변경 요청은 400으로 거절합니다.
모델이 없으면 503으로 안내하며 테스트용 `visitor_growth_smoke`는 사용하지 않습니다.

화면에서는 `input_mode=absolute`로 시설 수(개소)를 전달합니다.
`factor_specs.controllable`이 참인 항목만 슬라이더를 제공합니다.
공휴일은 `holiday_values` JSON 쿼리로 대상월별 실제 일수를 변경합니다.
예: `{"2026-09":{"korean_holidays":4,"foreign_holidays":10}}`.
생략한 달과 항목은 DB 기준값을 유지하며, 한국은 월 일수·해외는 5개국 일수 합 범위의 정수만 받습니다.
생략한 변수는 기준값을 유지하고 초기화 시 모든 입력을 생략합니다.
기존 기본 모드 `percent`는 변화율 입력을 계속 지원합니다.

성장률은 현지인을 제외한 외지인+외국인 방문 수의 **전월 대비 증감률**입니다.
화면의 연도·방문자 필터와 독립적으로 모델의 최근 입력 기준월을 사용하며,
각 대상월의 기준 예측과 시나리오 예측을 반환합니다. 입력 기준월 뒤에 실제 방문 자료가
이미 수집된 경우에는 실제값도 함께 표시합니다. 시나리오는 모델 민감도이며 인과 효과가 아닙니다.
음식점·숙박업소 수는 DB 인허가·폐업일로 월말 존속 시설 수를 재구성해 사용합니다.
관리번호 중복은 제거하며 폐업일 미상인 폐업 시설은 제외합니다. 휴업·재개 이력은 없으므로
이는 과거 실제 영업 시설 수의 추정치입니다. 재구성 제외 건수는 모델 metadata에 기록합니다.
학습 입력은 **DB 조회 결과만** 사용합니다. 외부 Excel·CSV 병합 옵션과 자동 탐색은 없습니다.
공휴일도 DB의 `country_holidays`를 사용하며, 6개국·지역의 달력이 저장된 연도만 사용합니다.
해외 공휴일은 일본·중국·미국·대만·홍콩의 국가별 일수 합입니다. DB에 없는 연도는 0으로 채우지 않습니다.
강수·인구는 DB에 없어 제외합니다.
축제는 `mice_events`에서 이름에 '축제'가 있는 본행사를 추출합니다. 회의·만찬·VIP·박람회 등은 제외하며,
월별 반복 행 및 동일명·동일 기간의 중복 ID를 정리합니다. `tourism_places`의 관광지명 또는 `sigungu` 구군명으로
지역을 확인하고, 지역 미확인·복수 지역 행사는 제외합니다. 포함·제외 근거는 metadata의 `coverage.covariates.festivals.audit`에 저장합니다.
수집된 월에 지역 확인된 본행사의 중첩 수와 월내 개최일수 합을 계산하며, 미수집 월은 결측으로 둡니다.
이는 MICE 수집분 일부이며 전체 지역축제 전수가 아닙니다. 현재 POI 기반 매핑은 과거 개최지 변경을 보장하지 않습니다.
시설·검색·소비·교통·비율은 **기준월 관측값**, 공휴일·sin/cos는 **예측 대상월** 값입니다.
방문 수·성장률 이력은 학습 입력에서 제외했습니다. 구군 코드는 원핫 인코딩합니다.

재학습 후 `artifacts/visitor_growth/active_model.json`이 가리키는 완성된 모델을 API가 사용합니다.
모든 독립변수가 있는 DB의 마지막 공통 기준월을 선택합니다.
자료가 없는 변수는 metadata의 `missing_features`에 기록하며 슬라이더를 제공하지 않습니다.
metadata의 `data_source`가 `database_only`가 아닌 기존 모델은 API에서 사용하지 않습니다.

모델별 `horizons.*.importance`에는 최종 랜덤포레스트의 학습 분할 중요도와
테스트 이전에만 학습한 평가 모델의 순열 중요도(5회, MAE 증가 %p)를 저장합니다.
순열 중요도를 계산할 때 테스트 구간을 학습한 최종 모델을 사용하지 않습니다.
`training_ranges`에는 입력의 실제 학습 범위를 저장합니다. 트리 모델은 학습 범위 밖에서 선형 외삽하지 않습니다.

검증: `cd backend` 후 `python -m unittest discover -s tests -p test_visitor_growth.py`.

## 오류와 검증

- 400: 잘못된 기간·코드·유형·집계 단위·조회 개수. `{"code":400,"message":"..."}`.
- 422: 필수 쿼리 누락 또는 숫자 파라미터 형식 오류(FastAPI 검증).
- 503: DB 조회 실패. DB 내부 오류·SQL·연결 정보를 클라이언트에 노출하지 않습니다.

```bash
cd backend
python tests/check_api.py
python tests/check_api.py --live
```

검증 스크립트는 실행 환경에 `httpx` 또는 해당 Starlette 버전의 TestClient 지원 패키지가 필요합니다.
`--live`는 `backend/.env`의 DB로 SELECT만 실행합니다. 스키마나 데이터는 변경하지 않습니다.
