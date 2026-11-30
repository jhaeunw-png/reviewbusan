const icons = {
  visitors: <>
    <circle cx="9" cy="7" r="3" />
    <path d="M3 20v-2a6 6 0 0 1 12 0v2M16 4.5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 4.6V20" />
  </>,
  spending: <>
    <path d="M4 7V5.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2V7" />
    <rect x="3" y="7" width="18" height="13" rx="2.5" />
    <path d="M21 11h-5a2.5 2.5 0 0 0 0 5h5" />
    <circle cx="16.5" cy="13.5" r=".75" fill="currentColor" stroke="none" />
  </>,
  resources: <>
    <circle cx="17.5" cy="6" r="2.5" />
    <path d="m2 20 7-12 7 12H2Zm12-7 3-4 5 11h-6M6.7 12l2.3 2 2.3-2" />
  </>,
  stays: <>
    <path d="M5 12V6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v6M3 18v3m18-3v3" />
    <rect x="3" y="12" width="18" height="6" rx="1.5" />
    <path d="M7 12V9a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v3m0-3a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v3" />
  </>,
  transport: <>
    <rect x="5" y="3" width="14" height="16" rx="3" />
    <path d="M5 11h14M8 19v2m8-2v2M9 6h6" />
    <circle cx="8.5" cy="15.5" r="1" fill="currentColor" stroke="none" />
    <circle cx="15.5" cy="15.5" r="1" fill="currentColor" stroke="none" />
  </>,
};

export default function KpiIcon({ name }) {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {icons[name]}
  </svg>;
}
