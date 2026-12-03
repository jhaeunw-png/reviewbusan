from fastapi import APIRouter

from controllers import clusters, activation_candidates

router = APIRouter(tags=['관광 군집'])
router.add_api_route('/tourism/candidates', activation_candidates.get_candidates, methods=['GET'], summary='군집·DB 지표 기반 관광 활성화 후보 분류')
router.add_api_route('/tourism/clusters', clusters.get_clusters, methods=['GET'], summary='연도·방문자 유형별 지표 표준화·K-means 군집 분석')
