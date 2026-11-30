from fastapi import APIRouter

from controllers import visitors


router = APIRouter(tags=['방문자'])
router.add_api_route("/visitors/demographics", visitors.get_demographics, methods=["GET"], summary="성별·연령별 방문자 구성")
router.add_api_route("/visitors/nationalities", visitors.get_visitor_nationalities, methods=["GET"], summary="국적별 외국인 방문자 순위")
router.add_api_route("/visitors/residences", visitors.get_residences, methods=["GET"], summary="방문자 출발 거주지 순위")
