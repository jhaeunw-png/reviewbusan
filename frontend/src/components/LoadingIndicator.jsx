import './LoadingIndicator.css';

export default function LoadingIndicator({ label = '데이터를 불러오는 중입니다.', inline = false, className = '' }) {
  return <span className={`loading-indicator${inline ? ' loading-indicator-inline' : ''} ${className}`} role="status" aria-label={label}>
    <span className="loading-indicator-ring" aria-hidden="true" />
  </span>;
}
