from fastapi import APIRouter, Query
from fastapi.responses import JSONResponse
from typing import Literal
import json
from services.visitor_growth import ForecastUnavailable, get_forecast

router = APIRouter(prefix="/forecast", tags=["방문 성장률 예측"])


@router.get("/visitor-growth")
def visitor_growth(
    sgg_cd: str = Query(..., pattern=r"^\d{5}$"),
    input_mode: Literal["percent", "absolute"] = "percent",
    search_count: float | None = Query(None, ge=-30, le=1e15),
    transport_count: float | None = Query(None, ge=-30, le=1e15),
    outside_spend: float | None = Query(None, ge=-30, le=1e15),
    foreign_spend: float | None = Query(None, ge=-30, le=1e15),
    lodging_count: float | None = Query(None, ge=-30, le=1e15),
    restaurant_count: float | None = Query(None, ge=-30, le=1e15),
    population: float | None = Query(None, ge=-30, le=1e15),
    rain_days: float | None = Query(None, ge=-30, le=1e15),
    festival_count: float | None = Query(None, ge=-30, le=1e15),
    festival_days: float | None = Query(None, ge=-30, le=1e15),
    korean_holidays: float | None = Query(None, ge=-30, le=1e15),
    foreign_holidays: float | None = Query(None, ge=-30, le=1e15),
    outside_ratio: float | None = Query(None, ge=-30, le=1e15),
    foreign_ratio: float | None = Query(None, ge=-30, le=1e15),
    holiday_values: str | None = None,
):
    try:
        inputs = {"search_count": search_count, "transport_count": transport_count,
                  "outside_spend": outside_spend, "foreign_spend": foreign_spend,
                  "lodging_count": lodging_count, "restaurant_count": restaurant_count,
                  "population": population, "rain_days": rain_days,
                  "festival_count": festival_count, "festival_days": festival_days,
                  "korean_holidays": korean_holidays, "foreign_holidays": foreign_holidays,
                  "outside_ratio": outside_ratio, "foreign_ratio": foreign_ratio}
        try:
            holidays = json.loads(holiday_values) if holiday_values is not None else None
        except (TypeError, ValueError) as error:
            raise ValueError("공휴일 입력 형식을 확인해 주세요.") from error
        return get_forecast(sgg_cd, {key: value for key, value in inputs.items() if value is not None}, input_mode, holidays)
    except ForecastUnavailable as error:
        return JSONResponse(status_code=503, content={"message": str(error)})
    except ValueError as error:
        return JSONResponse(status_code=400, content={"message": str(error)})
