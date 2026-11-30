from fastapi import APIRouter

from controllers import spending


router = APIRouter(tags=['관광소비'])
router.add_api_route("/spending/industries", spending.get_industry_spending, methods=["GET"], summary="업종별 관광소비와 구성비")
router.add_api_route("/spending/nationalities", spending.get_spending_nationalities, methods=["GET"], summary="국적별 관광소비 순위")
