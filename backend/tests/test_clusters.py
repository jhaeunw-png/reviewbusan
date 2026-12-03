import copy
import unittest

import numpy as np

from services.clusters import FEATURES, LOG_FEATURES, analyze, build_features


class ClusterAnalysisTests(unittest.TestCase):
    def test_matching_months_and_ratios(self):
        regions = [{'sgg_cd': 'a'}, {'sgg_cd': 'b'}]
        sources = {key: [] for key in ['visitors', 'spending', 'residences', 'stays', 'transport']}
        for code in ['a', 'b']:
            for month in ['2026-01', '2026-02']:
                for source, fields in {
                    'visitors': dict(total=100, selected_total=100, local_count=40, outside=50, foreign_count=10),
                    'spending': dict(total=1000, lodging=200),
                    'residences': dict(total=50, capital=20),
                    'stays': dict(ratio=8), 'transport': dict(total=300),
                }.items():
                    sources[source].append(dict(sgg_cd=code, base_ym=month, **fields))
        sources['spending'].pop()  # One missing district/month excludes that month for everyone.
        counts = {'tourism_resource_count': {'a': 5, 'b': 6}, 'stay_count': {'a': 2, 'b': 3}}
        rows, months, excluded = build_features(regions, sources, counts)
        self.assertEqual(months, ['2026-01'])
        self.assertEqual(excluded, [])
        self.assertEqual(rows[0]['features']['spend_per_visitor'], 10)
        self.assertEqual(rows[0]['features']['lodging_spend_pct'], 20)
        self.assertEqual(rows[0]['features']['local_pct'], 40)
        self.assertEqual(sum(rows[0]['features'][key] for key in ['local_pct', 'outside_pct', 'foreign_pct']), 100)
        self.assertEqual(rows[0]['features']['capital_pct'], 40)
        self.assertEqual(rows[0]['features']['transport_count'], 300)
        sources['visitors'][0]['selected_total'] = 10
        filtered, _, _ = build_features(regions, sources, counts)
        self.assertEqual(filtered[0]['features']['visitor_count'], 10)
        self.assertEqual(filtered[0]['features']['spend_per_visitor'], 10)
        self.assertEqual(filtered[0]['features']['local_pct'], 40)
        sources['stays'] = []
        with self.assertRaises(ValueError):
            build_features(regions, sources, counts)

    def test_standardization_and_determinism(self):
        rng = np.random.default_rng(42)
        matrix = np.vstack([rng.normal(1 + group * 5, .2, (5, len(FEATURES))) for group in range(3)])
        rows = [{'sgg_cd': str(i), 'features': dict(zip(FEATURES, values))} for i, values in enumerate(matrix)]
        result = analyze(rows)
        z = np.array([list(row['standardized'].values()) for row in result['points']])
        np.testing.assert_allclose(z.mean(axis=0), 0, atol=1e-6)
        np.testing.assert_allclose(z.std(axis=0), 1, atol=1e-6)
        self.assertEqual(result['cluster_count'], 3)
        self.assertEqual(result, analyze(rows))
        # Changing a feature's measurement unit must not change grouping or coordinates.
        converted = copy.deepcopy(rows)
        for row in converted:
            row['features']['spend_per_visitor'] *= 100000000
        other = analyze(converted)
        self.assertEqual([p['cluster'] for p in result['points']], [p['cluster'] for p in other['points']])
        coordinates = np.array([[p['pc1'], p['pc2']] for p in result['points']])
        np.testing.assert_allclose(coordinates, [[p['pc1'], p['pc2']] for p in other['points']], atol=1e-8)
        np.testing.assert_allclose(coordinates.mean(axis=0), 0, atol=1e-8)
        self.assertAlmostEqual(float(np.cov(coordinates.T)[0, 1]), 0)
        transformed = matrix.copy()
        for key in LOG_FEATURES:
            index = list(FEATURES).index(key)
            transformed[:, index] = np.log1p(transformed[:, index])
        expected_z = (transformed - transformed.mean(axis=0)) / transformed.std(axis=0)
        np.testing.assert_allclose(z, expected_z, atol=1e-6)
        # Raw feature values used by the hover tooltip must remain unchanged.
        self.assertEqual(result['points'][0]['features'], rows[0]['features'])
        singular = np.linalg.svd(expected_z, compute_uv=False)
        np.testing.assert_allclose(result['pca']['explained_variance_ratio'], singular[:2] ** 2 / (singular ** 2).sum())
        components = np.array([list(component.values()) for component in result['pca']['components']])
        np.testing.assert_allclose(components @ components.T, np.eye(2), atol=1e-8)
        self.assertEqual(analyze(rows, 2)['cluster_count'], 2)
        fixed = analyze(rows, 5)
        self.assertEqual(len({point['cluster'] for point in fixed['points']}), 5)
        np.testing.assert_allclose(coordinates, [[point['pc1'], point['pc2']] for point in fixed['points']])

    def test_identical_and_insufficient_rows(self):
        rows = [{'features': dict.fromkeys(FEATURES, 1)} for _ in range(5)]
        with self.assertRaises(ValueError):
            analyze(rows)
        with self.assertRaises(ValueError):
            analyze(rows[:2])


if __name__ == '__main__':
    unittest.main()
