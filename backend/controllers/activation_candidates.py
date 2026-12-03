from fastapi import Query

from controllers.errors import handle_service_error
from services import activation_candidates


def get_candidates(start_ym: str = Query(), end_ym: str = Query(), visitor_type: str = Query(default='전체')):
    return handle_service_error(activation_candidates.get_candidates, start_ym, end_ym, visitor_type)
