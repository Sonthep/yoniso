import { Compass, History as HistoryIcon } from 'lucide-react';
import { getModule } from '@/lib/content';
import type { Session } from '@/lib/schemas';
import { Empty, Heading, type Lang, type T } from './shared';

export function History({
  sessions,
  lang,
  t,
  onBegin,
  onOpen,
}: {
  sessions: Session[];
  lang: Lang;
  t: T;
  onBegin: () => void;
  onOpen: (s: Session) => void;
}) {
  return (
    <>
      <Heading
        eyebrow="YOUR THINKING JOURNEY"
        title={t('เส้นทางการฝึกของคุณ', 'Your practice journey')}
        subtitle={t(
          'ย้อนดูเหตุผล คำถาม และความคิดที่ค่อย ๆ เปลี่ยนไป',
          'Revisit your reasoning, questions, and changing perspectives.',
        )}
      />
      {!sessions.length ? (
        <Empty
          icon={HistoryIcon}
          title={t('เส้นทางนี้เริ่มได้ในวันนี้', 'Your journey can begin today')}
          text={t(
            'บทฝึกและการสนทนาของคุณจะถูกบันทึกไว้ที่นี่',
            'Your practices and conversations will be saved here.',
          )}
          action={onBegin}
          actionLabel={t('เริ่มบทฝึกแรก', 'Begin your first practice')}
        />
      ) : (
        <div className="history-list">
          {sessions.map((s) => {
            const m = getModule(s.moduleId);
            const done = s.status === 'completed';
            return (
              <article className="panel history-entry" key={s.id}>
                <span className="icon-tile">
                  <Compass />
                </span>
                <div>
                  <p className="eyebrow">{m.en}</p>
                  <h3>{m.name}</h3>
                  <p className="muted">
                    {new Date(s.createdAt).toLocaleString(lang === 'th' ? 'th-TH' : 'en-GB', {
                      timeZone: 'Asia/Bangkok',
                    })}{' '}
                    · {s.duration} {t('นาที', 'min')} · {s.domain}
                  </p>
                  <span className={done ? 'status completed' : 'status'}>
                    {done ? t('ฝึกสำเร็จ', 'Completed') : t('กำลังฝึก', 'In progress')}
                  </span>
                  {s.assessment?.simulated && (
                    <span className="subtle-tag">
                      {t('AI จำลอง · ไม่ให้คะแนน', 'Simulated AI · unscored')}
                    </span>
                  )}
                  {s.reflection && <p className="reflection-quote">“{s.reflection}”</p>}
                </div>
                <button className="secondary" onClick={() => onOpen(s)}>
                  {done ? t('ทบทวน', 'Review') : t('ฝึกต่อ', 'Continue')}
                </button>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
