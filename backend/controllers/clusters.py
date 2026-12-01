from fastapi import Query

from controllers.errors import handle_service_error
from services import clusters


def get_clusters(
    start_ym: str = Query(description='시작월(YYYY-MM)'),
    end_ym: str = Query(description='종료월(YYYY-MM)'),
    cluster_count: int = Query(default=5, ge=2, le=6, description='군집 수. 기본값 5'),
    visitor_type: str = Query(default='전체', description='전체 / 내국인 / 외국인. 방문 수에 적용하며 나머지는 공통 지표'),
):
    return handle_service_error(clusters.get_clusters, start_ym, end_ym, cluster_count, visitor_type)
