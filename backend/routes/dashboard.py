from fastapi import APIRouter

from controllers import dashboard


router = APIRouter(prefix="/dashboard", tags=["관광 현황"])
router.add_api_route("/periods", dashboard.get_periods, methods=["GET"], summary="데이터별 수집 기간 조회")
router.add_api_route("/summary", dashboard.get_summary, methods=["GET"], summary="관광 주요 지표와 전년 동기간 비교")
router.add_api_route("/districts", dashboard.get_districts, methods=["GET"], summary="부산 16개 구군 지표 조회")
router.add_api_route("/rankings", dashboard.get_rankings, methods=["GET"], summary="구군별 지표 순위")
router.add_api_route("/trends", dashboard.get_trends, methods=["GET"], summary="월별·연도별 방문·소비·교통 추이")
router.add_api_route("/comparison", dashboard.get_comparison, methods=["GET"], summary="선택 지역과 부산 구군 평균 비교")
