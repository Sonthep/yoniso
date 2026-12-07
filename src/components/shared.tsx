import {
  BookOpen,
  Brain,
  Compass,
  CalendarCheck,
  GitFork,
  History,
  LayoutDashboard,
  Mountain,
  Network,
  Repeat,
  NotebookPen,
  Sparkles,
  Target,
  type LucideIcon,
} from 'lucide-react';

/** Translation helper: returns the Thai or English string for the active language. */
export type T = (th: string, en: string) => string;
export type Lang = 'th' | 'en';
export type View =
  | 'dashboard'
  | 'training'
  | 'journal'
  | 'review'
  | 'tree'
  | 'mastery'
  | 'library'
  | 'history'
  | 'memory'
  | 'patterns'
  | 'settings'
  | 'session';
export type User = { id: string; email: string; demo: boolean } | null;
export type StartConfig = Record<string, unknown>;

export const nav = [
  { id: 'dashboard', th: 'ภาพรวมของคุณ', en: 'Overview', icon: LayoutDashboard },
  { id: 'training', th: 'พื้นที่ฝึกความคิด', en: 'Training center', icon: Compass },
  { id: 'journal', th: 'บันทึกปัญญา', en: 'Wisdom journal', icon: NotebookPen },
  { id: 'mastery', th: 'โครงการฝึกฝน', en: 'Mastery projects', icon: Mountain },
  { id: 'patterns', th: 'รูปแบบการคิด', en: 'Thinking patterns', icon: Repeat },
  { id: 'tree', th: 'แผนผังทักษะ', en: 'Skill tree', icon: GitFork },
  { id: 'review', th: 'สรุปรายสัปดาห์', en: 'Weekly review', icon: CalendarCheck },
  { id: 'library', th: 'คลังความรู้', en: 'Wisdom library', icon: BookOpen },
  { id: 'history', th: 'เส้นทางการฝึก', en: 'Training history', icon: History },
  { id: 'memory', th: 'ความจำการเรียนรู้', en: 'Learning memory', icon: Brain },
] as const;

export const icons = {
  sparkles: Sparkles,
  network: Network,
  book: BookOpen,
  compass: Compass,
  target: Target,
};

export async function api(action: string, input: Record<string, unknown> = {}, auth = false) {
  const r = await fetch(auth ? '/api/auth' : '/api/app', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...input }),
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error || 'เกิดข้อผิดพลาด');
  return data;
}

export function Mandala() {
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

export function Heading({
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

export function Empty({
  icon: Icon,
  title,
  text,
  action,
  actionLabel,
}: {
  icon: LucideIcon;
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
