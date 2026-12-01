from fastapi import APIRouter

from controllers import clusters

router = APIRouter(tags=['관광 군집'])
router.add_api_route('/tourism/clusters', clusters.get_clusters, methods=['GET'], summary='연도·방문자 유형별 지표 표준화·K-means 군집 분석')
