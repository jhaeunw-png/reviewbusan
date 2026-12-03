from fastapi import Body

from controllers.errors import handle_service_error
from services import diagnosis


def get_diagnosis(payload: dict = Body(...)):
    return handle_service_error(
        diagnosis.get_diagnosis, payload.get('start_ym'), payload.get('end_ym'), payload.get('sgg_cd'),
        payload.get('visitor_type', '전체'), payload.get('question', ''), payload.get('history'),
    )
