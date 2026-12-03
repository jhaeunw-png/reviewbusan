from fastapi import Body
from controllers.errors import handle_service_error
from services import candidate_assistance


def get_assistance(payload: dict = Body(...)):
    return handle_service_error(candidate_assistance.get_assistance,
        payload.get('start_ym'), payload.get('end_ym'), payload.get('sgg_cd'),
        payload.get('mode', 'plan'), payload.get('question', ''), payload.get('history'), payload.get('scope', 'district'), payload.get('topic', ''))
