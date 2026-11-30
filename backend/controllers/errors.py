import logging
from decimal import Decimal

from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError


logger = logging.getLogger(__name__)


def _decimal_number(value):
    return int(value) if value == value.to_integral_value() else float(value)


def handle_service_error(operation, *args, **kwargs):
    try:
        result = operation(*args, **kwargs)
        if isinstance(result, JSONResponse):
            return result
        return JSONResponse(content=jsonable_encoder(result, custom_encoder={Decimal: _decimal_number}))
    except ValueError as error:
        if len(error.args) != 2 or not isinstance(error.args[0], int):
            raise
        code, message = error.args
        return JSONResponse(
            status_code=code,
            content={"code": code, "message": message},
        )
    except SQLAlchemyError as error:
        logger.error("Database query failed: %s", type(error).__name__)
        return JSONResponse(status_code=503, content={"code": 503, "message": "데이터베이스 조회에 실패했습니다."})
