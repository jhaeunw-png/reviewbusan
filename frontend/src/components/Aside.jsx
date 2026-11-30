import { Link, NavLink } from 'react-router-dom';
import { menus } from '../config/navigation';
import AsideIcon from './AsideIcon';

import './Aside.css';

export default function Aside({ collapsed, onToggle }) {
  return (
    <aside className="aside">
      <Link className="aside-logo-area" to="/" aria-label="리:뷰산 홈">
        <div className="brand">
          <img className="brand-logo" src="/busan-logo-transparent.png" alt="" aria-hidden="true" width="1306" height="1204" />
          <div className="brand-text">
            <strong>{collapsed ? '리:' : '리:뷰산'}</strong>
            {!collapsed && <span>RE:VIEW BUSAN</span>}
          </div>
        </div>
        {!collapsed && (
          <p className="brand-description">
            <span>부산을 다시 보고,</span>
            <span>관광의 새로운 가치를 발견합니다.</span>
          </p>
        )}
      </Link>
      <div className="aside-content">
        <nav aria-label="주 메뉴">
          {menus.map(([id, label]) => (
            <NavLink
              key={id}
              to={id === "home" ? "/" : `/${id}`}
              end
              className={({ isActive }) => isActive ? "active" : ""}
              title={label}
            >
              <span className="nav-icon" aria-hidden="true">
                <AsideIcon name={id} />
              </span>
              {!collapsed && label}
            </NavLink>
          ))}
        </nav>
        {!collapsed && (
          <div className="aside-bottom">
            <img className="aside-bridge" src="/busan-sidebar-skyline.png" alt="" aria-hidden="true" />
          </div>
        )}
      </div>
      <div className="aside-controls">
        <button
          className="collapse"
          onClick={onToggle}
          aria-label={collapsed ? "메뉴 펼치기" : "메뉴 접기"}
          title={collapsed ? "사이드바 펼치기" : "사이드바 접기"}
          aria-expanded={!collapsed}
        >
          <AsideIcon name={collapsed ? 'expand' : 'collapse'} />
          {!collapsed && <span>사이드바 접기</span>}
        </button>
      </div>
    </aside>
  );
}
