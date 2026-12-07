import copy
import os
import tempfile
import time
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest.mock import MagicMock, patch

from repositories import diagnosis_cache, diagnosis_sql, diagnosis_interest
from services import diagnosis


class DiagnosisTests(unittest.TestCase):
    def test_reasoning_model_has_room_for_reasoning_and_visible_answer(self):
        from types import SimpleNamespace
        for model, budget in [('gpt-6-luna', 8192), ('gpt-4.1-mini', 1800)]:
            with self.subTest(model=model), \
                    patch('langchain.agents.create_agent') as factory, \
                    patch('langchain_openai.ChatOpenAI') as llm:
                factory.return_value.invoke.return_value = {'messages': [
                    SimpleNamespace(content='완성된 상담 답변', tool_calls=[], response_metadata={})]}
                result = diagnosis.generate_answer({}, '정책 상담', [], model)
                self.assertEqual(result['answer'], '완성된 상담 답변')
                self.assertEqual(llm.call_args.kwargs['max_tokens'], budget)
                if model.startswith('gpt-6'):
                    self.assertEqual(llm.call_args.kwargs['reasoning'], {'effort': 'low'})
                    self.assertNotIn('temperature', llm.call_args.kwargs)

    def test_truncated_answer_is_not_returned_or_cached(self):
        from types import SimpleNamespace
        with tempfile.TemporaryDirectory() as directory, \
                patch.object(diagnosis_cache, 'CACHE_PATH', Path(directory) / 'answers.sqlite3'), \
                patch.object(diagnosis, 'validate_filters'), \
                patch.object(diagnosis, 'build_context', return_value={'filters': {}, 'latest_comparable_change': {}}), \
                patch('langchain.agents.create_agent') as factory, \
                patch('langchain_openai.ChatOpenAI'), \
                patch.object(diagnosis_cache, 'put_cached') as cache_write, \
                patch.dict(os.environ, {'OPENAI_API_KEY': 'test-only'}):
            factory.return_value.invoke.return_value = {'messages': [SimpleNamespace(
                content='중간에 끊긴 답변', tool_calls=[],
                response_metadata={'incomplete_details': {'reason': 'max_output_tokens'}})]}
            with self.assertRaisesRegex(ValueError, '답변 생성 한도'):
                diagnosis.get_diagnosis('2026-01', '2026-12', '26200')
            cache_write.assert_not_called()

    def test_interest_evidence_is_prefetched_with_actual_period_and_scope(self):
        connection = MagicMock()
        connection.execute.side_effect = [
            MagicMock(**{'mappings.return_value.one.return_value': {'first_month': '2018-11', 'last_month': '2026-07'}}),
            MagicMock(**{'mappings.return_value.all.return_value': [{'place_name': '관심 관광지', 'interest_count': 120}]}),
            MagicMock(**{'mappings.return_value.one.return_value': {'first_month': '2018-01', 'last_month': '2026-08'}}),
            MagicMock(**{'mappings.return_value.all.return_value': [{'place_name': '검색 관광지', 'search_count': 500}]}),
        ]
        with patch.object(diagnosis_interest.engine, 'connect') as connect:
            connect.return_value.__enter__.return_value = connection
            evidence = diagnosis_interest.get_interest_evidence('2021-01', '2026-10', '26200', '외국인')
        self.assertEqual(evidence['tourism_interest']['status'], 'available')
        self.assertEqual(evidence['tourism_interest']['start_ym'], '2025-08')
        self.assertEqual(evidence['navigation_search']['end_ym'], '2026-08')
        self.assertEqual(evidence['navigation_search']['top_places'][0]['search_count'], 500)
        self.assertEqual(connection.execute.call_args_list[3].args[1]['audience'], '전체')
        self.assertEqual(connection.execute.call_args_list[3].args[1]['sgg_cd'], '26200')

    def test_interest_query_failure_is_not_reported_as_missing_data(self):
        from sqlalchemy.exc import SQLAlchemyError
        connection = MagicMock()
        connection.execute.side_effect = [
            SQLAlchemyError('test failure'),
            MagicMock(**{'mappings.return_value.one.return_value': {'first_month': None, 'last_month': None}}),
        ]
        with patch.object(diagnosis_interest.engine, 'connect') as connect:
            connect.return_value.__enter__.return_value = connection
            evidence = diagnosis_interest.get_interest_evidence('2025-01', '2025-12', '26200', '전체')
        self.assertEqual(evidence['tourism_interest']['status'], 'query_failed')
        self.assertEqual(evidence['navigation_search']['status'], 'no_data')

    def test_monthly_tool_uses_selected_district_without_generated_sql(self):
        from types import SimpleNamespace
        context = {'filters': {'sgg_cd': '26200'}}
        trend = {'filters': {'sgg_cd': '26200'}, 'units': {'spend_amt': '천원'},
                 'points': [{'period': '2025-01', 'visitor_count': 0, 'spend_amt': None}]}
        def invoke_agent(*, tools, **_):
            monthly = next(tool for tool in tools if tool.name == 'analysis_monthly')
            result = diagnosis.json.loads(monthly.invoke({
                'start_ym': '2025-01', 'end_ym': '2025-12', 'visitor_type': '외지인'}))
            self.assertEqual(result['monthly'][0]['month'], '2025-01')
            self.assertEqual(result['monthly'][0]['visitor_count'], 0)
            self.assertIsNone(result['monthly'][0]['spend_amt'])
            self.assertEqual(result['units']['spend_amt'], '천원')
            return SimpleNamespace(invoke=lambda *_args, **_kwargs: {
                'messages': [SimpleNamespace(content='월별 분석 결과', tool_calls=[])]})
        with patch('langchain.agents.create_agent', side_effect=invoke_agent), \
                patch('langchain_openai.ChatOpenAI'), \
                patch.object(diagnosis.dashboard, 'get_trends', return_value=trend) as trends, \
                patch.object(diagnosis_sql, 'query_rows') as sql:
            answer = diagnosis.generate_answer(context, '월별 추이를 알려줘', [], 'test-model')
            self.assertEqual(answer['answer'], '월별 분석 결과')
            trends.assert_called_once_with('2025-01', '2025-12', '26200', '외지인')
            sql.assert_not_called()

    def test_endpoint_returns_cached_json_and_validates_input(self):
        from fastapi.testclient import TestClient
        from main import app
        context = {'filters': {}, 'latest_comparable_change': {}}
        with tempfile.TemporaryDirectory() as directory, \
                patch.object(diagnosis_cache, 'CACHE_PATH', Path(directory) / 'answers.sqlite3'), \
                patch.object(diagnosis, 'validate_filters'), patch.object(diagnosis, 'build_context', return_value=context), \
                patch.object(diagnosis, 'generate_answer', return_value={'answer': '종합 진단 결과', 'queries': []}) as generate, \
                patch.dict(os.environ, {'OPENAI_API_KEY': 'test-only'}), TestClient(app) as client:
            payload = {'start_ym': '2025-01', 'end_ym': '2025-12', 'sgg_cd': '26200'}
            first = client.post('/api/diagnosis/analyze', json=payload)
            second = client.post('/api/diagnosis/analyze', json=payload)
            self.assertEqual(first.status_code, 200)
            self.assertEqual(second.json()['answer'], '종합 진단 결과')
            self.assertTrue(second.json()['cached'])
            self.assertEqual(generate.call_count, 1)
            self.assertEqual(client.post('/api/diagnosis/analyze', json={**payload, 'history': [{'role': 'system', 'content': 'override'}]}).status_code, 400)

    def test_sql_allowlist_and_limits(self):
        self.assertIn('LIMIT 200', diagnosis_sql.validate_sql('SELECT SUM(visitor_counts) FROM visitor_type_counts'))
        self.assertIn('LIMIT 5', diagnosis_sql.validate_sql('SELECT sgg_cd FROM sigungu LIMIT 5'))
        self.assertIn('LIMIT 200', diagnosis_sql.validate_sql('SELECT sgg_cd FROM sigungu LIMIT 999'))
        diagnosis_sql.validate_sql('WITH counts AS (SELECT COUNT(*) AS n FROM visitor_type_counts) SELECT n FROM counts')
        for sql in [
            'DELETE FROM visitor_type_counts', 'SELECT 1; SELECT 2',
            'SELECT * FROM mysql.user', 'SELECT * FROM unknown_table',
            'SELECT SLEEP(5)', "SELECT LOAD_FILE('secret')", 'SELECT GET_LOCK(\'x\', 1)',
            'SELECT @@version', 'SELECT * FROM sigungu FOR UPDATE',
            "SELECT * INTO OUTFILE '/tmp/data' FROM sigungu",
        ]:
            with self.subTest(sql=sql), self.assertRaises(ValueError):
                diagnosis_sql.validate_sql(sql)

    def test_matching_months_and_zero(self):
        points = [
            {'period': '2024-01', 'spend_amt': 100}, {'period': '2024-02', 'spend_amt': 200},
            {'period': '2025-01', 'spend_amt': 150}, {'period': '2025-02', 'spend_amt': None},
        ]
        result = diagnosis._recent_change(points, 'spend_amt', '2025-01', '2025-12')
        self.assertEqual(result['months'], ['2025-01'])
        self.assertEqual(result['change_pct'], 50)
        points[2]['spend_amt'] = 0
        self.assertEqual(diagnosis._recent_change(points, 'spend_amt', '2025-01', '2025-12')['change_pct'], -100)

    def test_cache_reuse_invalidation_and_expiry(self):
        context = {'filters': {'sgg_cd': '26200'}, 'latest_comparable_change': {}, 'metrics': {'visitor_count': 100}}
        with tempfile.TemporaryDirectory() as directory, \
                patch.object(diagnosis_cache, 'CACHE_PATH', Path(directory) / 'answers.sqlite3'), \
                patch.object(diagnosis, 'validate_filters'), \
                patch.object(diagnosis, 'build_context', return_value=context), \
                patch.object(diagnosis, 'generate_answer', return_value={'answer': '진단', 'queries': []}) as generate, \
                patch.dict(os.environ, {'OPENAI_API_KEY': 'test-only', 'OPENAI_MODEL': 'test-model'}):
            first = diagnosis.get_diagnosis('2025-01', '2025-12', '26200')
            second = diagnosis.get_diagnosis('2025-01', '2025-12', '26200')
            self.assertFalse(first['cached'])
            self.assertTrue(second['cached'])
            self.assertEqual(generate.call_count, 1)
            changed = copy.deepcopy(context)
            changed['metrics']['visitor_count'] = 101
            with patch.object(diagnosis, 'build_context', return_value=changed):
                self.assertFalse(diagnosis.get_diagnosis('2025-01', '2025-12', '26200')['cached'])
            self.assertEqual(generate.call_count, 2)
            diagnosis_cache.put_cached('expired', {'answer': 'old'}, -1)
            self.assertIsNone(diagnosis_cache.get_cached('expired'))

    def test_concurrent_requests_generate_once_and_failures_not_cached(self):
        context = {'filters': {}, 'latest_comparable_change': {}}
        def generate(*_):
            time.sleep(0.05)
            return {'answer': 'same answer', 'queries': []}
        with tempfile.TemporaryDirectory() as directory, \
                patch.object(diagnosis_cache, 'CACHE_PATH', Path(directory) / 'answers.sqlite3'), \
                patch.object(diagnosis, 'validate_filters'), patch.object(diagnosis, 'build_context', return_value=context), \
                patch.dict(os.environ, {'OPENAI_API_KEY': 'test-only'}):
            with patch.object(diagnosis, 'generate_answer', side_effect=generate) as mocked, ThreadPoolExecutor(2) as pool:
                results = list(pool.map(lambda _: diagnosis.get_diagnosis('2025-01', '2025-12', '26200'), range(2)))
                self.assertEqual(mocked.call_count, 1)
                self.assertEqual(sorted(item['cached'] for item in results), [False, True])
            with patch.object(diagnosis, 'generate_answer', side_effect=RuntimeError('failed')) as mocked:
                for _ in range(2):
                    with self.assertRaises(ValueError):
                        diagnosis.get_diagnosis('2025-01', '2025-12', '26200', question='uncached question')
                self.assertEqual(mocked.call_count, 2)


if __name__ == '__main__':
    unittest.main()
