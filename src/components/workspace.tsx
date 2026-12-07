'use client';
import { useEffect, useState, type FormEvent } from 'react';
import {
  LayoutDashboard,
  Compass,
  BookOpen,
  NotebookPen,
  History,
  Settings,
  Sparkles,
  Network,
  Target,
  Menu,
  X,
  Sun,
  Moon,
  LogOut,
  Play,
  Clock,
  Flame,
  Check,
  Download,
  Trash2,
  Lightbulb,
  Send,
  ChevronRight,
  Leaf,
  Search,
} from 'lucide-react';
import { modules, phases, domains, getModule } from '@/lib/content';
import { recommend, skillProgress } from '@/lib/progress';
import type { Session, UserData, Journal } from '@/lib/schemas';
type View = 'dashboard' | 'training' | 'journal' | 'library' | 'history' | 'settings' | 'session';
type User = { id: string; email: string; demo: boolean } | null;
const nav = [
  { id: 'dashboard', th: 'ภาพรวมของคุณ', en: 'Overview', icon: LayoutDashboard },
  { id: 'training', th: 'พื้นที่ฝึกความคิด', en: 'Training center', icon: Compass },
  { id: 'journal', th: 'บันทึกปัญญา', en: 'Wisdom journal', icon: NotebookPen },
  { id: 'library', th: 'คลังความรู้', en: 'Wisdom library', icon: BookOpen },
  { id: 'history', th: 'เส้นทางการฝึก', en: 'Training history', icon: History },
] as const;
const icons = {
  sparkles: Sparkles,
  network: Network,
  book: BookOpen,
  compass: Compass,
  target: Target,
};
async function api(action: string, input: Record<string, unknown> = {}, auth = false) {
  const r = await fetch(auth ? '/api/auth' : '/api/app', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...input }),
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error || 'เกิดข้อผิดพลาด');
  return data;
}
function Mandala() {
  return (
    <svg className="mandala" viewBox="0 0 400 400" aria-hidden="true">
      <defs>
        <radialGradient id="glow">
          <stop stopColor="#d4af70" stopOpacity=".15" />
          <stop offset="1" stopColor="#d4af70" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="200" cy="200" r="196" fill="url(#glow)" />
      {[0, 30, 60, 90, 120, 150].map((angle) => (
        <ellipse
          key={angle}
          cx="200"
          cy="200"
          rx="68"
          ry="143"
          transform={`rotate(${angle} 200 200)`}
          fill="none"
          stroke="currentColor"
          strokeWidth=".8"
        />
      ))}
      <circle cx="200" cy="200" r="143" fill="none" stroke="currentColor" strokeWidth=".6" />
      <circle
        cx="200"
        cy="200"
        r="163"
        fill="none"
        stroke="currentColor"
        strokeWidth=".5"
        strokeDasharray="2 9"
      />
      <circle cx="200" cy="200" r="7" fill="currentColor" />
    </svg>
  );
}
export function Workspace({ user, demo, mock }: { user: User; demo: boolean; mock: boolean }) {
  const [view, setView] = useState<View>('dashboard'),
    [data, setData] = useState<UserData>({ sessions: [], journals: [] }),
    [session, setSession] = useState<Session | null>(null),
    [loading, setLoading] = useState(!!user),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [mobile, setMobile] = useState(false),
    [lang, setLang] = useState<'th' | 'en'>('th'),
    [light, setLight] = useState(false),
    [search, setSearch] = useState(false),
    [query, setQuery] = useState('');
  const t = (th: string, en: string) => (lang === 'th' ? th : en);
  useEffect(() => {
    const l = localStorage.getItem('yoniso-language');
    if (l === 'en') setLang(l);
    setLight(localStorage.getItem('yoniso-theme') === 'light');
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = light ? 'light' : 'dark';
    localStorage.setItem('yoniso-theme', light ? 'light' : 'dark');
  }, [light]);
  useEffect(() => {
    document.documentElement.lang = lang;
    localStorage.setItem('yoniso-language', lang);
  }, [lang]);
  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setSearch((s) => !s);
      }
      if (e.key === 'Escape') {
        setSearch(false);
        setMobile(false);
      }
    };
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);
  async function refresh() {
    const r = await fetch('/api/app', { cache: 'no-store' });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error);
    setData(d);
  }
  useEffect(() => {
    if (user)
      refresh()
        .catch((e) => setError(e.message))
        .finally(() => setLoading(false));
  }, [user]);
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => setNotice(''), 5000);
      return () => clearTimeout(timer);
    }
  }, [notice]);
  function go(v: View) {
    setView(v);
    setMobile(false);
    setError('');
  }
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'เกิดข้อผิดพลาด');
    } finally {
      setBusy(false);
    }
  }
  async function start(config: Record<string, unknown>) {
    await run(async () => {
      const s = await api('start', config);
      setSession(s);
      await refresh();
      go('session');
    });
  }
  async function sessionAction(action: string, input: Record<string, unknown> = {}) {
    await run(async () => {
      const s = await api(action, { id: session!.id, ...input });
      setSession(s);
      await refresh();
      if (s.status === 'completed') {
        setNotice(
          t('บันทึกบทฝึกแล้ว ให้เวลากับการเติบโตของคุณ', 'Practice saved. Give yourself room to grow.'),
        );
        go('history');
      }
    });
  }
  if (!user)
    return (
      <Login
        demo={demo}
        busy={busy}
        error={error}
        t={t}
        onSubmit={(action, input) =>
          run(async () => {
            const result = await api(action, input, true);
            if (result.confirmationRequired) {
              setNotice('กรุณาตรวจสอบอีเมลเพื่อยืนยันบัญชี');
            } else window.location.reload();
          })
        }
        notice={notice}
      />
    );
  const completed = data.sessions.filter((s) => s.status === 'completed');
  const suggested = recommend(data.sessions);
  const today = new Date().toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'Asia/Bangkok',
  });
  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobile ? 'open' : ''}`}>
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
        <button
          className="icon-button mobile-close"
          onClick={() => setMobile(false)}
          aria-label="Close navigation"
        >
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
              <small>
                {user.demo ? t('บัญชีพัฒนาเฉพาะเครื่อง', 'Local development identity') : user.email}
              </small>
            </div>
            <button
              className="icon-button"
              aria-label="Sign out"
              onClick={() =>
                run(async () => {
                  await api('signout', {}, true);
                  window.location.reload();
                })
              }
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>
      {mobile && (
        <button className="scrim" onClick={() => setMobile(false)} aria-label="Close navigation" />
      )}
      <div className="main-wrap">
        <header className="topbar">
          <div>
            <button
              className="icon-button mobile-menu"
              onClick={() => setMobile(true)}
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
                  : t(
                      nav.find((n) => n.id === view)?.th || 'ตั้งค่า',
                      nav.find((n) => n.id === view)?.en || 'Settings',
                    )}
              </strong>
            </span>
          </div>
          <div className="top-actions">
            <button className="search-trigger" onClick={() => setSearch(true)}>
              <Search size={16} />
              <span>{t('ค้นหาพื้นที่ฝึก', 'Find your space')}</span>
              <kbd>Ctrl K</kbd>
            </button>
            <button
              className="icon-button"
              onClick={() => setLight(!light)}
              aria-label={light ? 'Dark theme' : 'Light theme'}
            >
              {light ? <Moon size={18} /> : <Sun size={18} />}
            </button>
            <button className="language" onClick={() => setLang(lang === 'th' ? 'en' : 'th')}>
              {lang === 'th' ? 'EN' : 'ไทย'}
            </button>
          </div>
        </header>
        <main>
          <div className="mode-banner">
            <span className="mode-dot" />
            {demo
              ? t(
                  'โหมดพัฒนา · ข้อมูลบันทึกใน SQLite บนเครื่องนี้',
                  'Development mode · data stored in local SQLite',
                )
              : t(
                  'เชื่อมต่อ Supabase · ข้อมูลส่วนตัวแยกตามบัญชี',
                  'Supabase connected · private account data',
                )}
            {mock && (
              <span className="mock-label">
                {t('AI จำลอง · ไม่มีคะแนนประเมิน', 'Simulated AI · no assessment scores')}
              </span>
            )}
          </div>
          {error && (
            <div className="error" role="alert">
              {error}
              <button className="text-button" onClick={() => setError('')}>
                {t('ปิด', 'Dismiss')}
              </button>
            </div>
          )}
          {loading ? (
            <div className="skeleton" aria-label="Loading">
              <div />
              <div />
              <div />
            </div>
          ) : (
            <>
              {view === 'dashboard' && (
                <>
                  <div className="page-heading">
                    <div>
                      <p className="eyebrow">YOUR DAILY MOMENT OF CLARITY</p>
                      <h1>{t('วันนี้ ให้ความคิดได้เติบโต', 'Make room for a clearer mind.')}</h1>
                      <p className="muted">
                        {t(
                          'ค่อย ๆ ฝึกมองให้ลึกขึ้น เข้าใจให้มากขึ้น ในจังหวะของคุณเอง',
                          'Think a little deeper. Understand a little more. At your own pace.',
                        )}
                      </p>
                    </div>
                    <span className="date-label">{today}</span>
                  </div>
                  <section className="hero">
                    <div className="hero-content">
                      <span className="pill">
                        <span className="tiny-star">✦</span>
                        {t('การฝึกประจำวัน', 'YOUR DAILY PRACTICE')}
                      </span>
                      <h2>
                        {t('ความคิดที่แยบคาย', 'A thoughtful mind.')}
                        <br />
                        <em>{t('เริ่มจากคำถามเล็ก ๆ', 'One question at a time.')}</em>
                      </h2>
                      <p>
                        {t(
                          'ไม่ต้องมีคำตอบที่สมบูรณ์แบบ เพียงเปิดใจสำรวจเหตุผล\nและมองเห็นความเป็นไปได้ที่คุณยังไม่เคยเห็น',
                          'You don’t need a perfect answer. Bring your curiosity, explore your reasoning, and discover a new perspective.',
                        )}
                      </p>
                      <div className="hero-actions">
                        <button className="primary" onClick={() => go('training')}>
                          <Play size={17} fill="currentColor" />
                          {t('เริ่มฝึกความคิดวันนี้', 'Begin today’s practice')}
                        </button>
                        <span>
                          <Clock size={15} />
                          {t('10–60 นาที ในจังหวะของคุณ', '10–60 minutes, at your pace')}
                        </span>
                      </div>
                    </div>
                    <Mandala />
                    <span className="hero-footnote">TRAIN YOUR MIND. CULTIVATE YOUR WISDOM.</span>
                  </section>
                  <div className="stat-grid">
                    <Stat
                      icon={Compass}
                      label={t('บทฝึกที่สำเร็จ', 'Completed practices')}
                      value={completed.length}
                      unit={t('บทฝึก', 'sessions')}
                      detail={t(
                        'ทุกการฝึก คือก้าวเล็ก ๆ ที่มีความหมาย',
                        'Every practice is a meaningful step.',
                      )}
                    />
                    <Stat
                      icon={Clock}
                      label={t('เวลาที่วางแผนฝึกสะสม', 'Planned practice time')}
                      value={completed.reduce((n, s) => n + s.duration, 0)}
                      unit={t('นาที', 'minutes')}
                      detail={t(
                        'รวมเวลาที่เลือกของบทฝึกที่จบแล้ว',
                        'Selected duration of completed sessions.',
                      )}
                    />
                    <Stat
                      icon={Flame}
                      label={t('วันที่ได้กลับมาฝึก', 'Practice days')}
                      value={
                        new Set(
                          completed.map((s) =>
                            new Date(s.completedAt!).toLocaleDateString('en-CA', {
                              timeZone: 'Asia/Bangkok',
                            }),
                          ),
                        ).size
                      }
                      unit={t('วัน', 'days')}
                      detail={t('เริ่มใหม่ได้เสมอ ไม่ต้องแข่งกับใคร', 'You can always begin again.')}
                    />
                  </div>
                  <div className="section-title">
                    <div>
                      <p className="eyebrow">FIVE PATHS. ONE GROWING MIND.</p>
                      <h2>{t('เลือกเส้นทางแห่งปัญญา', 'Explore the paths of wisdom')}</h2>
                    </div>
                    <button className="text-button" onClick={() => go('training')}>
                      {t('ดูบทฝึกทั้งหมด', 'View all practices')}
                    </button>
                  </div>
                  <div className="module-grid">
                    {modules.map((m, i) => (
                      <ModuleCard
                        key={m.id}
                        m={m}
                        index={i}
                        lang={lang}
                        count={completed.filter((s) => s.moduleId === m.id).length}
                        onClick={() =>
                          start({
                            moduleId: m.id,
                            duration: 30,
                            domain: domains[0],
                            difficulty: 'beginner',
                            customProblem: '',
                          })
                        }
                      />
                    ))}
                  </div>
                  <div className="lower-grid">
                    <section className="panel recommendation">
                      <span className="icon-tile">
                        <Lightbulb size={21} />
                      </span>
                      <div>
                        <p className="eyebrow">A GENTLE NEXT STEP</p>
                        <h3>
                          {t('วันนี้ ลองฝึก', 'Today, explore')}{' '}
                          {lang === 'th' ? suggested.name : suggested.en}
                        </h3>
                        <p className="muted">
                          {t(
                            'แนะนำจากโมดูลที่คุณฝึกสำเร็จน้อยที่สุด เพื่อค่อย ๆ สำรวจให้ครบทุกด้าน',
                            'Recommended from your least-practised module to broaden your practice.',
                          )}
                        </p>
                        <button
                          className="text-button gold"
                          onClick={() =>
                            start({
                              moduleId: suggested.id,
                              duration: 15,
                              domain: domains[0],
                              difficulty: 'beginner',
                              customProblem: '',
                            })
                          }
                        >
                          {t('ลองบทฝึก 15 นาที', 'Try a 15-minute practice')}
                        </button>
                      </div>
                    </section>
                    <section className="panel journal-prompt">
                      <p className="eyebrow">PAUSE & REFLECT</p>
                      <h3>
                        {t(
                          'วันนี้ คุณได้เปลี่ยนมุมมอง\nต่อเรื่องใดบ้าง?',
                          'What did you see\ndifferently today?',
                        )}
                      </h3>
                      <button className="text-button" onClick={() => go('journal')}>
                        <NotebookPen size={16} />
                        {t('เขียนบันทึกของคุณ', 'Write a reflection')}
                      </button>
                    </section>
                  </div>
                  <section className="section-title">
                    <h2>{t('พัฒนาการจากหลักฐาน', 'Evidence of growth')}</h2>
                  </section>
                  <Progress sessions={completed} t={t} />
                </>
              )}
              {view === 'training' && <Training busy={busy} start={start} t={t} lang={lang} />}
              {view === 'session' && session && (
                <SessionPanel
                  session={session}
                  busy={busy}
                  action={sessionAction}
                  t={t}
                  mock={mock}
                />
              )}
              {view === 'journal' && (
                <JournalPanel
                  journals={data.journals}
                  busy={busy}
                  t={t}
                  save={(input) =>
                    run(async () => {
                      await api('journal', input);
                      await refresh();
                      setNotice(t('บันทึกแล้ว', 'Reflection saved'));
                    })
                  }
                  remove={(id) =>
                    run(async () => {
                      await api('deleteJournal', { id });
                      await refresh();
                    })
                  }
                />
              )}
              {view === 'library' && (
                <>
                  <Heading
                    eyebrow="WISDOM, WITH CONTEXT"
                    title={t('คลังความรู้', 'Wisdom library')}
                    subtitle={t(
                      'แยกความหมายดั้งเดิมออกจากการประยุกต์ใช้ร่วมสมัย',
                      'Original principles and modern applications, clearly distinguished.',
                    )}
                  />
                  <div className="info-note">
                    {t(
                      'เนื้อหาเบื้องต้นจากข้อกำหนดโครงการ ยังไม่ได้ยืนยันแหล่งอ้างอิงทางวิชาการ จึงไม่ใช้เป็นฐาน RAG ที่ตรวจสอบแล้ว',
                      'Initial project content. Source references are unverified; these entries are not a verified RAG corpus.',
                    )}
                  </div>
                  <div className="library-list">
                    {modules.map((m) => {
                      const Icon = icons[m.icon];
                      return (
                        <article key={m.id} className="panel library-entry">
                          <div className="library-icon">
                            <Icon />
                          </div>
                          <div>
                            <p className="eyebrow">{m.en}</p>
                            <h2>{m.name}</h2>
                            <span className="unverified">
                              {t('รอตรวจสอบแหล่งที่มา', 'Source verification pending')}
                            </span>
                            <h4>
                              {t('ความหมายดั้งเดิม — สรุปเบื้องต้น', 'Original meaning — initial summary')}
                            </h4>
                            <p>{m.principle}</p>
                            <h4>{t('การประยุกต์ร่วมสมัย', 'Modern application')}</h4>
                            <p className="muted">{m.application}</p>
                            <button
                              className="text-button gold"
                              onClick={() =>
                                start({
                                  moduleId: m.id,
                                  duration: 15,
                                  domain: domains[0],
                                  difficulty: 'beginner',
                                  customProblem: '',
                                })
                              }
                            >
                              {t('ฝึกใช้หลักการนี้', 'Practise this principle')}
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </>
              )}
              {view === 'history' && (
                <>
                  <Heading
                    eyebrow="YOUR THINKING JOURNEY"
                    title={t('เส้นทางการฝึกของคุณ', 'Your practice journey')}
                    subtitle={t(
                      'ย้อนดูเหตุผล คำถาม และความคิดที่ค่อย ๆ เปลี่ยนไป',
                      'Revisit your reasoning, questions, and changing perspectives.',
                    )}
                  />
                  {!data.sessions.length ? (
                    <Empty
                      icon={History}
                      title={t('เส้นทางนี้เริ่มได้ในวันนี้', 'Your journey can begin today')}
                      text={t(
                        'บทฝึกและการสนทนาของคุณจะถูกบันทึกไว้ที่นี่',
                        'Your practices and conversations will be saved here.',
                      )}
                      action={() => go('training')}
                      actionLabel={t('เริ่มบทฝึกแรก', 'Begin your first practice')}
                    />
                  ) : (
                    <div className="history-list">
                      {data.sessions.map((s) => (
                        <article className="panel history-entry" key={s.id}>
                          <span className="icon-tile">
                            <Compass />
                          </span>
                          <div>
                            <p className="eyebrow">{getModule(s.moduleId).en}</p>
                            <h3>{getModule(s.moduleId).name}</h3>
                            <p className="muted">
                              {new Date(s.createdAt).toLocaleString(
                                lang === 'th' ? 'th-TH' : 'en-GB',
                                { timeZone: 'Asia/Bangkok' },
                              )}{' '}
                              · {s.duration} {t('นาที', 'min')} · {s.domain}
                            </p>
                            <span
                              className={s.status === 'completed' ? 'status completed' : 'status'}
                            >
                              {s.status === 'completed'
                                ? t('ฝึกสำเร็จ', 'Completed')
                                : t('กำลังฝึก', 'In progress')}
                            </span>
                            {s.assessment?.simulated && (
                              <span className="subtle-tag">
                                {t('AI จำลอง · ไม่ให้คะแนน', 'Simulated AI · unscored')}
                              </span>
                            )}
                            {s.reflection && <p className="reflection-quote">“{s.reflection}”</p>}
                          </div>
                          <button
                            className="secondary"
                            onClick={() => {
                              setSession(s);
                              go('session');
                            }}
                          >
                            {s.status === 'completed'
                              ? t('ทบทวน', 'Review')
                              : t('ฝึกต่อ', 'Continue')}
                          </button>
                        </article>
                      ))}
                    </div>
                  )}
                </>
              )}
              {view === 'settings' && (
                <>
                  <Heading
                    eyebrow="MAKE SPACE FOR YOURSELF"
                    title={t('ตั้งค่าและข้อมูลส่วนตัว', 'Settings & privacy')}
                    subtitle={t(
                      'คุณเป็นเจ้าของบันทึกและเส้นทางการเรียนรู้ของคุณ',
                      'Your reflections and learning journey belong to you.',
                    )}
                  />
                  <section className="panel settings-panel">
                    <h3>{t('บัญชีผู้ใช้', 'Your identity')}</h3>
                    <p>{user.email}</p>
                    <p className="muted">
                      {demo
                        ? t(
                            'บัญชีพัฒนาใช้คุกกี้เฉพาะเบราว์เซอร์ เมื่อล้างคุกกี้หรือออกจากระบบ จะเข้าไม่ถึงข้อมูลเดิม กรุณาส่งออกก่อน',
                            'Local identity is tied to this browser cookie. Clearing it or signing out loses access to the identity; export your data first.',
                          )
                        : t('ยืนยันตัวตนด้วย Supabase Auth', 'Authenticated with Supabase Auth')}
                    </p>
                    <hr />
                    <h3>{t('การแสดงผล', 'Appearance')}</h3>
                    <div className="button-row">
                      <button className="secondary" onClick={() => setLight(!light)}>
                        {light
                          ? t('เปลี่ยนเป็นธีมมืด', 'Use dark theme')
                          : t('เปลี่ยนเป็นธีมสว่าง', 'Use light theme')}
                      </button>
                      <button
                        className="secondary"
                        onClick={() => setLang(lang === 'th' ? 'en' : 'th')}
                      >
                        {t('English navigation', 'เมนูภาษาไทย')}
                      </button>
                    </div>
                    <p className="muted">
                      {t(
                        'บทฝึกและเนื้อหาหลักใช้ภาษาไทยในเวอร์ชันนี้',
                        'Practice content is in Thai in this version.',
                      )}
                    </p>
                    <hr />
                    <h3>{t('ข้อมูลของคุณ', 'Your data')}</h3>
                    <p className="muted">
                      {t(
                        'ส่งออก session บทสนทนา ผลประเมิน และบันทึกเป็น JSON',
                        'Export sessions, conversations, assessments, and reflections as JSON.',
                      )}
                    </p>
                    <div className="button-row">
                      <button
                        className="secondary"
                        onClick={() => {
                          const url = URL.createObjectURL(
                            new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
                          );
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = 'yoniso-export.json';
                          a.click();
                          URL.revokeObjectURL(url);
                        }}
                      >
                        <Download size={17} />
                        {t('ส่งออกข้อมูล', 'Export data')}
                      </button>
                      <button
                        className="danger"
                        disabled={busy}
                        onClick={() => {
                          if (
                            window.prompt(
                              t(
                                'พิมพ์ DELETE เพื่อลบข้อมูลการฝึกและบันทึกทั้งหมด (ไม่ลบบัญชี Auth)',
                                'Type DELETE to remove all learning data (not your Auth account)',
                              ),
                            ) === 'DELETE'
                          )
                            run(async () => {
                              await api('deleteData', { confirm: 'DELETE' });
                              await refresh();
                              setNotice(t('ลบข้อมูลการเรียนรู้แล้ว', 'Learning data deleted'));
                            });
                        }}
                      >
                        <Trash2 size={17} />
                        {t('ลบข้อมูลการเรียนรู้', 'Delete learning data')}
                      </button>
                    </div>
                    <p className="muted">
                      {t(
                        'การลบบัญชี Supabase Auth ต้องดำเนินการผ่านผู้ดูแลระบบในเวอร์ชันนี้',
                        'Auth account deletion requires an administrator in this version.',
                      )}
                    </p>
                  </section>
                </>
              )}
            </>
          )}
          <footer>
            <span>
              YONISO <span className="footer-dot">·</span> The Art of Thinking
            </span>
            <span>{t('ฝึกความคิด บ่มเพาะปัญญา', 'Train your mind. Cultivate your wisdom.')}</span>
          </footer>
        </main>
      </div>
      {notice && (
        <div className="toast" role="status">
          <Check size={18} />
          {notice}
        </div>
      )}
      {search && (
        <div className="modal-backdrop" onClick={() => setSearch(false)}>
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
              <button
                className="icon-button"
                onClick={() => setSearch(false)}
                aria-label="Close search"
              >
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
                    setSearch(false);
                  }}
                >
                  <n.icon size={19} />
                  {t(n.th, n.en)}
                </button>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
type T = (th: string, en: string) => string;
function Heading({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="page-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="muted">{subtitle}</p>
      </div>
    </div>
  );
}
function Stat({
  icon: Icon,
  label,
  value,
  unit,
  detail,
}: {
  icon: typeof Clock;
  label: string;
  value: number;
  unit: string;
  detail: string;
}) {
  return (
    <section className="stat">
      <div className="stat-top">
        <span>{label}</span>
        <Icon size={18} />
      </div>
      <div className="stat-value">
        {value}
        <small>{unit}</small>
      </div>
      <p>{detail}</p>
    </section>
  );
}
function ModuleCard({
  m,
  index,
  lang,
  count,
  onClick,
}: {
  m: (typeof modules)[number];
  index: number;
  lang: string;
  count: number;
  onClick: () => void;
}) {
  const Icon = icons[m.icon];
  return (
    <button className="module-card" onClick={onClick}>
      <div className="module-top">
        <span className={`module-symbol tone-${index}`}>
          <Icon size={24} strokeWidth={1.5} />
        </span>
        <ChevronRight size={16} />
      </div>
      <p className="module-en">{m.en}</p>
      <h3>{m.name}</h3>
      <p className="module-description">{lang === 'th' ? m.subtitle : m.description}</p>
      <div className="module-bottom">
        <span>{lang === 'th' ? 'ฝึกสำเร็จ' : 'Completed'}</span>
        <strong>
          {count} {lang === 'th' ? 'ครั้ง' : 'times'}
        </strong>
      </div>
    </button>
  );
}
function Progress({ sessions, t }: { sessions: Session[]; t: T }) {
  const progress = skillProgress(sessions).filter((s) => s.score !== null);
  return (
    <section className="panel progress-panel">
      {!progress.length ? (
        <>
          <div className="empty-ring">
            <Leaf size={28} />
          </div>
          <div>
            <h3>{t('ให้พัฒนาการค่อย ๆ ปรากฏจากการฝึก', 'Let growth emerge through practice')}</h3>
            <p className="muted">
              {t(
                'ยังไม่มีหลักฐานจากการประเมิน AI จริงเพียงพอ จึงยังไม่แสดงคะแนนทักษะ',
                'There is not yet enough real AI assessment evidence to display skill scores.',
              )}
            </p>
            <small className="muted">
              {t(
                'คะแนนเป็นเพียงข้อเสนอแนะในการฝึก ไม่ใช่ IQ หรือเครื่องมือวัดปัญญาที่ผ่านการรับรอง',
                'Practice feedback is not IQ or a validated measure of wisdom.',
              )}
            </small>
          </div>
        </>
      ) : (
        <div className="skills">
          {progress.map((p) => (
            <div key={p.skill}>
              <div className="skill-label">
                <span>{p.skill}</span>
                <span>
                  {p.score!.toFixed(1)} / 5 · {p.count} {t('หลักฐาน', 'observations')}
                </span>
              </div>
              <meter min={0} max={5} value={p.score!} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
function Empty({
  icon: Icon,
  title,
  text,
  action,
  actionLabel,
}: {
  icon: typeof History;
  title: string;
  text: string;
  action?: () => void;
  actionLabel?: string;
}) {
  return (
    <div className="empty-state">
      <Icon size={36} strokeWidth={1.2} />
      <h2>{title}</h2>
      <p className="muted">{text}</p>
      {action && (
        <button className="primary" onClick={action}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}
function Login({
  demo,
  busy,
  error,
  notice,
  onSubmit,
  t,
}: {
  demo: boolean;
  busy: boolean;
  error: string;
  notice: string;
  onSubmit: (action: string, input: Record<string, unknown>) => void;
  t: T;
}) {
  const [signup, setSignup] = useState(false);
  return (
    <div className="login-page">
      <section className="login-story">
        <a className="brand">
          <span className="brand-mark">
            <Leaf />
          </span>
          <span>
            YONISO<small>THE ART OF THINKING</small>
          </span>
        </a>
        <div>
          <p className="eyebrow">A LITTLE PRACTICE. A WISER YOU.</p>
          <h1>
            ฝึกความคิด
            <br />
            <em>บ่มเพาะปัญญา</em>
          </h1>
          <p>
            พื้นที่สงบสำหรับสำรวจความคิด ตั้งคำถาม
            <br />
            และเติบโตด้วยความเข้าใจของคุณเอง
          </p>
        </div>
        <Mandala />
        <small>TRAIN YOUR MIND. CULTIVATE YOUR WISDOM.</small>
      </section>
      <section className="login-form">
        <span className="icon-tile">
          <Compass size={28} />
        </span>
        <p className="eyebrow">WELCOME TO YOUR PRACTICE</p>
        <h2>{signup ? 'เริ่มเส้นทางของคุณ' : 'ยินดีต้อนรับสู่ YONISO'}</h2>
        <p className="muted">ทุกคำถามที่ดี คือจุดเริ่มต้นของความเข้าใจ</p>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="info-note" role="status">
            {notice}
          </p>
        )}
        {demo ? (
          <>
            <div className="info-note">
              <strong>โหมดพัฒนาในเครื่อง</strong>
              <p>
                ข้อมูลบันทึกจริงใน SQLite ส่วน AI เป็นโหมดจำลองเมื่อยังไม่มี API key
                ไม่ใช่ระบบประเมินปัญญาที่ผ่านการรับรอง
              </p>
            </div>
            <button className="primary full" disabled={busy} onClick={() => onSubmit('demo', {})}>
              <Play size={17} />
              {busy ? 'กำลังเริ่มต้น…' : 'เข้าสู่พื้นที่ฝึกส่วนตัว'}
            </button>
            <small className="muted">สร้างตัวตนเฉพาะเบราว์เซอร์นี้ ไม่ใช้บัญชีร่วม</small>
          </>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              onSubmit(signup ? 'signup' : 'signin', {
                email: form.get('email'),
                password: form.get('password'),
              });
            }}
          >
            <label>
              อีเมล
              <input name="email" type="email" autoComplete="email" required maxLength={254} />
            </label>
            <label>
              รหัสผ่าน
              <input
                name="password"
                type="password"
                minLength={8}
                maxLength={128}
                autoComplete={signup ? 'new-password' : 'current-password'}
                required
              />
            </label>
            <button className="primary full" disabled={busy}>
              {busy ? 'กำลังดำเนินการ…' : signup ? 'สร้างบัญชี' : 'เข้าสู่ระบบ'}
            </button>
            <button type="button" className="text-button" onClick={() => setSignup(!signup)}>
              {signup ? 'มีบัญชีแล้ว? เข้าสู่ระบบ' : 'ยังไม่มีบัญชี? สมัครสมาชิก'}
            </button>
          </form>
        )}
        <p className="login-note">
          “เราไม่ได้สร้าง AI ที่คิดแทนมนุษย์
          <br />
          แต่สร้างพื้นที่ให้มนุษย์ได้ฝึกคิดด้วยตนเอง”
        </p>
      </section>
    </div>
  );
}
function Training({
  busy,
  start,
  t,
  lang,
}: {
  busy: boolean;
  start: (input: Record<string, unknown>) => Promise<void>;
  t: T;
  lang: string;
}) {
  const [moduleId, setModule] = useState('analytical'),
    [duration, setDuration] = useState(30),
    [domain, setDomain] = useState(domains[0]),
    [difficulty, setDifficulty] = useState('beginner'),
    [customProblem, setCustom] = useState('');
  return (
    <>
      <Heading
        eyebrow="TRAIN YOUR MIND"
        title={t('วันนี้ อยากสำรวจความคิดด้านไหน?', 'What would you like to explore?')}
        subtitle={t(
          'เลือกหลักการ บริบท และเวลาที่เหมาะกับคุณ',
          'Choose a principle, a context, and a pace that fits your day.',
        )}
      />
      <div className="training-layout">
        <div className="training-modules">
          {modules.map((m) => {
            const Icon = icons[m.icon];
            return (
              <button
                className={`training-option ${moduleId === m.id ? 'selected' : ''}`}
                onClick={() => setModule(m.id)}
                key={m.id}
              >
                <span className="icon-tile">
                  <Icon />
                </span>
                <span>
                  <span className="eyebrow">{m.en}</span>
                  <strong>{m.name}</strong>
                  <span className="muted">{m.description}</span>
                </span>
                <span className="radio">{moduleId === m.id && <span />}</span>
              </button>
            );
          })}
        </div>
        <form
          className="panel training-config"
          onSubmit={(e) => {
            e.preventDefault();
            start({ moduleId, duration, domain, difficulty, customProblem });
          }}
        >
          <h3>{t('จัดเวลาสำหรับความคิด', 'Make time for your mind')}</h3>
          <p className="muted">
            {t(
              'เวลาที่เลือกเป็นกรอบการฝึก คุณสามารถใช้เวลาตามต้องการ',
              'The selected time is a guide. Move at your own pace.',
            )}
          </p>
          <label>{t('ระยะเวลา', 'Duration')}</label>
          <div className="duration-options">
            {[10, 15, 30, 60].map((n) => (
              <button
                type="button"
                className={duration === n ? 'selected' : ''}
                key={n}
                onClick={() => setDuration(n)}
              >
                {n}
                <small>{t('นาที', 'min')}</small>
              </button>
            ))}
          </div>
          <label>
            {t('บริบทที่สนใจ', 'Your context')}
            <select value={domain} onChange={(e) => setDomain(e.target.value)}>
              {domains.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          <label>
            {t('ระดับความท้าทาย', 'Challenge level')}
            <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
              <option value="beginner">{t('เริ่มต้นสำรวจ', 'Beginner')}</option>
              <option value="intermediate">{t('ฝึกประยุกต์ใช้', 'Intermediate')}</option>
              <option value="advanced">{t('วิเคราะห์เชิงลึก', 'Advanced')}</option>
            </select>
          </label>
          <label>
            {t('นำปัญหาของคุณมาฝึก (ไม่บังคับ)', 'Bring your own situation (optional)')}
            <textarea
              rows={3}
              value={customProblem}
              onChange={(e) => setCustom(e.target.value)}
              maxLength={3000}
              placeholder={t(
                'เรื่องอะไรที่คุณอยากทำความเข้าใจให้ดีขึ้น?',
                'What would you like to understand better?',
              )}
            />
          </label>
          <button className="primary full" disabled={busy}>
            <Play size={16} />
            {busy ? t('กำลังเตรียมบทฝึก…', 'Preparing…') : t('เริ่มพื้นที่ฝึกของฉัน', 'Begin my practice')}
          </button>
          <small className="muted">
            {lang === 'th'
              ? 'ตอบด้วยตนเองก่อนรับคำใบ้ ไม่มีคำตอบที่ต้องสมบูรณ์แบบ'
              : 'Try your own reasoning before asking for a hint.'}
          </small>
        </form>
      </div>
    </>
  );
}
function SessionPanel({
  session: s,
  busy,
  action,
  t,
  mock,
}: {
  session: Session;
  busy: boolean;
  action: (a: string, input?: Record<string, unknown>) => Promise<void>;
  t: T;
  mock: boolean;
}) {
  const [answer, setAnswer] = useState(''),
    [reflection, setReflection] = useState(''),
    [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    setAnswer('');
    setReflection('');
  }, [s.id]);
  useEffect(() => {
    if (s.status === 'completed') return;
    const start = Date.now();
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [s.id, s.status]);
  const m = getModule(s.moduleId);
  return (
    <>
      <Heading
        eyebrow={m.en.toUpperCase()}
        title={m.name}
        subtitle={`${s.domain} · ${s.duration} ${t('นาทีที่วางแผนไว้', 'planned minutes')} · ${t('เวลาหน้านี้', 'Time on this page')} ${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')}`}
      />
      <div className="session-layout">
        <aside className="panel phase-panel">
          <p className="eyebrow">YOUR PRACTICE FLOW</p>
          {phases.map((phase, i) => (
            <div
              className={`phase ${s.phase === i ? 'current' : ''} ${s.phase > i ? 'done' : ''}`}
              key={phase}
            >
              <span>{s.phase > i ? <Check size={14} /> : i + 1}</span>
              <p>{phase}</p>
            </div>
          ))}
          <p className="muted">
            {t(
              'คำถามที่ดี สำคัญกว่าคำตอบที่รวดเร็ว',
              'A thoughtful question matters more than a quick answer.',
            )}
          </p>
        </aside>
        <section className="panel dialogue">
          <div className="dialogue-header">
            <span className="icon-tile">
              <Sparkles size={19} />
            </span>
            <div>
              <strong>YONISO Trainer</strong>
              <small className="muted">
                {mock
                  ? t('โค้ชจำลอง · ไม่ให้คะแนน', 'Simulated coach · unscored')
                  : t('AI โค้ชฝึกความคิด', 'AI thinking coach')}
              </small>
            </div>
            <span className="status">
              {s.status === 'completed' ? t('จบแล้ว', 'Completed') : t('กำลังฝึก', 'Practising')}
            </span>
          </div>
          <div className="messages" aria-live="polite">
            {s.messages.map((message, i) => (
              <div className={`message ${message.role}`} key={i}>
                <span className="message-author">
                  {message.role === 'assistant' ? 'YONISO' : t('ความคิดของคุณ', 'Your thoughts')}
                </span>
                <p>{message.text}</p>
              </div>
            ))}
          </div>
          {s.status === 'active' ? (
            <>
              <form
                className="answer-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  await action('answer', { answer });
                }}
              >
                <label htmlFor="answer">
                  {t('ลองอธิบายด้วยเหตุผลของคุณ', 'Explore your reasoning')}
                </label>
                <textarea
                  id="answer"
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder={t(
                    'ฉันคิดว่า… เพราะ… และสิ่งที่ยังไม่แน่ใจคือ…',
                    'I think… because… What I’m still unsure about is…',
                  )}
                  minLength={10}
                  maxLength={6000}
                  required
                  rows={4}
                />
                <div className="answer-actions">
                  <button
                    type="button"
                    className="text-button"
                    disabled={
                      busy || !s.messages.some((x) => x.role === 'user' && x.phase === s.phase)
                    }
                    onClick={() => action('hint')}
                  >
                    <Lightbulb size={16} />
                    {t('ขอคำใบ้', 'A gentle hint')}
                  </button>
                  <button className="primary" disabled={busy}>
                    <Send size={16} />
                    {busy
                      ? t('กำลังพิจารณา…', 'Reflecting…')
                      : t('ส่งความคิด / ปรับคำตอบ', 'Share / revise answer')}
                  </button>
                </div>
              </form>
              <div className="advance-panel">
                {s.phase === 4 && (
                  <label>
                    {t('บันทึกสรุปและการนำไปใช้', 'Final reflection and application')}
                    <textarea
                      value={reflection}
                      onChange={(e) => setReflection(e.target.value)}
                      minLength={10}
                      maxLength={5000}
                      rows={3}
                    />
                  </label>
                )}
                <button
                  className="secondary"
                  disabled={
                    busy ||
                    !s.messages.some((x) => x.role === 'user' && x.phase === s.phase) ||
                    (s.phase === 4 && reflection.trim().length < 10)
                  }
                  onClick={() => action('advance', { reflection })}
                >
                  {s.phase === 4
                    ? t('จบบทฝึกและบันทึก', 'Complete & save')
                    : t('ไปขั้นตอนถัดไป', 'Continue to next step')}
                </button>
              </div>
            </>
          ) : (
            <div className="advance-panel">
              <h3>{t('สิ่งที่คุณนำกลับไป', 'Your take-away')}</h3>
              <p>{s.reflection}</p>
            </div>
          )}
        </section>
      </div>
      {s.assessment && (
        <section className="panel assessment">
          <h3>{t('ข้อเสนอแนะจากการฝึก', 'Practice feedback')}</h3>
          <p className="muted">
            {s.assessment.simulated
              ? t('ข้อมูลจาก AI จำลอง ไม่มีคะแนนประเมิน', 'Simulated feedback; no scores assigned')
              : t(
                  'คะแนนจากหลักฐานเฉพาะคำตอบ ไม่ใช่การวัด IQ',
                  'Scores reflect this answer only, not IQ.',
                )}
          </p>
          {!s.assessment.simulated && (
            <div className="assessment-grid">
              {s.assessment.dimensions.map((d) => (
                <div key={d.skill}>
                  <h4>
                    {d.skill}{' '}
                    <span className="gold">
                      {d.score === null ? 'Not Enough Evidence' : `${d.score}/5`}
                    </span>
                  </h4>
                  <p>
                    {d.evidence ? `“${d.evidence}”` : t('หลักฐานไม่เพียงพอ', 'Not enough evidence')}
                  </p>
                  <p className="muted">{d.strength}</p>
                  <p>{d.improvement}</p>
                  <small className="muted">Confidence: {d.confidence}</small>
                </div>
              ))}
            </div>
          )}
          <p>
            {t('บทฝึกต่อไป: ', 'Next practice: ')}
            {s.assessment.nextExercise}
          </p>
        </section>
      )}
    </>
  );
}
const journalFields = [
  ['event', 'เหตุการณ์', 'What happened'],
  ['facts', 'ข้อเท็จจริง', 'Facts'],
  ['feelings', 'ความรู้สึก', 'Feelings'],
  ['interpretation', 'การตีความ', 'Interpretation'],
  ['assumptions', 'สมมติฐาน', 'Assumptions'],
  ['causes', 'เหตุปัจจัย', 'Causes & conditions'],
  ['options', 'ทางเลือก', 'Options'],
  ['decision', 'การตัดสินใจ', 'Decision'],
  ['outcome', 'ผลลัพธ์', 'Outcome'],
  ['lesson', 'บทเรียนที่ได้รับ', 'What I learned'],
] as const;
function JournalPanel({
  journals,
  busy,
  save,
  remove,
  t,
}: {
  journals: Journal[];
  busy: boolean;
  save: (input: Record<string, unknown>) => Promise<void>;
  remove: (id: string) => void;
  t: T;
}) {
  const [writing, setWriting] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const d = Object.fromEntries(new FormData(form));
    await save(d);
  }
  return (
    <>
      <Heading
        eyebrow="A SPACE TO PAUSE & REFLECT"
        title={t('บันทึกปัญญา', 'Wisdom journal')}
        subtitle={t(
          'มองเห็นความคิดของตัวเอง ด้วยการค่อย ๆ เขียนออกมา',
          'Make your thinking visible, one reflection at a time.',
        )}
      />
      <button className="primary" onClick={() => setWriting(!writing)}>
        <NotebookPen size={17} />
        {writing ? t('ปิดแบบฟอร์ม', 'Close editor') : t('เขียนบันทึกใหม่', 'New reflection')}
      </button>
      {writing && (
        <form onSubmit={submit} className="panel journal-form">
          <label>
            {t('ชื่อบันทึก', 'Title')}
            <input name="title" required maxLength={200} />
          </label>
          <div className="journal-fields">
            {journalFields.map(([key, th, en]) => (
              <label key={key}>
                {t(th, en)}
                <textarea
                  name={key}
                  required={key === 'event'}
                  rows={3}
                  maxLength={key === 'feelings' ? 3000 : 5000}
                />
              </label>
            ))}
          </div>
          <button className="primary" disabled={busy}>
            {busy ? t('กำลังบันทึก…', 'Saving…') : t('บันทึกความคิด', 'Save reflection')}
          </button>
        </form>
      )}
      {!journals.length ? (
        <Empty
          icon={NotebookPen}
          title={t('ความเข้าใจเริ่มจากการสังเกต', 'Understanding begins with noticing')}
          text={t(
            'วันนี้เกิดอะไรขึ้น คุณรู้สึกอย่างไร และมีอะไรที่ได้เรียนรู้?',
            'What happened today? How did you feel, and what did you learn?',
          )}
        />
      ) : (
        <div className="journal-list">
          {journals.map((j) => (
            <article key={j.id} className="panel journal-entry">
              <div className="section-title">
                <h3>{j.title}</h3>
                <button
                  className="icon-button"
                  aria-label="Delete reflection"
                  disabled={busy}
                  onClick={() => {
                    if (confirm(t('ลบบันทึกนี้?', 'Delete this reflection?'))) remove(j.id);
                  }}
                >
                  <Trash2 size={17} />
                </button>
              </div>
              <small className="muted">
                {new Date(j.createdAt).toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok' })}
              </small>
              {journalFields
                .filter(([key]) => j[key])
                .map(([key, th, en]) => (
                  <div className="journal-field" key={key}>
                    <h4>{t(th, en)}</h4>
                    <p>{j[key]}</p>
                  </div>
                ))}
            </article>
          ))}
        </div>
      )}
    </>
  );
}
