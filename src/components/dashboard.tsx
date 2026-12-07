import {
  ChevronRight,
  Clock,
  Compass,
  Flame,
  Leaf,
  Lightbulb,
  NotebookPen,
  Play,
  type LucideIcon,
} from 'lucide-react';
import { domains, modules } from '@/lib/content';
import { recommend, skillProgress } from '@/lib/progress';
import type { Session } from '@/lib/schemas';
import { icons, Mandala, type Lang, type StartConfig, type T, type View } from './shared';

export function Dashboard({
  sessions,
  busy,
  lang,
  t,
  go,
  start,
}: {
  sessions: Session[];
  busy: boolean;
  lang: Lang;
  t: T;
  go: (v: View) => void;
  start: (config: StartConfig) => Promise<void>;
}) {
  const completed = sessions.filter((s) => s.status === 'completed');
  const suggested = recommend(sessions);
  const today = new Date().toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'Asia/Bangkok',
  });
  const practiceDays = new Set(
    completed.map((s) =>
      new Date(s.completedAt!).toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' }),
    ),
  ).size;
  const quickStart = (moduleId: string, duration: number) =>
    start({ moduleId, duration, domain: domains[0], difficulty: 'beginner', customProblem: '' });

  return (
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
          detail={t('ทุกการฝึก คือก้าวเล็ก ๆ ที่มีความหมาย', 'Every practice is a meaningful step.')}
        />
        <Stat
          icon={Clock}
          label={t('เวลาที่วางแผนฝึกสะสม', 'Planned practice time')}
          value={completed.reduce((n, s) => n + s.duration, 0)}
          unit={t('นาที', 'minutes')}
          detail={t('รวมเวลาที่เลือกของบทฝึกที่จบแล้ว', 'Selected duration of completed sessions.')}
        />
        <Stat
          icon={Flame}
          label={t('วันที่ได้กลับมาฝึก', 'Practice days')}
          value={practiceDays}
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
            disabled={busy}
            onClick={() => quickStart(m.id, 30)}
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
              {t('วันนี้ ลองฝึก', 'Today, explore')} {lang === 'th' ? suggested.name : suggested.en}
            </h3>
            <p className="muted">
              {t(
                'แนะนำจากโมดูลที่คุณฝึกสำเร็จน้อยที่สุด เพื่อค่อย ๆ สำรวจให้ครบทุกด้าน',
                'Recommended from your least-practised module to broaden your practice.',
              )}
            </p>
            <button
              className="text-button gold"
              disabled={busy}
              onClick={() => quickStart(suggested.id, 15)}
            >
              {t('ลองบทฝึก 15 นาที', 'Try a 15-minute practice')}
            </button>
          </div>
        </section>
        <section className="panel journal-prompt">
          <p className="eyebrow">PAUSE & REFLECT</p>
          <h3>{t('วันนี้ คุณได้เปลี่ยนมุมมอง\nต่อเรื่องใดบ้าง?', 'What did you see\ndifferently today?')}</h3>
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
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  unit,
  detail,
}: {
  icon: LucideIcon;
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
  disabled,
  onClick,
}: {
  m: (typeof modules)[number];
  index: number;
  lang: Lang;
  count: number;
  disabled: boolean;
  onClick: () => void;
}) {
  const Icon = icons[m.icon];
  return (
    <button className="module-card" disabled={disabled} onClick={onClick}>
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
