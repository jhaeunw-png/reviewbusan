from controllers.errors import handle_service_error
from services.health import check_db


def get_health():
    return handle_service_error(check_db)
