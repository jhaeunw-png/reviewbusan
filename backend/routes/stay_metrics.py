from fastapi import APIRouter

from controllers import stay_metrics


router = APIRouter(tags=['체류'])
router.add_api_route("/tourism/stay-metrics", stay_metrics.get_stay_metrics, methods=["GET"], summary="월별 외지인 체류시간·숙박방문 비율")
