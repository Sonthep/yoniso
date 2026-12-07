import { useState, type FormEvent } from 'react';
import { NotebookPen, Trash2 } from 'lucide-react';
import type { Journal } from '@/lib/schemas';
import { Empty, Heading, type Lang, type T } from './shared';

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

export function JournalPanel({
  journals,
  busy,
  save,
  remove,
  lang,
  t,
}: {
  journals: Journal[];
  busy: boolean;
  save: (input: Record<string, unknown>) => Promise<boolean>;
  remove: (id: string) => void;
  lang: Lang;
  t: T;
}) {
  const [writing, setWriting] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (await save(Object.fromEntries(new FormData(form)))) {
      form.reset();
      setWriting(false);
    }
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
                {new Date(j.createdAt).toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-GB', {
                  timeZone: 'Asia/Bangkok',
                })}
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
