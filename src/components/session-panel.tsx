import { useEffect, useState } from 'react';
import { Check, Lightbulb, Send, Sparkles } from 'lucide-react';
import { getModule, phases } from '@/lib/content';
import type { Session } from '@/lib/schemas';
import { Heading, type Lang, type T } from './shared';
import { SessionPatterns, type Dispute } from './thinking-patterns';

export function SessionPanel({
  session: s,
  busy,
  action,
  t,
  lang,
  mock,
  dispute,
}: {
  session: Session;
  busy: boolean;
  action: (a: string, input?: Record<string, unknown>) => Promise<void>;
  t: T;
  lang: Lang;
  mock: boolean;
  dispute: Dispute;
}) {
  const [answer, setAnswer] = useState('');
  const [reflection, setReflection] = useState('');
  const [elapsed, setElapsed] = useState(0);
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
  const answeredThisPhase = s.messages.some((x) => x.role === 'user' && x.phase === s.phase);
  const clock = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')}`;

  return (
    <>
      <Heading
        eyebrow={m.en.toUpperCase()}
        title={m.name}
        subtitle={`${s.domain} · ${s.duration} ${t('นาทีที่วางแผนไว้', 'planned minutes')} · ${t('เวลาหน้านี้', 'Time on this page')} ${clock}`}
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
                    disabled={busy || !answeredThisPhase}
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
                    busy || !answeredThisPhase || (s.phase === 4 && reflection.trim().length < 10)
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
      {s.assessment && <AssessmentPanel assessment={s.assessment} t={t} />}
      <SessionPatterns session={s} busy={busy} t={t} lang={lang} dispute={dispute} />
    </>
  );
}

function AssessmentPanel({
  assessment,
  t,
}: {
  assessment: NonNullable<Session['assessment']>;
  t: T;
}) {
  return (
    <section className="panel assessment">
      <h3>{t('ข้อเสนอแนะจากการฝึก', 'Practice feedback')}</h3>
      <p className="muted">
        {assessment.simulated
          ? t('ข้อมูลจาก AI จำลอง ไม่มีคะแนนประเมิน', 'Simulated feedback; no scores assigned')
          : t('คะแนนจากหลักฐานเฉพาะคำตอบ ไม่ใช่การวัด IQ', 'Scores reflect this answer only, not IQ.')}
      </p>
      {!assessment.simulated && (
        <div className="assessment-grid">
          {assessment.dimensions.map((d) => (
            <div key={d.skill}>
              <h4>
                {d.skill}{' '}
                <span className="gold">
                  {d.score === null ? 'Not Enough Evidence' : `${d.score}/5`}
                </span>
              </h4>
              <p>{d.evidence ? `“${d.evidence}”` : t('หลักฐานไม่เพียงพอ', 'Not enough evidence')}</p>
              <p className="muted">{d.strength}</p>
              <p>{d.improvement}</p>
              <small className="muted">Confidence: {d.confidence}</small>
            </div>
          ))}
        </div>
      )}
      <p>
        {t('บทฝึกต่อไป: ', 'Next practice: ')}
        {assessment.nextExercise}
      </p>
    </section>
  );
}
