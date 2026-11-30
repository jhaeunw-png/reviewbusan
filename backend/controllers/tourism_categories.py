from controllers.errors import handle_service_error
from services import tourism_categories


def get_categories():
    return handle_service_error(tourism_categories.get_categories)
