import json
import os
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from services import candidate_assistance, diagnosis, policy_search
from repositories import diagnosis_cache
from repositories.activation_candidates import less_visible_places


class CandidateAssistanceTests(unittest.TestCase):
    def test_less_visible_places_exclude_popular_and_short_coverage(self):
        records = [{'place_id': index, 'place_name': f'관광지 {index}', 'total': 100 - index,
                    'observed_months': 1 if index == 8 else 3, 'large_category_codes': 'A01,NA'} for index in range(1, 10)]
        known = {'interest': records[:5], 'interest_domestic': [records[5]], 'interest_foreign': [records[6]]}
        selected = less_visible_places(records, known, 3)
        self.assertEqual([row['place_id'] for row in selected], [9])
        self.assertEqual(selected[0]['interest_rank'], 9)

    def test_less_visible_places_require_destination_category(self):
        records = [{'place_id': index, 'place_name': str(index), 'total': 100, 'observed_months': 6,
                    'large_category_codes': codes} for index, codes in enumerate(['A05,FD', 'FD', 'AC', 'SH', None, 'A02,HS'])]
        self.assertEqual([row['place_id'] for row in less_visible_places(records, {}, 3)], [5])

    def test_resource_topic_uses_destination_planning_and_stays_on_topic(self):
        with patch.object(diagnosis, 'get_diagnosis', return_value={'answer': '관광지 활용 제안'}) as generate:
            candidate_assistance.get_assistance('2026-01', '2026-12', '26140', 'consult', '관광 자원 활용방안')
            self.assertEqual(generate.call_args.kwargs['purpose'], 'consult_resources')
            candidate_assistance.get_assistance('2026-01', '2026-12', '26140', 'consult', '좀 더 구체적으로', topic='관광 자원 활용방안')
            self.assertEqual(generate.call_args.kwargs['purpose'], 'consult_resources')
            candidate_assistance.get_assistance('2026-01', '2026-12', '26140', 'consult', '관광 활성화 예산 우선순위 선정', topic='관광 자원 활용방안')
            self.assertEqual(generate.call_args.kwargs['purpose'], 'consult_budget')

    def test_busan_consultation_drops_selected_district(self):
        with patch.object(diagnosis, 'get_diagnosis', return_value={'answer': '부산 비교'}) as generate:
            candidate_assistance.get_assistance('2026-01', '2026-12', '26140', 'consult', '예산 우선순위', [], 'busan')
        generate.assert_called_once_with('2026-01', '2026-12', None, '전체', '예산 우선순위', [], purpose='consult_city')

    def test_busan_context_contains_all_regions_not_selected_cluster_only(self):
        rows = [{'sgg_cd': str(index), 'cluster': index % 5} for index in range(16)]
        profiles = [{'cluster': 0, 'standardized_mean': {'local_pct': 1.2}}]
        result = {'regions': rows, 'months': ['2026-01'], 'method': {}, 'thresholds': {}, 'excluded': [],
                  'cluster_profiles': profiles, 'feature_labels': {'local_pct': '현지인 비율'}}
        with patch.object(candidate_assistance.activation_candidates, 'get_candidates', return_value=result):
            context = candidate_assistance.build_candidate_context('2026-01', '2026-12', None)
        self.assertIsNone(context['selected'])
        self.assertEqual(len(context['regions']), 16)
        self.assertEqual(context['same_cluster'], [])
        self.assertEqual(context['cluster_profiles'], profiles)
        self.assertEqual(context['feature_labels']['local_pct'], '현지인 비율')

    def test_busan_endpoint_never_builds_selected_district_context(self):
        from fastapi.testclient import TestClient
        from main import app
        with tempfile.TemporaryDirectory() as directory, \
                patch.object(diagnosis_cache, 'CACHE_PATH', Path(directory) / 'answers.sqlite3'), \
                patch.object(diagnosis, 'validate_filters'), \
                patch.object(diagnosis, 'build_context') as district_context, \
                patch.object(candidate_assistance, 'build_candidate_context', return_value={'regions': [{'sgg_cd': str(i)} for i in range(16)]}), \
                patch.object(diagnosis, 'generate_answer', return_value={'answer': '부산 전체 비교', 'queries': []}) as generate, \
                patch.dict(os.environ, {'OPENAI_API_KEY': 'test-only'}), TestClient(app) as client:
            response = client.post('/api/diagnosis/candidate-assistance', json={
                'start_ym': '2026-01', 'end_ym': '2026-12', 'sgg_cd': '26140', 'mode': 'consult', 'scope': 'busan', 'question': '예산 검토'})
        self.assertEqual(response.status_code, 200)
        district_context.assert_not_called()
        self.assertIsNone(response.json()['filters']['sgg_cd'])
        self.assertEqual(len(generate.call_args.args[0]['candidate_analysis']['regions']), 16)

    def test_city_scope_is_restricted_to_policy_consultation(self):
        for scope in ('unknown', []):
            with self.assertRaises(ValueError):
                candidate_assistance.get_assistance('2026-01', '2026-12', '26140', scope=scope)
        with self.assertRaises(ValueError):
            candidate_assistance.get_assistance('2026-01', '2026-12', '26140', mode='data', scope='busan')

    def test_budget_consultation_preserves_question_and_own_history(self):
        history = [{'role': 'user', 'content': '서구 상권 지원을 검토하고 있어.'}]
        with patch.object(diagnosis, 'get_diagnosis', return_value={'answer': '상담 답변'}) as generate:
            result = candidate_assistance.get_assistance('2026-01', '2026-12', '26140', 'consult', '관광 예산 우선순위 배정', history)
        self.assertEqual(result['answer'], '상담 답변')
        generate.assert_called_once_with('2026-01', '2026-12', '26140', '전체', '관광 예산 우선순위 배정', history, purpose='consult_budget')

    def test_invalid_mode_and_question_are_rejected(self):
        for mode in ['unknown', []]:
            with self.assertRaises(ValueError):
                candidate_assistance.get_assistance('2026-01', '2026-12', '26140', mode)
        with self.assertRaises(ValueError):
            candidate_assistance.get_assistance('2026-01', '2026-12', '26140', 'plan', None)

    def test_context_comes_from_server_candidate_result(self):
        selected = {'sgg_cd': '26140', 'cluster': 1}
        result = {'regions': [selected, {'sgg_cd': '26200', 'cluster': 2}], 'months': ['2026-01'],
                  'method': {}, 'thresholds': {}, 'excluded': []}
        with patch.object(candidate_assistance.activation_candidates, 'get_candidates', return_value=result):
            context = candidate_assistance.build_candidate_context('2026-01', '2026-12', '26140')
        self.assertEqual(context['selected'], selected)
        self.assertEqual(context['same_cluster'], [selected])

    def test_modes_have_separate_cached_answers(self):
        with tempfile.TemporaryDirectory() as directory, \
                patch.object(diagnosis_cache, 'CACHE_PATH', Path(directory) / 'answers.sqlite3'), \
                patch.object(diagnosis, 'validate_filters'), \
                patch.object(diagnosis, 'build_context', side_effect=lambda *_: {'filters': {}, 'latest_comparable_change': {}}), \
                patch.object(candidate_assistance, 'build_candidate_context', return_value={}), \
                patch.object(diagnosis, 'generate_answer', return_value={'answer': '실제 답변', 'queries': [], 'sources': []}) as generate, \
                patch.dict(os.environ, {'OPENAI_API_KEY': 'test-only'}):
            first = candidate_assistance.get_assistance('2026-01', '2026-12', '26140', 'plan', '질문')
            second = candidate_assistance.get_assistance('2026-01', '2026-12', '26140', 'plan', '질문')
            third = candidate_assistance.get_assistance('2026-01', '2026-12', '26140', 'data', '질문')
            with patch.dict(candidate_assistance.TASK_PROMPTS, {'plan': candidate_assistance.TASK_PROMPTS['plan'] + '\n새 응답 규칙'}):
                updated = candidate_assistance.get_assistance('2026-01', '2026-12', '26140', 'plan', '질문')
        self.assertFalse(first['cached'])
        self.assertTrue(second['cached'])
        self.assertFalse(third['cached'])
        self.assertFalse(updated['cached'])
        self.assertEqual(generate.call_count, 3)

    def test_policy_search_returns_only_official_citations_and_caps_searches(self):
        citations = [SimpleNamespace(url='https://www.busan.go.kr/test', title='부산 정책'),
                     SimpleNamespace(url='https://example.com/test', title='외부 자료')]
        response = SimpleNamespace(output=[SimpleNamespace(content=[SimpleNamespace(annotations=citations)])], output_text='정책 검색 결과')
        client = MagicMock()
        client.responses.create.return_value = response
        sources = []
        with patch('openai.OpenAI') as factory:
            factory.return_value.__enter__.return_value = client
            tool = policy_search.make_policy_tool('test-model', sources)
            result = json.loads(tool.invoke({'query': '부산 관광 정책'}))
            tool.invoke({'query': '부산 지원사업'})
            tool.invoke({'query': '추가 검색'})
        self.assertEqual(result['status'], 'available')
        self.assertEqual(len(sources), 1)
        self.assertEqual(client.responses.create.call_count, 2)

    def test_endpoint_uses_json_response(self):
        from fastapi.testclient import TestClient
        from main import app
        with patch.object(candidate_assistance, 'get_assistance', return_value={'answer': '연결됨', 'queries': []}), TestClient(app) as client:
            response = client.post('/api/diagnosis/candidate-assistance', json={'start_ym': '2026-01', 'end_ym': '2026-12', 'sgg_cd': '26140'})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['answer'], '연결됨')


if __name__ == '__main__':
    unittest.main()
