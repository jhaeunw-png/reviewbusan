import sys
import unittest
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
from model_festivals import festival_features


class FestivalTests(unittest.TestCase):
    def test_duplicates_auxiliary_and_month_overlap_are_handled(self):
        rows = [
            [1, '2026-01', 3, '2026 제1회 테스트축제', None, '2026-01-30', '2026-02-02'],
            [1, '2026-02', 3, '2026 제1회 테스트축제', None, '2026-01-30', '2026-02-02'],
            [2, '2026-01', 3, '제1회 테스트 축제', None, '2026-01-30', '2026-02-02'],
            [3, '2026-01', 2, '테스트축제 VIP 만찬', None, '2026-01-30', '2026-01-30'],
            [4, '2026-01', 3, '미확인축제', None, '2026-01-10', '2026-01-11'],
            [5, '2026-01', 3, '다지역축제', None, '2026-01-10', '2026-01-11'],
        ]
        events = pd.DataFrame(rows, columns=['event_id', 'base_ym', 'event_type_cd', 'event_nm', 'place_nm', 'start_date', 'end_date'])
        places = pd.DataFrame({'place_nm': ['테스트축제', '다지역축제', '다지역축제'], 'sgg_cd': ['26140', '26140', '26200']})
        regions = pd.DataFrame({'sgg_cd': ['26140', '26200'], 'sgg_nm': ['서구', '영도구']})
        keys = pd.DataFrame({'sgg_cd': ['26140'] * 4, 'month': pd.date_range('2025-12-01', periods=4, freq='MS')})
        values, quality = festival_features(events, regions, places, keys)
        self.assertEqual(values.month.dt.strftime('%Y-%m').tolist(), ['2026-01', '2026-02'])
        self.assertEqual(values.festival_count.tolist(), [1, 1])
        self.assertEqual(values.festival_days.tolist(), [2, 2])
        self.assertEqual(quality['included_festivals'], 1)
        included = [row for row in quality['audit'] if row['status'] == 'included'][0]
        self.assertEqual(included['event_ids'], [1, 2])
        self.assertEqual(len([row for row in quality['audit'] if row['status'] == 'excluded']), 3)

    def test_explicit_district_name_and_named_venue_use_db_region_codes(self):
        events = pd.DataFrame([
            [1, '2026-01', 3, '해운대 새해축제', None, '2026-01-01', '2026-01-01'],
            [2, '2026-01', 3, '테스트 음악축제', '영화의 전당', '2026-01-03', '2026-01-04'],
        ], columns=['event_id', 'base_ym', 'event_type_cd', 'event_nm', 'place_nm', 'start_date', 'end_date'])
        places = pd.DataFrame({'place_nm': ['영화의전당'], 'sgg_cd': ['26350']})
        regions = pd.DataFrame({'sgg_cd': ['26350'], 'sgg_nm': ['해운대구']})
        keys = pd.DataFrame({'sgg_cd': ['26350'], 'month': [pd.Timestamp('2026-01-01')]})
        values, _ = festival_features(events, regions, places, keys)
        self.assertEqual(values.festival_count.iloc[0], 2)
        self.assertEqual(values.festival_days.iloc[0], 3)


if __name__ == '__main__':
    unittest.main()
