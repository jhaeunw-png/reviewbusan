# Backend API

```bash
cd backend
python main.py
```

환경변수는 실행 위치와 관계없이 `backend/.env`에서 읽습니다.
Swagger 문서는 `http://localhost:8000/docs`에 있습니다.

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

## 집계 기준

- 방문자 수는 월별 누적 합계이며 기간 내 고유 인원으로 해석하면 안 됩니다.
- `visitor_type`은 대시보드 **방문자 수에만** 적용됩니다. 소비·시설·교통에는
  동일한 방문자 분류가 없어 해당 필터를 적용하지 않습니다. 응답의 `spend_scope`에 표시합니다.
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
- AI 진단·요약·정책 챗봇·예측·군집화 및 가공 활성도·잠재력 점수는 구현하지 않았습니다.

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
