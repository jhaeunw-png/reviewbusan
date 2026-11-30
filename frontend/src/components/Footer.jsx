import { Link } from 'react-router-dom';
import './Footer.css';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer-main">
        <div className="footer-content">
          <Link className="footer-brand" to="/" aria-label="리:뷰산 홈">
        <strong>리:뷰산</strong>
        <div>
          부산 관광 데이터 대시보드
          <br />
          <b>RE:VIEW BUSAN</b>
        </div>
          </Link>
        </div>
        <div className="footer-details">
          <div className="footer-detail-row">
            <span className="footer-detail-label">데이터 출처</span>
            <div className="footer-source-links">
              <a href="https://datalab.visitkorea.or.kr/" target="_blank" rel="noopener noreferrer">한국관광 데이터랩</a>
              <a href="https://www.data.go.kr/" target="_blank" rel="noopener noreferrer">공공데이터포털</a>
              <a href="https://www.stcis.go.kr/" target="_blank" rel="noopener noreferrer">교통카드 빅데이터</a>
            </div>
          </div>
          <div className="footer-detail-row">
            <span className="footer-detail-label">오류 제보</span>
            <a href="mailto:qkdrk7777775@gmail.com">qkdrk7777775@gmail.com</a>
          </div>
        </div>
        <div className="footer-art" aria-hidden="true">
          <img src="/busan-bridge.png" alt="" width="2160" height="720" />
        </div>
      </div>
      <div className="footer-bottom">
        <span>© 2026 RE:VIEW BUSAN. All rights reserved.</span>
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="맨 위로"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 19V5m-6 6 6-6 6 6" />
          </svg>
        </button>
      </div>
    </footer>
  );
}
