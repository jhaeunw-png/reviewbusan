import assert from 'node:assert/strict';
import test from 'node:test';
import { compareForecast } from './forecastComparison.js';

const baseline = {
  sgg_cd: '26140', origin: '2025-11', history: [{ period: '2025-11', growth: 1 }],
  base_values: { lodging_count: 100 }, scenario_changed: false,
  forecast: [1, 2, 3].map(horizon => ({ period: ['2025-12', '2026-01', '2026-02'][horizon - 1],
    horizon, baseline: horizon, scenario: horizon, difference_pp: 0 })),
};

test('a simulation preserves the original three baseline values and inputs', () => {
  const simulation = { ...baseline, scenario_changed: true, base_values: { lodging_count: 999 },
    forecast: baseline.forecast.map(point => ({ ...point, baseline: 999, scenario: point.baseline + 2 })) };
  const compared = compareForecast(baseline, simulation);
  assert.deepEqual(compared.forecast.map(p => p.baseline), [1, 2, 3]);
  assert.deepEqual(compared.forecast.map(p => p.scenario), [3, 4, 5]);
  assert.deepEqual(compared.forecast.map(p => p.difference_pp), [2, 2, 2]);
  assert.equal(compared.base_values.lodging_count, 100);
  assert.deepEqual(baseline.forecast.map(p => p.scenario), [1, 2, 3]);
});

test('reset restores the frozen baseline, including after repeated simulations', () => {
  const reset = compareForecast(baseline, { ...baseline, scenario_changed: false,
    forecast: baseline.forecast.map(p => ({ ...p, baseline: 999, scenario: 999 })) });
  assert.deepEqual(reset.forecast.map(p => p.scenario), [1, 2, 3]);
  assert.deepEqual(reset.forecast.map(p => p.difference_pp), [0, 0, 0]);
});

test('a changed forecast origin or missing target month cannot replace the baseline', () => {
  assert.throws(() => compareForecast(baseline, { ...baseline, origin: '2026-01' }));
  assert.throws(() => compareForecast(baseline, { ...baseline, forecast: baseline.forecast.slice(1) }));
});
