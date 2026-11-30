from fastapi import APIRouter

from controllers import tourism_categories


router = APIRouter(tags=['관광 업종'])
router.add_api_route("/tourism-categories", tourism_categories.get_categories, methods=["GET"], summary="관광 업종 기준정보")
