from fastapi import APIRouter

from controllers import diagnosis
from controllers import candidate_assistance

router = APIRouter(prefix='/diagnosis', tags=['AI 지역 진단'])
router.add_api_route('/analyze', diagnosis.get_diagnosis, methods=['POST'], summary='자동 종합진단 및 추가 질문 (결과 캐시)')
router.add_api_route('/candidate-assistance', candidate_assistance.get_assistance, methods=['POST'], summary='후보지역 활성화 방안·SQL 데이터 탐색·공식 정책 검색')
