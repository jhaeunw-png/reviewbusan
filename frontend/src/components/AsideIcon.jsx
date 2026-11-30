const paths = {
  home: <><circle cx="10.5" cy="10.5" r="7" /><path d="m16 16 4.5 4.5M7.5 12v-2m3 2V7m3 5V9" /></>,
  diagnosis: <><rect x="4" y="4" width="16" height="17" rx="2" /><rect x="9" y="2" width="6" height="4" rx="1" /><path d="m7.5 10.5 1 1 2-2M13 11h3.5m-9 5 1 1 2-2M13 16.5h3.5" /></>,
  types: <><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15" /></>,
  candidates: <><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9Z" /></>,
  policy: <><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z" /><path d="M14 3v6h6M8 13h8m-8 4h6" /></>,
  collapse: <><rect x="3" y="4" width="18" height="16" rx="2.5" /><path d="M9 4v16m7-11-3 3 3 3" /></>,
  expand: <><rect x="3" y="4" width="18" height="16" rx="2.5" /><path d="M9 4v16m4-11 3 3-3 3" /></>,
};

export default function AsideIcon({ name, className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {paths[name]}
    </svg>
  );
}
