import { useEffect, useState } from 'react';
import { getDashboardSummary, getDashboardTrends } from '../api/dashboard';

export default function useDashboardSummary({ year, sggCd, visitor }) {
  const [result, setResult] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
  const key = JSON.stringify([year, sggCd, visitor, retryCount]);

  useEffect(() => {
    if (!year) return;
    const controller = new AbortController();
    Promise.all([
      getDashboardSummary({ year, sggCd, visitor }, controller.signal),
      getDashboardTrends({ year, sggCd, visitor }, controller.signal).catch(() => ({ points: [] })),
    ]).then(([summary, trends]) => {
        const data = { ...summary, trendPoints: trends.points };
        if (!controller.signal.aborted) setResult({ key, data, error: null });
      })
      .catch(error => {
        if (!controller.signal.aborted) setResult({ key, data: null, error: error.message });
      });
    return () => controller.abort();
  }, [year, sggCd, visitor, key]);

  const current = result?.key === key ? result : null;
  return {
    data: current?.data ?? null,
    error: current?.error ?? null,
    loading: Boolean(year) && !current,
    retry: () => setRetryCount(value => value + 1),
  };
}
