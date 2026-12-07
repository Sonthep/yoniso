import { useState } from 'react';
import {
  ChevronRight,
  Leaf,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { nav, type Lang, type T, type View } from './shared';

export function Sidebar({
  open,
  view,
  t,
  userLabel,
  go,
  onClose,
  onSignOut,
}: {
  open: boolean;
  view: View;
  t: T;
  userLabel: string;
  go: (v: View) => void;
  onClose: () => void;
  onSignOut: () => void;
}) {
  return (
    <aside className={`sidebar ${open ? 'open' : ''}`}>
      <a
        href="#"
        onClick={(e) => {
          e.preventDefault();
          go('dashboard');
        }}
        className="brand"
      >
        <span className="brand-mark">
          <Leaf size={25} />
        </span>
        <span>
          YONISO<small>THE ART OF THINKING</small>
        </span>
      </a>
      <button className="icon-button mobile-close" onClick={onClose} aria-label="Close navigation">
        <X />
      </button>
      <p className="nav-caption">{t('พื้นที่แห่งการเติบโต', 'YOUR PRACTICE SPACE')}</p>
      <nav>
        {nav.map((n) => (
          <button
            key={n.id}
            className={`nav-item ${view === n.id ? 'active' : ''}`}
            onClick={() => go(n.id)}
          >
            <n.icon size={19} />
            {t(n.th, n.en)}
            {view === n.id && <span className="nav-active" />}
          </button>
        ))}
      </nav>
      <div className="sidebar-quote">
        <Sparkles size={19} />
        <p>{t('ปัญญาเริ่มต้นจาก\nการตั้งคำถามที่ดี', 'Wisdom begins with\na thoughtful question.')}</p>
        <small>THINK DEEPLY. GROW GENTLY.</small>
      </div>
      <div className="sidebar-bottom">
        <button
          className={`nav-item ${view === 'settings' ? 'active' : ''}`}
          onClick={() => go('settings')}
        >
          <Settings size={18} />
          {t('ตั้งค่าและข้อมูลส่วนตัว', 'Settings & privacy')}
        </button>
        <div className="learner">
          <span className="avatar">Y</span>
          <div>
            <strong>{t('ผู้ใฝ่รู้', 'The Seeker')}</strong>
            <small>{userLabel}</small>
          </div>
          <button className="icon-button" aria-label="Sign out" onClick={onSignOut}>
            <LogOut size={17} />
          </button>
        </div>
      </div>
    </aside>
  );
}

export function Topbar({
  view,
  lang,
  light,
  t,
  onOpenMenu,
  onOpenSearch,
  onToggleTheme,
  onToggleLang,
}: {
  view: View;
  lang: Lang;
  light: boolean;
  t: T;
  onOpenMenu: () => void;
  onOpenSearch: () => void;
  onToggleTheme: () => void;
  onToggleLang: () => void;
}) {
  const current = nav.find((n) => n.id === view);
  return (
    <header className="topbar">
      <div>
        <button
          className="icon-button mobile-menu"
          onClick={onOpenMenu}
          aria-label="Open navigation"
        >
          <Menu />
        </button>
        <span className="breadcrumb">
          {t('พื้นที่ส่วนตัว', 'Your space')}
          <ChevronRight size={14} />
          <strong>
            {view === 'session'
              ? t('บทฝึกของคุณ', 'Your session')
              : t(current?.th || 'ตั้งค่า', current?.en || 'Settings')}
          </strong>
        </span>
      </div>
      <div className="top-actions">
        <button className="search-trigger" onClick={onOpenSearch}>
          <Search size={16} />
          <span>{t('ค้นหาพื้นที่ฝึก', 'Find your space')}</span>
          <kbd>Ctrl K</kbd>
        </button>
        <button
          className="icon-button"
          onClick={onToggleTheme}
          aria-label={light ? 'Dark theme' : 'Light theme'}
        >
          {light ? <Moon size={18} /> : <Sun size={18} />}
        </button>
        <button className="language" onClick={onToggleLang}>
          {lang === 'th' ? 'EN' : 'ไทย'}
        </button>
      </div>
    </header>
  );
}

export function CommandPalette({
  t,
  go,
  onClose,
}: {
  t: T;
  go: (v: View) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="command-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Find a page"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="command-input">
          <Search size={20} />
          <input
            autoFocus
            placeholder={t('คุณอยากฝึกอะไรวันนี้?', 'Where would you like to go?')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button className="icon-button" onClick={onClose} aria-label="Close search">
            <X size={19} />
          </button>
        </div>
        {nav
          .filter((n) => (n.th + n.en).toLowerCase().includes(query.toLowerCase()))
          .map((n) => (
            <button
              className="nav-item"
              key={n.id}
              onClick={() => {
                go(n.id);
                onClose();
              }}
            >
              <n.icon size={19} />
              {t(n.th, n.en)}
            </button>
          ))}
      </div>
    </div>
  );
}
