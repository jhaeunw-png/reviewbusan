from controllers.errors import handle_service_error
from services import nationalities


def get_nationalities():
    return handle_service_error(nationalities.get_nationalities)
