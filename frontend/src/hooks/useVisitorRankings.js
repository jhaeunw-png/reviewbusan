import { useEffect, useState } from 'react';
import { getVisitorRankings } from '../api/dashboard';

export default function useVisitorRankings({ year, visitor }) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const key = JSON.stringify([year, visitor, attempt]);

  useEffect(() => {
    if (!year) return;
    const controller = new AbortController();
    getVisitorRankings({ year, visitor }, controller.signal)
      .then(data => {
        if (!controller.signal.aborted) setResult({ key, data });
      })
      .catch(error => {
        if (!controller.signal.aborted) setResult({ key, error: error.message });
      });
    return () => controller.abort();
  }, [year, visitor, key]);

  const current = result?.key === key ? result : null;
  return { data: current?.data, error: current?.error, loading: Boolean(year) && !current,
    retry: () => setAttempt(value => value + 1) };
}
