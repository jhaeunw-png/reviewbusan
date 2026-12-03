import { useEffect, useState } from 'react';
import { getRegionDiagnosis } from '../api/dashboard';

export default function useRegionDiagnosis({ year, sggCd, visitor }) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const key = JSON.stringify([year, sggCd, visitor, attempt]);
  useEffect(() => {
    if (!year || !sggCd) return;
    let active = true;
    getRegionDiagnosis({ year, sggCd, visitor })
      .then(data => { if (active) setResult({ key, data }); })
      .catch(error => { if (active) setResult({ key, error: error.message }); });
    return () => { active = false; };
  }, [year, sggCd, visitor, key]);
  const current = result?.key === key ? result : null;
  return { data: current?.data, error: current?.error,
    loading: !current, retry: () => setAttempt(value => value + 1) };
}
