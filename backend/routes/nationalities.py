from fastapi import APIRouter

from controllers import nationalities


router = APIRouter(tags=['국가'])
router.add_api_route("/nationalities", nationalities.get_nationalities, methods=["GET"], summary="국가 기준정보")
