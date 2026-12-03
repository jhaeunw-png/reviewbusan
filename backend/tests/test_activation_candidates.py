import copy
import unittest
from unittest.mock import patch

from services.activation_candidates import classify, get_candidates, select_priority_candidates


def fixture():
    external = [10, 20, 30, 40, 50, 60, 200, 300]
    analysis = {'points': [], 'months': ['2025-01'], 'filters': {}, 'excluded': []}
    evidence = {key: {} for key in ('visitors', 'spending', 'interest', 'navigation')}
    evidence['facilities'] = {'restaurant_count': {}}
    for index, value in enumerate(external):
        code = str(26000 + index)
        analysis['points'].append({'sgg_cd': code, 'sgg_nm': f'지역{index}', 'cluster': 1,
            'features': {'tourism_resource_count': 100, 'stay_ratio_pct': 20 if index >= 6 else 10,
                         'stay_count': 2 if index == 1 else 40, 'transport_count': 100,
                         'spend_per_visitor': 1}})
        evidence['visitors'][code] = {'total': 1000, 'external': value, 'selected_external': value, 'observed_months': 1}
        evidence['spending'][code] = {'total': [10, 20, 30, 40, 50, 60, 1000, 2000][index],
                                      'matched_external_visits': value, 'observed_months': 1,
                                      'selected_total': [10, 20, 30, 40, 50, 60, 1000, 2000][index],
                                      'matched_selected_visits': value}
        for source in ('interest', 'navigation'):
            evidence[source][code] = {'total': [10, 200, 20, 10, 10, 10, 300, 400][index], 'observed_months': 1}
        evidence['facilities']['restaurant_count'][code] = 5 if index == 1 else 100
    return analysis, evidence


class ActivationCandidateTests(unittest.TestCase):
    def test_interest_to_visit_does_not_require_inventory_or_facility_shortage(self):
        analysis, evidence = fixture()
        analysis['points'][1]['features']['tourism_resource_count'] = 0
        analysis['points'][1]['features']['stay_count'] = 40
        evidence['facilities']['restaurant_count']['26001'] = 100
        rows, _ = classify(analysis, evidence)
        self.assertEqual(rows[1]['status'], 'candidate')
        self.assertIn('interest_to_visit', [item['key'] for item in rows[1]['candidate_types']])
        self.assertEqual([row['status'] for row in rows[-2:]], ['active', 'active'])

    def test_high_volume_with_material_gaps_is_not_automatically_excluded(self):
        analysis, evidence = fixture()
        code = analysis['points'][6]['sgg_cd']
        evidence['visitors'][code]['selected_external'] = 1
        analysis['points'][6]['features']['stay_count'] = 1
        evidence['facilities']['restaurant_count'][code] = 1
        self.assertEqual(classify(analysis, evidence)[0][6]['status'], 'candidate')

    def test_missing_data_and_transport_alone_do_not_create_candidates(self):
        analysis, evidence = fixture()
        del evidence['visitors'][analysis['points'][1]['sgg_cd']]
        analysis['points'][2]['features']['transport_count'] = 1
        analysis['points'][2]['features']['tourism_resource_count'] = 0
        del evidence['interest']['26002']
        del evidence['navigation']['26002']
        rows, _ = classify(analysis, evidence)
        self.assertEqual(rows[1]['status'], 'other')
        self.assertEqual(rows[2]['status'], 'other')
        self.assertTrue(any(gap['metric'] == 'transport_count' for gap in rows[2]['gaps']))

    def test_low_search_with_resources_is_a_promotion_candidate(self):
        analysis, evidence = fixture()
        row = classify(analysis, evidence)[0][0]
        self.assertEqual(row['status'], 'candidate')
        self.assertIn('promotion', [item['key'] for item in row['candidate_types']])

    def test_high_inflow_and_low_stay_is_a_conversion_candidate(self):
        analysis, evidence = fixture()
        analysis['points'][5]['features']['stay_ratio_pct'] = 1
        analysis['points'][5]['features']['tourism_resource_count'] = 0
        del evidence['interest']['26005']
        del evidence['navigation']['26005']
        row = classify(analysis, evidence)[0][5]
        self.assertEqual(row['status'], 'candidate')
        self.assertEqual([item['key'] for item in row['candidate_types']], ['visit_to_value'])

    def test_missing_interest_is_not_treated_as_poor_promotion(self):
        analysis, evidence = fixture()
        del evidence['interest']['26000']
        del evidence['navigation']['26000']
        row = classify(analysis, evidence)[0][0]
        self.assertEqual(row['status'], 'other')

    def test_selected_conversion_uses_selected_audience_not_all_external_spending(self):
        analysis, evidence = fixture()
        code = '26005'
        evidence['spending'][code]['selected_total'] = 1
        row = classify(analysis, evidence)[0][5]
        self.assertIn('visit_to_value', [item['key'] for item in row['candidate_types']])
        self.assertEqual(row['metrics']['external_spend_per_visit'], 1)
        self.assertAlmostEqual(row['metrics']['selected_spend_per_visit'], 1 / 60)

    def test_small_clusters_use_busan_median_and_proxy_spending_is_not_used(self):
        analysis, evidence = fixture()
        analysis['points'][1]['cluster'] = 2
        original = classify(analysis, evidence)[0][1]
        self.assertEqual(original['comparison_basis'], '부산 구·군 중앙값')
        analysis['points'][1]['features']['spend_per_visitor'] = 999999
        self.assertEqual(classify(analysis, evidence)[0][1]['status'], original['status'])

    def test_priority_selection_caps_qualified_regions_and_preserves_active(self):
        analysis, evidence = fixture()
        rows, thresholds = classify(analysis, evidence)
        template = next(row for row in rows if row['status'] == 'candidate')
        candidates = [dict(copy.deepcopy(template), sgg_cd=str(index)) for index in range(10)]
        active = next(row for row in rows if row['status'] == 'active')
        count = select_priority_candidates(candidates + [active], thresholds)
        self.assertEqual(count, 10)
        self.assertEqual(sum(row['status'] == 'candidate' for row in candidates), 4)
        self.assertEqual(active['status'], 'active')
        self.assertEqual([row['priority_rank'] for row in candidates[:4]], [1, 2, 3, 4])

    def test_priority_selection_reserves_each_type_before_filling_fourth_slot(self):
        analysis, evidence = fixture()
        rows, thresholds = classify(analysis, evidence)
        template = next(row for row in rows if row['status'] == 'candidate')
        candidates = []
        for index, key in enumerate(['promotion', 'interest_to_visit'] + ['visit_to_value'] * 5):
            row = copy.deepcopy(template)
            row['sgg_cd'] = str(index)
            row['candidate_types'] = [{'key': key, 'label': key, 'low_channels': ['관심 콘텐츠 조회']}]
            row['gaps'] = [{'metric': 'stay_ratio_pct', 'gap_pct': -90}]
            candidates.append(row)
        select_priority_candidates(candidates, thresholds)
        chosen = [row for row in candidates if row['status'] == 'candidate']
        self.assertEqual(len(chosen), 4)
        self.assertEqual({row['representative_type']['key'] for row in chosen if 'representative_type' in row},
                         {'promotion', 'interest_to_visit', 'visit_to_value'})
        self.assertEqual(len({row['sgg_cd'] for row in chosen}), 4)

    def test_representative_assignment_preserves_only_available_type_member(self):
        analysis, evidence = fixture()
        rows, thresholds = classify(analysis, evidence)
        template = next(row for row in rows if row['status'] == 'candidate')
        shared, promotion_only = copy.deepcopy(template), copy.deepcopy(template)
        shared['sgg_cd'], promotion_only['sgg_cd'] = '1', '2'
        shared['candidate_types'] = [{'key': key, 'label': key, 'low_channels': ['관심 콘텐츠 조회']}
                                     for key in ['promotion', 'interest_to_visit']]
        promotion_only['candidate_types'] = shared['candidate_types'][:1]
        select_priority_candidates([shared, promotion_only], thresholds)
        self.assertEqual(shared['representative_type']['key'], 'interest_to_visit')
        self.assertEqual(promotion_only['representative_type']['key'], 'promotion')

    def test_priority_selection_does_not_fill_unqualified_slots(self):
        analysis, evidence = fixture()
        rows, thresholds = classify(analysis, evidence)
        candidate = next(row for row in rows if row['status'] == 'candidate')
        self.assertEqual(select_priority_candidates([candidate], thresholds), 1)
        self.assertEqual(candidate['status'], 'candidate')

    def test_queries_use_exact_cluster_months(self):
        analysis, evidence = fixture()
        with patch('services.activation_candidates.clusters.get_clusters', return_value=analysis), \
                patch('services.activation_candidates.activation_candidates.get_evidence', return_value=copy.deepcopy(evidence)) as query:
            result = get_candidates('2025-01', '2025-12', '외국인')
            query.assert_called_once_with(['2025-01'], '외국인')
            self.assertEqual(sum(result['counts'].values()), 8)

    def test_cluster_wide_weakness_is_checked_against_busan_too(self):
        analysis, evidence = fixture()
        for index in (0, 1, 2):
            analysis['points'][index]['cluster'] = 2
            analysis['points'][index]['features']['stay_count'] = 2
        rows, _ = classify(analysis, evidence)
        gap = next(gap for gap in rows[1]['gaps'] if gap['metric'] == 'stay_count')
        self.assertEqual(gap['comparison_basis'], '부산 구·군 중앙값')
        self.assertEqual(rows[1]['status'], 'candidate')

    def test_endpoint_returns_json(self):
        from fastapi.testclient import TestClient
        from main import app
        with patch('controllers.activation_candidates.activation_candidates.get_candidates', return_value={'regions': []}), TestClient(app) as client:
            response = client.get('/api/tourism/candidates', params={'start_ym': '2025-01', 'end_ym': '2025-12'})
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json(), {'regions': []})
            self.assertIn('application/json', response.headers['content-type'])

    def test_equal_regions_are_not_forced_into_active_or_candidate_categories(self):
        analysis, evidence = fixture()
        for point in analysis['points']:
            code = point['sgg_cd']
            point['features']['stay_count'] = 40
            point['features']['stay_ratio_pct'] = 10
            evidence['facilities']['restaurant_count'][code] = 100
            evidence['visitors'][code].update(external=100, selected_external=100)
            evidence['spending'][code]['total'] = 100
            evidence['spending'][code].update(selected_total=100, matched_selected_visits=100, matched_external_visits=100)
            evidence['interest'][code]['total'] = 100
            evidence['navigation'][code]['total'] = 100
        rows, _ = classify(analysis, evidence)
        self.assertTrue(all(row['status'] == 'other' for row in rows))

    def test_each_strict_activity_gate_can_block_automatic_exclusion(self):
        for change in ('low_conversion', 'low_stay', 'incomplete_data', 'low_external_spending'):
            with self.subTest(change=change):
                analysis, evidence = fixture()
                code = analysis['points'][6]['sgg_cd']
                if change == 'low_conversion':
                    evidence['spending'][code]['matched_external_visits'] = 100000
                elif change == 'low_stay':
                    analysis['points'][6]['features']['stay_ratio_pct'] = 1
                elif change == 'incomplete_data':
                    analysis['months'].append('2025-02')
                else:
                    evidence['spending'][code]['total'] = 1
                row = classify(analysis, evidence)[0][6]
                self.assertNotEqual(row['status'], 'active')
                self.assertTrue(any(not check['passed'] for check in row['active_checks']))

    def test_legacy_total_spending_is_not_a_maturity_signal(self):
        analysis, evidence = fixture()
        row = classify(analysis, evidence)[0][6]
        self.assertTrue(all(check['passed'] for check in row['active_checks']))
        self.assertIn('external_spending_monthly', row['metrics'])
        self.assertNotIn('spending_monthly', row['metrics'])

    def test_active_exclusion_does_not_change_when_clusters_are_relabelled_or_regrouped(self):
        analysis, evidence = fixture()
        before = [row['active_checks'] for row in classify(analysis, evidence)[0]]
        for index, point in enumerate(analysis['points']):
            point['cluster'] = index % 3 + 1
        after = [row['active_checks'] for row in classify(analysis, evidence)[0]]
        self.assertEqual(before, after)

    def test_multiple_types_are_allowed_and_active_regions_remain_excluded(self):
        analysis, evidence = fixture()
        analysis['points'][5]['features']['stay_ratio_pct'] = 1
        rows, _ = classify(analysis, evidence)
        keys = [item['key'] for item in rows[5]['candidate_types']]
        self.assertIn('promotion', keys)
        self.assertIn('visit_to_value', keys)
        self.assertEqual(rows[6]['status'], 'active')
        self.assertEqual(rows[6]['candidate_types'], [])

    def test_short_interest_coverage_is_not_evidence_of_low_awareness(self):
        analysis, evidence = fixture()
        analysis['months'] = ['2025-01', '2025-02', '2025-03']
        row = classify(analysis, evidence)[0][0]
        self.assertEqual(row['status'], 'other')


if __name__ == '__main__':
    unittest.main()
