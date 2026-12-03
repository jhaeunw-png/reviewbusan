import copy
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi import FastAPI
from fastapi.testclient import TestClient

from routes.forecast import router
from services import visitor_growth


class InputSensitiveModel:
    def predict(self, frame):
        return (frame.lodging_count.to_numpy() / 10 + frame.restaurant_count.to_numpy() / 100
                + frame.korean_holidays.to_numpy() / 10)


class VisitorGrowthTests(unittest.TestCase):
    def setUp(self):
        self.serving = {"origin": "2026-08", "observed_through": "2026-10",
                        "history": {"26140": [{"period": "2026-08", "growth": 1.0}]},
                        "inputs": {}}
        self.models, horizons = {}, {}
        for h in (1, 2, 3):
            self.serving["inputs"][str(h)] = [{"sgg_cd": "26140", "search_count": 100,
                "transport_count": 200, "outside_spend": 300, "foreign_spend": 40,
                "lodging_count": 100, "restaurant_count": 300, "festival_count": 0, "festival_days": 0,
                "korean_holidays": 0, "foreign_holidays": 0}]
            self.models[h] = {"model": InputSensitiveModel(),
                "features": ["sgg_cd"] + visitor_growth.FACTORS + ["lodging_count", "restaurant_count", "festival_count", "festival_days", "korean_holidays", "foreign_holidays"]}
            horizons[str(h)] = {"selected_model": "test"}
        specs = [{"key": key, "label": key, "unit": "", "scale": 1, "timing": "origin_month"}
                 for key in visitor_growth.FACTORS + ["lodging_count", "restaurant_count", "festival_count", "festival_days", "korean_holidays", "foreign_holidays"]]
        self.bundle = ({"horizons": horizons, "factor_specs": specs}, self.serving, self.models)

    def test_three_direct_horizons_and_reset_does_not_mutate_inputs(self):
        original = copy.deepcopy(self.serving)
        with patch.object(visitor_growth, "latest_bundle", return_value=self.bundle):
            baseline = visitor_growth.get_forecast("26140", {})
            changed = visitor_growth.get_forecast("26140", {"lodging_count": 20})
            reset = visitor_growth.get_forecast("26140", {})
        self.assertEqual(baseline, reset)
        self.assertEqual(self.serving, original)
        self.assertEqual([p["period"] for p in baseline["forecast"]], ["2026-09", "2026-10", "2026-11"])
        self.assertTrue(all(p["difference_pp"] == 2 for p in changed["forecast"]))
        self.assertTrue(all(p["difference_pp"] == 0 for p in reset["forecast"]))

    def test_reject_unknown_district_and_invalid_changes(self):
        with patch.object(visitor_growth, "latest_bundle", return_value=self.bundle):
            for code, changes in [("99999", {}), ("26140", {"lodging_count": 31}),
                                  ("26140", {"festival": 10}), ("26140", {"lodging_count": float("nan")})]:
                with self.assertRaises(ValueError):
                    visitor_growth.get_forecast(code, changes)

    def test_non_db_variables_are_rejected(self):
        with patch.object(visitor_growth, "latest_bundle", return_value=self.bundle):
            for key in ("population", "rain_days"):
                with self.assertRaisesRegex(ValueError, "DB"):
                    visitor_growth.get_forecast("26140", {key: 1}, "absolute")

    def test_legacy_external_model_is_never_loaded(self):
        with tempfile.TemporaryDirectory() as directory:
            (Path(directory) / "metadata.json").write_text('{"data_source":"external"}', encoding="utf-8")
            with patch.object(visitor_growth.joblib, "load") as load:
                with self.assertRaises(visitor_growth.ForecastUnavailable):
                    visitor_growth.load_bundle(directory, (0,))
                load.assert_not_called()

    def test_absolute_inputs_use_actual_values_and_allow_zero(self):
        with patch.object(visitor_growth, "latest_bundle", return_value=self.bundle):
            absolute = visitor_growth.get_forecast("26140", {"lodging_count": 120}, "absolute")
            relative = visitor_growth.get_forecast("26140", {"lodging_count": 20})
            zero = visitor_growth.get_forecast("26140", {"lodging_count": 0}, "absolute")
            reset = visitor_growth.get_forecast("26140", {"lodging_count": 100}, "absolute")
        self.assertEqual(absolute["forecast"], relative["forecast"])
        self.assertEqual(absolute["scenario_values"]["lodging_count"], 120)
        self.assertEqual(absolute["scenario_values"]["outside_spend"], 300)
        self.assertTrue(zero["scenario_changed"])
        self.assertTrue(all(p["difference_pp"] == -10 for p in zero["forecast"]))
        self.assertFalse(reset["scenario_changed"])

    def test_absolute_http_request_and_negative_value_rejection(self):
        app = FastAPI()
        app.include_router(router)
        client = TestClient(app)
        with patch.object(visitor_growth, "latest_bundle", return_value=self.bundle):
            response = client.get("/forecast/visitor-growth?sgg_cd=26140&input_mode=absolute&lodging_count=120")
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json()["scenario_values"]["lodging_count"], 120)
            self.assertEqual(client.get("/forecast/visitor-growth?sgg_cd=26140&input_mode=absolute&lodging_count=-1").status_code, 400)

    def test_uncontrollable_observations_are_fixed(self):
        for key in ("search_count", "transport_count", "outside_spend", "foreign_spend",
                    "outside_ratio", "foreign_ratio"):
            with self.assertRaisesRegex(ValueError, "고정"):
                visitor_growth.get_forecast("26140", {key: 1}, "absolute")

    def test_festival_and_per_month_holidays_are_independent_and_preserve_baseline(self):
        with patch.object(visitor_growth, "latest_bundle", return_value=self.bundle):
            baseline = visitor_growth.get_forecast('26140', {}, 'absolute')
            result = visitor_growth.get_forecast('26140', {'festival_count': 50, 'festival_days': 120}, 'absolute',
                {'2026-09': {'korean_holidays': 4}})
            self.assertEqual(result['scenario_values']['festival_count'], 50)
            self.assertEqual(result['scenario_values']['festival_days'], 120)
            self.assertTrue(result['scenario_changed'])
            self.assertEqual([p['difference_pp'] for p in result['forecast']], [.4, 0, 0])
            self.assertEqual([p['baseline'] for p in result['forecast']], [p['baseline'] for p in baseline['forecast']])
            self.assertEqual(baseline, visitor_growth.get_forecast('26140', {}, 'absolute'))
            for overrides in [{'2026-12': {'korean_holidays': 1}}, {'2026-09': {'korean_holidays': 31}},
                              {'2026-09': {'korean_holidays': 1.5}}, {'2026-09': {'foreign_holidays': 151}}]:
                with self.assertRaises(ValueError):
                    visitor_growth.get_forecast('26140', {}, 'absolute', overrides)

    def test_missing_models_returns_useful_503_and_range_is_validated(self):
        app = FastAPI()
        app.include_router(router)
        client = TestClient(app)
        with tempfile.TemporaryDirectory() as directory:
            with patch.object(visitor_growth, "MODEL_ROOT", Path(directory)):
                response = client.get("/forecast/visitor-growth?sgg_cd=26140")
        self.assertEqual(response.status_code, 503)
        self.assertIn("04_modeling.py", response.json()["message"])
        self.assertEqual(client.get("/forecast/visitor-growth?sgg_cd=26140&outside_spend=31").status_code, 400)


if __name__ == "__main__":
    unittest.main()
