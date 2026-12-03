import sys
import unittest
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
from model_covariates import facility_counts, holiday_calendar


class ModelCovariateTests(unittest.TestCase):
    def test_facilities_use_dates_deduplicate_and_exclude_unknown_closure(self):
        records = pd.DataFrame({"sgg_cd": ["26140"] * 5,
            "license_no": ["open", "closed", "unknown", "future", "open"],
            "license_date": ["2025-01-01"] * 3 + ["2025-03-01", "2025-01-01"],
            "closure_date": [None, "2025-02-05", None, None, None],
            "status_nm": ["영업/정상", "폐업", "폐업", "영업/정상", "영업/정상"],
            "source_modified_at": pd.date_range("2025-04-01", periods=5)})
        keys = pd.DataFrame({"sgg_cd": ["26140"] * 3, "month": pd.date_range("2025-01-01", periods=3, freq="MS")})
        counts, quality = facility_counts(records, keys, "restaurant_count")
        self.assertEqual(counts.restaurant_count.tolist(), [2, 1, 2])
        self.assertEqual(quality["deduplicated_rows"], 4)
        self.assertEqual(quality["unknown_closure_date_excluded"], 1)

    def test_calendar_uses_db_records_and_does_not_invent_missing_years(self):
        records = pd.DataFrame({"country_code": ["KR", "JP", "CN", "US", "TW", "HK", "KR", "KR"],
            "holiday_date": ["2026-01-01"] * 7 + ["2026-02-16"]})
        calendar = holiday_calendar(records, "2026-01-01", "2026-03-01")
        self.assertEqual(len(calendar), 3)
        self.assertEqual(calendar.korean_holidays.iloc[0], 1)
        self.assertEqual(calendar.korean_holidays.iloc[1], 1)
        self.assertEqual(calendar.foreign_holidays.tolist(), [5, 0, 0])
        self.assertTrue(holiday_calendar(records, "2027-01-01", "2027-03-01").empty)
        with self.assertRaises(ValueError):
            holiday_calendar(records.iloc[:0], "2026-01-01", "2026-03-01")


if __name__ == "__main__":
    unittest.main()
