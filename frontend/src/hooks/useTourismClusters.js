import { useEffect, useState } from 'react';
import { getTourismClusters } from '../api/dashboard';

export default function useTourismClusters(year, clusterCount = 5, startYear = year, visitor = '전체') {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const key = JSON.stringify([startYear, year, clusterCount, visitor, 'visitor-profile-pca', attempt]);
  useEffect(() => {
    if (!year || !startYear) return;
    const controller = new AbortController();
    getTourismClusters({ year, startYear, clusterCount, visitor }, controller.signal)
      .then(data => { if (!controller.signal.aborted) setResult({ key, data }); })
      .catch(error => { if (!controller.signal.aborted) setResult({ key, error: error.message }); });
    return () => controller.abort();
  }, [year, startYear, clusterCount, visitor, key]);
  const current = result?.key === key ? result : null;
  return { data: current?.data, error: current?.error, loading: Boolean(year) && !current,
    retry: () => setAttempt(value => value + 1) };
}
