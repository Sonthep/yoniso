'use client';
import { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import type { Session, UserData } from '@/lib/schemas';
import { CommandPalette, Sidebar, Topbar } from './app-chrome';
import { Dashboard } from './dashboard';
import { History } from './history';
import { JournalPanel } from './journal-panel';
import { Library } from './library';
import { Login } from './login';
import { SessionPanel } from './session-panel';
import { SettingsPanel } from './settings';
import { SkillTreePanel } from './skill-tree-panel';
import { MasteryProjects } from './mastery-projects';
import { LearningMemory } from './learning-memory';
import { ThinkingPatterns } from './thinking-patterns';
import { api, type Lang, type StartConfig, type User, type View } from './shared';
import { Training } from './training';
import { WeeklyReviewPanel } from './weekly-review';

export function Workspace({ user, demo, mock }: { user: User; demo: boolean; mock: boolean }) {
  const [view, setView] = useState<View>('dashboard');
  const [data, setData] = useState<UserData>({ sessions: [], journals: [] });
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(!!user);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [mobile, setMobile] = useState(false);
  const [lang, setLang] = useState<Lang>('th');
  const [light, setLight] = useState(false);
  const [search, setSearch] = useState(false);
  const t = (th: string, en: string) => (lang === 'th' ? th : en);

  // Restore persisted preferences.
  useEffect(() => {
    if (localStorage.getItem('yoniso-language') === 'en') setLang('en');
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

  // Global shortcuts: Ctrl/Cmd+K toggles search, Escape closes overlays.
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
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  function go(v: View) {
    setView(v);
    setMobile(false);
    setError('');
  }
  // One server action at a time: the ref blocks double clicks that land before
  // React re-renders with busy=true. Resolves true when the action succeeded.
  const inFlight = useRef(false);
  async function run(fn: () => Promise<void>): Promise<boolean> {
    if (inFlight.current) return false;
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      await fn();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'เกิดข้อผิดพลาด');
      return false;
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  async function start(config: StartConfig) {
    await run(async () => {
      setSession(await api('start', config));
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
  const toggleTheme = () => setLight(!light);
  const toggleLang = () => setLang(lang === 'th' ? 'en' : 'th');

  if (!user)
    return (
      <Login
        demo={demo}
        busy={busy}
        error={error}
        notice={notice}
        onSubmit={(action, input) =>
          run(async () => {
            const result = await api(action, input, true);
            if (result.confirmationRequired) setNotice('กรุณาตรวจสอบอีเมลเพื่อยืนยันบัญชี');
            else window.location.reload();
          })
        }
      />
    );

  return (
    <div className="app-shell">
      <Sidebar
        open={mobile}
        view={view}
        t={t}
        userLabel={user.demo ? t('บัญชีพัฒนาเฉพาะเครื่อง', 'Local development identity') : user.email}
        go={go}
        onClose={() => setMobile(false)}
        onSignOut={() =>
          run(async () => {
            await api('signout', {}, true);
            window.location.reload();
          })
        }
      />
      {mobile && (
        <button className="scrim" onClick={() => setMobile(false)} aria-label="Close navigation" />
      )}
      <div className="main-wrap">
        <Topbar
          view={view}
          lang={lang}
          light={light}
          t={t}
          onOpenMenu={() => setMobile(true)}
          onOpenSearch={() => setSearch(true)}
          onToggleTheme={toggleTheme}
          onToggleLang={toggleLang}
        />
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
                <Dashboard
                  sessions={data.sessions}
                  busy={busy}
                  lang={lang}
                  t={t}
                  go={go}
                  start={start}
                />
              )}
              {view === 'training' && <Training busy={busy} start={start} t={t} lang={lang} />}
              {view === 'session' && session && (
                <SessionPanel
                  session={session}
                  busy={busy}
                  action={sessionAction}
                  t={t}
                  lang={lang}
                  mock={mock}
                  dispute={(input) =>
                    run(async () => {
                      setSession(await api('patternDispute', input));
                      await refresh();
                    })
                  }
                />
              )}
              {view === 'journal' && (
                <JournalPanel
                  journals={data.journals}
                  busy={busy}
                  lang={lang}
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
              {view === 'mastery' && (
                <MasteryProjects
                  projects={data.projects ?? []}
                  busy={busy}
                  lang={lang}
                  t={t}
                  start={start}
                  call={(action, input) =>
                    run(async () => {
                      await api(action, input);
                      await refresh();
                    })
                  }
                />
              )}
              {view === 'patterns' && (
                <ThinkingPatterns
                  sessions={data.sessions}
                  busy={busy}
                  lang={lang}
                  t={t}
                  start={start}
                />
              )}
              {view === 'memory' && (
                <LearningMemory
                  data={data}
                  busy={busy}
                  lang={lang}
                  t={t}
                  call={(action, input) =>
                    run(async () => {
                      await api(action, input);
                      await refresh();
                    })
                  }
                />
              )}
              {view === 'tree' && (
                <SkillTreePanel
                  sessions={data.sessions}
                  busy={busy}
                  lang={lang}
                  t={t}
                  start={start}
                />
              )}
              {view === 'review' && (
                <WeeklyReviewPanel
                  data={data}
                  busy={busy}
                  lang={lang}
                  t={t}
                  start={start}
                  saveNote={(input) =>
                    run(async () => {
                      await api('weeklyNote', input);
                      await refresh();
                      setNotice(t('บันทึกสรุปสัปดาห์แล้ว', 'Weekly reflection saved'));
                    })
                  }
                />
              )}
              {view === 'library' && <Library busy={busy} t={t} start={start} />}
              {view === 'history' && (
                <History
                  sessions={data.sessions}
                  lang={lang}
                  t={t}
                  onBegin={() => go('training')}
                  onOpen={(s) => {
                    setSession(s);
                    go('session');
                  }}
                />
              )}
              {view === 'settings' && (
                <SettingsPanel
                  email={user.email}
                  demo={demo}
                  data={data}
                  busy={busy}
                  light={light}
                  t={t}
                  onToggleTheme={toggleTheme}
                  onToggleLang={toggleLang}
                  onDeleteData={() =>
                    run(async () => {
                      await api('deleteData', { confirm: 'DELETE' });
                      await refresh();
                      setNotice(t('ลบข้อมูลการเรียนรู้แล้ว', 'Learning data deleted'));
                    })
                  }
                />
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
      {search && <CommandPalette t={t} go={go} onClose={() => setSearch(false)} />}
    </div>
  );
}
