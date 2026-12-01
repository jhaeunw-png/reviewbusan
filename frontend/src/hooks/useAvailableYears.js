import { useEffect, useState } from 'react';
import { getAvailableYears } from '../api/dashboard';

export default function useAvailableYears() {
  const [years, setYears] = useState([]);
  const [selectedYear, setYear] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    getAvailableYears(controller.signal)
      .then(available => {
        if (controller.signal.aborted) return;
        setYears(available);
        setLoading(false);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setError(true);
        setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const year = selectedYear === 'all' && years.length ? 'all' : years.includes(selectedYear) ? selectedYear : (years[0] || '');
  return { year, setYear, years, loading, error };
}
