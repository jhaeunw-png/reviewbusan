from fastapi import APIRouter

from controllers import tourism


router = APIRouter(tags=['관광지'])
router.add_api_route("/tourism/foreign-interests", tourism.get_foreign_interests, methods=["GET"], summary="외국어권 관심 관광지 통합 조회")
router.add_api_route("/tourism/interests", tourism.get_interests, methods=["GET"], summary="언어권별 관심 관광 콘텐츠")
router.add_api_route("/tourism/navigation", tourism.get_navigation, methods=["GET"], summary="관광지·맛집 내비게이션 검색 순위")
