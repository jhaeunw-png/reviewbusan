// 최초에 받은 기준 예측은 보존하고 시나리오 수치만 같은 대상월에 합친다.
export function compareForecast(baseline, simulation) {
  if (baseline.origin !== simulation.origin || baseline.sgg_cd !== simulation.sgg_cd) {
    throw new Error('예측 기준이 변경됐습니다. 새로고침 후 다시 비교해 주세요.');
  }
  const simulated = new Map(simulation.forecast.map(point => [point.period, point]));
  return {
    ...baseline,
    scenario_changed: simulation.scenario_changed,
    scenario_values: simulation.scenario_values,
    changes: simulation.changes,
    holiday_values: simulation.holiday_values,
    forecast: baseline.forecast.map(point => {
      const updated = simulated.get(point.period);
      if (!updated) throw new Error('시뮬레이션 대상월이 일치하지 않습니다. 다시 시도해 주세요.');
      const scenario = simulation.scenario_changed ? updated.scenario : point.baseline;
      return { ...point, scenario, difference_pp: Number((scenario - point.baseline).toFixed(6)) };
    }),
  };
}
