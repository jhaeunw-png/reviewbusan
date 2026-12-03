import uvicorn

from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routes import (
    clusters, dashboard, diagnosis, forecast, nationalities, sidos, sigungu, spending,
    stay_metrics, tourism, tourism_categories, visitors,
)
from controllers.health import get_health


app = FastAPI(
    title="외국인 관광객 패턴분석 Backend API",
    description="부산 관광의 방문·소비 분석과 지역·국가별 기준정보를 제공하는 API입니다.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "http://172.30.1.140:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

api_router = APIRouter(prefix="/api")
api_router.include_router(sidos.router)
api_router.include_router(sigungu.router)
api_router.include_router(dashboard.router)
api_router.include_router(diagnosis.router)
api_router.include_router(forecast.router)
api_router.include_router(nationalities.router)
api_router.include_router(tourism_categories.router)
api_router.include_router(visitors.router)
api_router.include_router(spending.router)
api_router.include_router(tourism.router)
api_router.include_router(stay_metrics.router)
api_router.include_router(clusters.router)
api_router.add_api_route(
    "/health", get_health, methods=["GET"], tags=["상태 확인"],
    summary="데이터베이스 연결 확인",
    description="데이터베이스에 연결해 간단한 조회가 가능한지 확인합니다.",
)
app.include_router(api_router)


if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8001, reload=True)
