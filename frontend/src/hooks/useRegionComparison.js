import { useEffect, useState } from 'react';
import { getRegionComparison } from '../api/dashboard';

export default function useRegionComparison({ year, sggCd, visitor }) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const key = JSON.stringify([year, sggCd, visitor, attempt]);

  useEffect(() => {
    if (!year || !sggCd) return;
    const controller = new AbortController();
    getRegionComparison({ year, sggCd, visitor }, controller.signal)
      .then(data => {
        if (!controller.signal.aborted) setResult({ key, data });
      })
      .catch(error => {
        if (!controller.signal.aborted) setResult({ key, error: error.message });
      });
    return () => controller.abort();
  }, [year, sggCd, visitor, key]);

  const current = result?.key === key ? result : null;
  return { data: current?.data, error: current?.error,
    loading: Boolean(year && sggCd) && !current, retry: () => setAttempt(value => value + 1) };
}
