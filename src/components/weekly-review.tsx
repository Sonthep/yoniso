import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, CalendarCheck, ChevronLeft, ChevronRight, Minus } from 'lucide-react';
import { skillLabel } from '@/lib/adaptive';
import { getModule } from '@/lib/content';
import { REVIEW_WEEKS, shiftWeek, weekStartOf, weeklyReview } from '@/lib/review';
import type { UserData } from '@/lib/schemas';
import { Empty, Heading, type Lang, type StartConfig, type T } from './shared';

const prompts: [string, string][] = [
  [
    'สัปดาห์นี้ ความคิดเรื่องใดของคุณเปลี่ยนไปมากที่สุด เพราะอะไร?',
    'Which of your views changed most this week, and why?',
  ],
  [
    'คุณสังเกตเห็นรูปแบบการคิดหรือการด่วนสรุปแบบใดที่เกิดซ้ำ?',
    'What thinking pattern or rushed conclusion did you notice repeating?',
  ],
  [
    'สัปดาห์หน้า คุณจะทดลองนำหลักการใดไปใช้ในสถานการณ์จริง?',
    'Which principle will you try in a real situation next week?',
  ],
];

export function WeeklyReviewPanel({
  data,
  busy,
  lang,
  t,
  start,
  saveNote,
}: {
  data: UserData;
  busy: boolean;
  lang: Lang;
  t: T;
  start: (config: StartConfig) => Promise<void>;
  saveNote: (input: { weekStart: string; note: string }) => Promise<boolean>;
}) {
  const current = weekStartOf(new Date());
  const oldest = shiftWeek(current, -(REVIEW_WEEKS - 1));
  const [week, setWeek] = useState(current);
  const review = weeklyReview(data, week);
  const [note, setNote] = useState(review.note?.note ?? '');
  useEffect(() => {
    setNote(review.note?.note ?? '');
  }, [week, review.note?.note]);

  const locale = lang === 'th' ? 'th-TH' : 'en-GB';
  const fmt = (iso: string, opts: Intl.DateTimeFormatOptions) =>
    new Date(iso).toLocaleDateString(locale, { timeZone: 'Asia/Bangkok', ...opts });
  const weekEnd = shiftWeek(week, 1);
  const range = `${fmt(`${week}T12:00:00+07:00`, { day: 'numeric', month: 'short' })} – ${fmt(
    new Date(Date.parse(`${weekEnd}T12:00:00+07:00`) - 86_400_000).toISOString(),
    { day: 'numeric', month: 'short', year: 'numeric' },
  )}`;
  const moduleName = (id: string) => (lang === 'th' ? getModule(id).name : getModule(id).en);
  const diff = review.completed - review.previousCompleted;

  return (
    <>
      <Heading
        eyebrow="PAUSE, LOOK BACK, LOOK AHEAD"
        title={t('สรุปรายสัปดาห์', 'Weekly review')}
        subtitle={t(
          'ทบทวนสิ่งที่ฝึก สิ่งที่เรียนรู้ และเลือกจุดโฟกัสของสัปดาห์หน้า',
          'Look back on your practice and what you learned, then choose next week’s focus.',
        )}
      />
      <div className="week-nav">
        <button
          className="icon-button"
          aria-label={t('สัปดาห์ก่อนหน้า', 'Previous week')}
          disabled={week <= oldest}
          onClick={() => setWeek(shiftWeek(week, -1))}
        >
          <ChevronLeft size={18} />
        </button>
        <strong>
          {review.isCurrentWeek ? t('สัปดาห์นี้', 'This week') : t('สัปดาห์', 'Week')} · {range}
        </strong>
        <button
          className="icon-button"
          aria-label={t('สัปดาห์ถัดไป', 'Next week')}
          disabled={week >= current}
          onClick={() => setWeek(shiftWeek(week, 1))}
        >
          <ChevronRight size={18} />
        </button>
      </div>

      {!review.hasActivity && !review.isCurrentWeek ? (
        <Empty
          icon={CalendarCheck}
          title={t('สัปดาห์นี้ยังไม่มีการฝึก', 'No practice this week')}
          text={t('ไม่เป็นไร เริ่มใหม่ได้เสมอ', 'That’s fine. You can always begin again.')}
        />
      ) : (
        <>
          <div className="stat-grid week-stats">
            <WeekStat
              label={t('บทฝึกที่สำเร็จ', 'Completed')}
              value={review.completed}
              detail={
                diff === 0
                  ? t('เท่ากับสัปดาห์ก่อน', 'Same as last week')
                  : diff > 0
                    ? t(`มากกว่าสัปดาห์ก่อน ${diff}`, `${diff} more than last week`)
                    : t(`น้อยกว่าสัปดาห์ก่อน ${-diff}`, `${-diff} fewer than last week`)
              }
            />
            <WeekStat
              label={t('วันที่ได้ฝึก', 'Practice days')}
              value={review.practiceDays}
              detail={`${review.minutes} ${t('นาทีที่วางแผนไว้', 'planned minutes')}`}
            />
            <WeekStat
              label={t('ปรับปรุงคำตอบ', 'Answers revised')}
              value={review.revisions}
              detail={t(
                `ขอคำใบ้ ${review.hints} ครั้ง · การกลับมาแก้คำตอบคือการฝึกที่ดี`,
                `${review.hints} hints · revising is good practice`,
              )}
            />
            <WeekStat
              label={t('บันทึกปัญญา', 'Journal entries')}
              value={review.journals}
              detail={
                review.domains.length
                  ? `${t('บริบท', 'Contexts')}: ${review.domains.join(', ')}`
                  : t('ยังไม่มีบริบทที่ฝึก', 'No contexts yet')
              }
            />
          </div>

          <div className="review-grid">
            <section className="panel">
              <h3>{t('พัฒนาการจากหลักฐาน', 'Evidence of growth')}</h3>
              {!review.skillChanges.length ? (
                <p className="muted">
                  {t(
                    'สัปดาห์นี้ยังไม่มีคะแนนจาก AI จริง จึงไม่แสดงการเปลี่ยนแปลงของทักษะ',
                    'No real AI scores this week, so no skill changes are shown.',
                  )}
                </p>
              ) : (
                <ul className="change-list">
                  {review.skillChanges.map((c) => (
                    <li key={c.skill}>
                      <span>{skillLabel(c.skill, lang)}</span>
                      <span className="muted">
                        {c.week.toFixed(1)}/5
                        {c.delta === null ? (
                          ` · ${t('ครั้งแรก', 'first evidence')}`
                        ) : (
                          <>
                            {' '}
                            {c.delta > 0 ? (
                              <ArrowUp size={12} />
                            ) : c.delta < 0 ? (
                              <ArrowDown size={12} />
                            ) : (
                              <Minus size={12} />
                            )}
                            {c.delta > 0 ? '+' : ''}
                            {c.delta.toFixed(1)}
                          </>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <small className="muted">
                {t(
                  'เทียบกับค่าเฉลี่ยก่อนสัปดาห์นี้ เป็นข้อเสนอแนะในการฝึก ไม่ใช่การวัด IQ',
                  'Compared with your average before this week. Practice feedback, not IQ.',
                )}
              </small>
            </section>

            <section className="panel">
              <h3>{t('สิ่งที่คุณนำกลับไป', 'Your take-aways')}</h3>
              {!review.takeaways.length ? (
                <p className="muted">
                  {t(
                    'ข้อสรุปจากบทฝึกและบทเรียนในบันทึกจะแสดงที่นี่ให้คุณได้ทบทวน',
                    'Reflections from practices and journal lessons will appear here to revisit.',
                  )}
                </p>
              ) : (
                <ul className="takeaway-list">
                  {review.takeaways.map((k, i) => (
                    <li key={i}>
                      <small className="muted">
                        {k.moduleId ? moduleName(k.moduleId) : t('บันทึกปัญญา', 'Journal')} ·{' '}
                        {fmt(k.at, { weekday: 'short', day: 'numeric', month: 'short' })}
                      </small>
                      <p>“{k.text}”</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {review.isCurrentWeek && (
            <section className="panel review-ahead">
              <h3>{t('มองไปข้างหน้า', 'Looking ahead')}</h3>
              {review.focus && (
                <div className="focus-row">
                  <div>
                    <p className="eyebrow">{t('จุดโฟกัสที่แนะนำ', 'Suggested focus')}</p>
                    <strong>{moduleName(review.focus.moduleId)}</strong>
                    <p className="muted">
                      {lang === 'th' ? review.focus.reason.th : review.focus.reason.en}
                    </p>
                  </div>
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={() =>
                      start({
                        moduleId: review.focus!.moduleId,
                        duration: review.focus!.duration,
                        domain: review.focus!.domain,
                        difficulty: review.focus!.difficulty,
                        customProblem: '',
                      })
                    }
                  >
                    {t('เริ่มบทฝึกนี้', 'Start this practice')}
                  </button>
                </div>
              )}
              {review.dueNextWeek.length > 0 && (
                <p className="muted">
                  {t('ถึงรอบทบทวนภายในสัปดาห์หน้า: ', 'Due for review by next week: ')}
                  {review.dueNextWeek
                    .map(
                      (d) =>
                        `${moduleName(d.moduleId)} (${fmt(d.dueAt, { day: 'numeric', month: 'short' })})`,
                    )
                    .join(', ')}
                </p>
              )}
            </section>
          )}
        </>
      )}

      <form
        className="panel weekly-note"
        onSubmit={async (e) => {
          e.preventDefault();
          await saveNote({ weekStart: week, note });
        }}
      >
        <h3>{t('บันทึกสะท้อนคิดประจำสัปดาห์', 'Weekly reflection')}</h3>
        <ul className="prompt-list">
          {prompts.map(([th, en]) => (
            <li key={en}>{t(th, en)}</li>
          ))}
        </ul>
        <textarea
          aria-label={t('บันทึกสะท้อนคิดประจำสัปดาห์', 'Weekly reflection')}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={5}
          maxLength={5000}
          placeholder={t(
            'เขียนด้วยคำของคุณเอง ไม่ต้องสมบูรณ์แบบ',
            'In your own words. It need not be perfect.',
          )}
        />
        <div className="button-row">
          <button className="primary" disabled={busy || !note.trim() || note === review.note?.note}>
            {review.note ? t('บันทึกการแก้ไข', 'Save changes') : t('บันทึก', 'Save reflection')}
          </button>
          {review.note && (
            <small className="muted">
              {t('บันทึกล่าสุด', 'Last saved')}{' '}
              {fmt(review.note.updatedAt, {
                day: 'numeric',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </small>
          )}
        </div>
      </form>
    </>
  );
}

function WeekStat({ label, value, detail }: { label: string; value: number; detail: string }) {
  return (
    <section className="stat">
      <div className="stat-top">
        <span>{label}</span>
      </div>
      <div className="stat-value">{value}</div>
      <p>{detail}</p>
    </section>
  );
}
