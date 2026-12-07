import { useState } from 'react';
import { Repeat, Undo2, Flag } from 'lucide-react';
import { domains, getModule } from '@/lib/content';
import { patternCatalog, patternIds, type PatternId } from '@/lib/pattern-catalog';
import { patternStats, CLEAR_STREAK, RECURRING_SESSIONS } from '@/lib/patterns';
import type { Session } from '@/lib/schemas';
import { Empty, Heading, type Lang, type StartConfig, type T } from './shared';

export type Dispute = (input: {
  id: string;
  recordId: string;
  pattern: PatternId;
  disputed: boolean;
}) => Promise<boolean>;

const statusLabel = {
  recurring: ['พบซ้ำ', 'Recurring'],
  occasional: ['พบบางครั้ง', 'Occasional'],
  improving: ['กำลังดีขึ้น', 'Improving'],
} as const;

export function ThinkingPatterns({
  sessions,
  busy,
  lang,
  t,
  start,
}: {
  sessions: Session[];
  busy: boolean;
  lang: Lang;
  t: T;
  start: (config: StartConfig) => Promise<void>;
}) {
  const stats = patternStats(sessions);
  const [open, setOpen] = useState<PatternId | null>(null);
  const L = (pair: readonly [string, string]) => t(pair[0], pair[1]);
  const locale = lang === 'th' ? 'th-TH' : 'en-GB';
  const fmt = (iso: string) =>
    new Date(iso).toLocaleDateString(locale, {
      timeZone: 'Asia/Bangkok',
      day: 'numeric',
      month: 'short',
    });
  const seen = new Set(stats.map((s) => s.pattern));

  return (
    <>
      <Heading
        eyebrow="NOTICE THE PATTERN, NOT THE PERSON"
        title={t('รูปแบบการคิด', 'Thinking patterns')}
        subtitle={t(
          'กับดักความคิดที่ AI สังเกตเห็นในคำตอบของคุณ พร้อมคำพูดที่เป็นหลักฐาน เพื่อให้คุณจับมันได้เองในครั้งต่อไป',
          'Reasoning pitfalls the AI noticed in your answers, with the quoted evidence, so you can catch them yourself next time.',
        )}
      />
      <div className="info-note">
        {t(
          `รูปแบบเหล่านี้อธิบายเหตุผลในคำตอบ ไม่ใช่ตัวคุณ “พบซ้ำ” คือพบใน ${RECURRING_SESSIONS} บทฝึกขึ้นไป “กำลังดีขึ้น” คือไม่พบใน ${CLEAR_STREAK} บทฝึกล่าสุด ถ้าคิดว่า AI เข้าใจผิด กด “ไม่เห็นด้วย” ได้`,
          `These describe reasoning in an answer, not you. “Recurring” means seen in ${RECURRING_SESSIONS}+ sessions; “improving” means absent from the last ${CLEAR_STREAK}. If the AI got it wrong, mark it “disagree”.`,
        )}
      </div>

      {!stats.length ? (
        <Empty
          icon={Repeat}
          title={t('ยังไม่พบรูปแบบที่ต้องระวัง', 'No patterns noticed yet')}
          text={t(
            'AI จริงจะชี้รูปแบบเมื่อเห็นชัดในคำตอบ โหมด AI จำลองไม่วิเคราะห์ส่วนนี้ ระหว่างนี้ลองทำความรู้จักกับดักความคิดด้านล่าง',
            'A real AI points out patterns when they are clear in an answer; simulated AI does not. Meanwhile, get to know the pitfalls below.',
          )}
        />
      ) : (
        <div className="pattern-list">
          {stats.map((s) => {
            const info = patternCatalog[s.pattern];
            const mod = getModule(info.module);
            return (
              <section className={`panel pattern-card status-${s.status}`} key={s.pattern}>
                <div className="pattern-head">
                  <div>
                    <span className={`pattern-status ${s.status}`}>{L(statusLabel[s.status])}</span>
                    <h3>{lang === 'th' ? info.th : info.en}</h3>
                    <p className="muted">{L(info.about)}</p>
                  </div>
                  <div className="pattern-numbers">
                    <strong>{s.sessions}</strong>
                    <small>{t('บทฝึก', 'sessions')}</small>
                  </div>
                </div>
                <p className="muted pattern-meta">
                  {t('ล่าสุด', 'Last seen')} {fmt(s.lastAt)} · {s.recent}{' '}
                  {t('ครั้งใน 30 วัน', 'in 30 days')}
                  {s.selfCorrected > 0 &&
                    ` · ${t(`แก้ได้เองระหว่างฝึก ${s.selfCorrected} ครั้ง`, `self-corrected ${s.selfCorrected}×`)}`}
                  {s.clearStreak > 0 &&
                    ` · ${t(`ไม่พบใน ${s.clearStreak} บทฝึกล่าสุด`, `absent from the last ${s.clearStreak} sessions`)}`}
                  {s.disputed > 0 && ` · ${t(`ไม่เห็นด้วย ${s.disputed}`, `${s.disputed} disputed`)}`}
                </p>
                <p className="pattern-check">
                  <strong>{t('ถามตัวเอง', 'Ask yourself')}:</strong> {L(info.check)}
                </p>
                <div className="button-row">
                  <button
                    className="text-button"
                    onClick={() => setOpen(open === s.pattern ? null : s.pattern)}
                  >
                    {open === s.pattern
                      ? t('ซ่อนหลักฐาน', 'Hide evidence')
                      : t(
                          `ดูหลักฐาน ${s.occurrences.length} รายการ`,
                          `Show ${s.occurrences.length} quotes`,
                        )}
                  </button>
                  <button
                    className="text-button gold"
                    disabled={busy}
                    onClick={() =>
                      start({
                        moduleId: info.module,
                        duration: 15,
                        domain: domains[0],
                        difficulty: 'beginner',
                        customProblem: '',
                      })
                    }
                  >
                    {t(`ฝึกกับ${mod.name}`, `Practise with ${mod.en}`)}
                  </button>
                </div>
                {open === s.pattern && (
                  <ul className="pattern-quotes">
                    {[...s.occurrences].reverse().map((o, i) => (
                      <li key={`${o.recordId}-${i}`}>
                        <small className="muted">
                          {fmt(o.at)} ·{' '}
                          {lang === 'th' ? getModule(o.moduleId).name : getModule(o.moduleId).en}
                        </small>
                        <p>“{o.evidence}”</p>
                        {o.note && <p className="muted">{o.note}</p>}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}

      <section className="panel pattern-glossary">
        <h3>{t('รู้จักกับดักความคิด', 'Know the pitfalls')}</h3>
        <dl>
          {patternIds
            .filter((id) => !seen.has(id))
            .map((id) => {
              const info = patternCatalog[id];
              return (
                <div key={id}>
                  <dt>{lang === 'th' ? info.th : info.en}</dt>
                  <dd className="muted">
                    {L(info.about)} {t('ถามตัวเอง', 'Ask')}: {L(info.check)}
                  </dd>
                </div>
              );
            })}
        </dl>
      </section>
    </>
  );
}

/** Patterns noticed in one session, with dispute toggles (session view). */
export function SessionPatterns({
  session,
  busy,
  t,
  lang,
  dispute,
}: {
  session: Session;
  busy: boolean;
  t: T;
  lang: Lang;
  dispute: Dispute;
}) {
  const items = (session.patternLog ?? [])
    .flatMap((r) => r.patterns.map((p) => ({ ...p, recordId: r.id, phase: r.phase })))
    .reverse();
  if (!items.length) return null;
  return (
    <section className="panel session-patterns">
      <h3>{t('รูปแบบการคิดที่สังเกตในบทฝึกนี้', 'Thinking patterns noticed in this session')}</h3>
      <ul className="pattern-quotes">
        {items.map((p, i) => {
          const info = patternCatalog[p.pattern];
          return (
            <li key={`${p.recordId}-${p.pattern}-${i}`} className={p.disputed ? 'is-disputed' : ''}>
              <div>
                <strong>{lang === 'th' ? info.th : info.en}</strong>
                <p>“{p.evidence}”</p>
                {p.note && <p className="muted">{p.note}</p>}
              </div>
              <button
                className="text-button"
                disabled={busy}
                onClick={() =>
                  dispute({
                    id: session.id,
                    recordId: p.recordId,
                    pattern: p.pattern,
                    disputed: !p.disputed,
                  })
                }
              >
                {p.disputed ? <Undo2 size={14} /> : <Flag size={14} />}
                {p.disputed ? t('ยกเลิก', 'Undo') : t('ไม่เห็นด้วย', 'Disagree')}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
