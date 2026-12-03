import { useEffect, useState } from 'react';
import { getDashboardTrends } from '../api/dashboard';

export default function useVisitTrends({ year, startYear, sggCd, visitor, breakdown = false }) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const key = JSON.stringify([year, startYear, sggCd, visitor, breakdown, attempt]);

  useEffect(() => {
    if (!year || !startYear) return;
    const controller = new AbortController();
    const request = breakdown
      ? Promise.all(['현지인', '외지인', '외국인', '전체'].map(type =>
        getDashboardTrends({ year, startYear, sggCd, visitor: type, interval: 'month' }, controller.signal)
          .then(data => ({ name: type, points: data.points })))).then(series => ({ points: series.at(-1).points, series }))
      : getDashboardTrends({ year, startYear, sggCd, visitor, interval: 'month' }, controller.signal);
    request
      .then(data => {
        if (!controller.signal.aborted) setResult({ key, data });
      })
      .catch(error => {
        if (!controller.signal.aborted) setResult({ key, error: error.message });
      });
    return () => controller.abort();
  }, [year, startYear, sggCd, visitor, breakdown, key]);

  const current = result?.key === key ? result : null;
  return { data: current?.data, error: current?.error,
    loading: Boolean(year) && !current, retry: () => setAttempt(value => value + 1) };
}
