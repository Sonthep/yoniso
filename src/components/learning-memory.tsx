import { useState, type FormEvent } from 'react';
import { Brain, Check, Eye, EyeOff, Pencil, Pin, PinOff, Trash2, X } from 'lucide-react';
import { modules } from '@/lib/content';
import { derivedMemories, memoryContext, prefsOf, type DerivedKind } from '@/lib/memory';
import { memoryCategories, type Memory, type UserData } from '@/lib/schemas';
import { Empty, Heading, type Lang, type T } from './shared';

type Call = (action: string, input: Record<string, unknown>) => Promise<boolean>;

const categoryLabel: Record<Memory['category'], [string, string]> = {
  goal: ['เป้าหมายการเรียนรู้', 'Learning goal'],
  style: ['สไตล์การเรียนที่ชอบ', 'Preferred learning style'],
  preference: ['ความชอบในการฝึก', 'Training preference'],
  concept: ['สิ่งที่เข้าใจแล้ว', 'Concept understood'],
  mistake: ['ความผิดพลาดที่เกิดซ้ำ', 'Recurring mistake'],
  insight: ['ข้อคิดสำคัญ', 'Important insight'],
  question: ['คำถามที่ยังค้างอยู่', 'Unresolved question'],
};
const derivedLabel: Record<DerivedKind, [string, string]> = {
  demonstrated: ['ทักษะที่แสดงให้เห็น', 'Demonstrated skill'],
  weak: ['ทักษะที่ยังพัฒนาได้', 'Developing skill'],
  pattern: ['รูปแบบความคิดที่พบซ้ำ', 'Recurring thinking pattern'],
  exercise: ['บทฝึกก่อนหน้า', 'Previous exercise'],
  project: ['โครงการฝึกฝน', 'Mastery project'],
};

export function LearningMemory({
  data,
  busy,
  lang,
  t,
  call,
}: {
  data: UserData;
  busy: boolean;
  lang: Lang;
  t: T;
  call: Call;
}) {
  const prefs = prefsOf(data);
  const memories = data.memories ?? [];
  const pending = memories.filter((m) => m.status === 'pending');
  const active = memories.filter((m) => m.status === 'active');
  const derived = derivedMemories(data);
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [previewModule, setPreviewModule] = useState<string>(modules[0].id);
  const preview = memoryContext(data, previewModule);
  const L = (pair: [string, string]) => t(pair[0], pair[1]);

  return (
    <>
      <Heading
        eyebrow="WHAT YOUR TRAINER REMEMBERS"
        title={t('ความจำการเรียนรู้', 'Learning memory')}
        subtitle={t(
          'สิ่งที่ช่วยให้ AI ต่อยอดจากเส้นทางของคุณ คุณเห็น แก้ไข ซ่อน และลบได้ทั้งหมด',
          'What helps the AI build on your journey. You can see, edit, hide and delete all of it.',
        )}
      />

      <section className="panel memory-switch">
        <label className="switch-row">
          <input
            type="checkbox"
            checked={prefs.useWithAI}
            disabled={busy}
            onChange={(e) => call('memoryPrefs', { useWithAI: e.target.checked })}
          />
          <span>
            <strong>{t('ใช้ความจำกับ AI โค้ช', 'Use memory with the AI coach')}</strong>
            <small className="muted">
              {prefs.useWithAI
                ? t(
                    'เมื่อเชื่อมต่อ AI จริง ระบบจะส่งเฉพาะความจำที่เกี่ยวข้อง (ไม่เกิน 8 รายการ) สรุปบทฝึกล่าสุด และภาพรวมทักษะ ไม่ส่งบันทึกปัญญา',
                    'With a real AI, only relevant memories (up to 8), recent session summaries and a skill overview are sent. Journals are never sent.',
                  )
                : t(
                    'ปิดอยู่: AI จะไม่ได้รับข้อมูลใดเกี่ยวกับเส้นทางของคุณ และจะไม่เสนอความจำใหม่',
                    'Off: the AI receives nothing about your journey and proposes no new memories.',
                  )}
            </small>
          </span>
        </label>
      </section>

      {pending.length > 0 && (
        <section className="panel memory-pending">
          <h3>{t('ข้อเสนอจาก AI รอการยืนยัน', 'AI proposals awaiting your review')}</h3>
          <p className="muted">
            {t(
              'AI เสนอได้เฉพาะเรื่องการเรียนรู้ และต้องอ้างคำพูดจากคำตอบของคุณ จะใช้ได้ก็ต่อเมื่อคุณยืนยัน',
              'The AI may only propose learning notes quoting your answer. Nothing is used until you accept it.',
            )}
          </p>
          <ul className="memory-list">
            {pending.map((m) => (
              <li key={m.id}>
                {editing === m.id ? (
                  <MemoryEditor
                    memory={m}
                    textOnly
                    busy={busy}
                    t={t}
                    onCancel={() => setEditing(null)}
                    onSave={async (input) => {
                      if (
                        await call('memoryReview', {
                          id: m.id,
                          decision: 'accept',
                          text: input.text,
                        })
                      )
                        setEditing(null);
                    }}
                  />
                ) : (
                  <>
                    <div>
                      <span className="memory-tag">{L(categoryLabel[m.category])}</span>
                      <p>{m.text}</p>
                      {m.evidence && (
                        <small className="muted">
                          {t('จากคำตอบของคุณ', 'From your answer')}: “{m.evidence}”
                        </small>
                      )}
                    </div>
                    <div className="memory-actions">
                      <button
                        className="icon-button"
                        aria-label={t('ยอมรับ', 'Accept')}
                        disabled={busy}
                        onClick={() => call('memoryReview', { id: m.id, decision: 'accept' })}
                      >
                        <Check size={16} />
                      </button>
                      <button
                        className="icon-button"
                        aria-label={t('แก้แล้วยอมรับ', 'Edit and accept')}
                        onClick={() => setEditing(m.id)}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        className="icon-button"
                        aria-label={t('ปฏิเสธ', 'Reject')}
                        disabled={busy}
                        onClick={() => call('memoryReview', { id: m.id, decision: 'reject' })}
                      >
                        <X size={16} />
                      </button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="panel">
        <div className="section-title">
          <h3>{t('ความจำที่คุณบันทึก', 'Your memories')}</h3>
          {!adding && (
            <button className="secondary" onClick={() => setAdding(true)}>
              {t('เพิ่มความจำ', 'Add memory')}
            </button>
          )}
        </div>
        {adding && (
          <MemoryEditor
            busy={busy}
            t={t}
            onCancel={() => setAdding(false)}
            onSave={async (input) => {
              if (await call('memorySave', input)) setAdding(false);
            }}
          />
        )}
        {!active.length && !adding ? (
          <Empty
            icon={Brain}
            title={t('บอกโค้ชว่าคุณกำลังมุ่งไปทางไหน', 'Tell your coach where you are heading')}
            text={t(
              'เช่น เป้าหมายการเรียนรู้ วิธีที่คุณเรียนได้ดี หรือคำถามที่ยังค้างใจ',
              'For example a learning goal, how you learn best, or a question still on your mind.',
            )}
          />
        ) : (
          memoryCategories
            .filter((c) => active.some((m) => m.category === c))
            .map((c) => (
              <div key={c} className="memory-group">
                <h4>{L(categoryLabel[c])}</h4>
                <ul className="memory-list">
                  {active
                    .filter((m) => m.category === c)
                    .sort((a, b) => Number(b.pinned) - Number(a.pinned))
                    .map((m) => (
                      <li key={m.id}>
                        {editing === m.id ? (
                          <MemoryEditor
                            memory={m}
                            busy={busy}
                            t={t}
                            onCancel={() => setEditing(null)}
                            onSave={async (input) => {
                              if (await call('memorySave', { ...input, id: m.id }))
                                setEditing(null);
                            }}
                          />
                        ) : (
                          <>
                            <div>
                              <p>
                                {m.pinned && <Pin size={13} className="gold" />} {m.text}
                              </p>
                              <small className="muted">
                                {m.source === 'ai'
                                  ? t('เสนอโดย AI · คุณยืนยันแล้ว', 'Proposed by AI · accepted by you')
                                  : t('บันทึกโดยคุณ', 'Written by you')}
                                {m.moduleIds.length > 0 &&
                                  ` · ${m.moduleIds
                                    .map((id) => {
                                      const mod = modules.find((x) => x.id === id)!;
                                      return lang === 'th' ? mod.name : mod.en;
                                    })
                                    .join(', ')}`}
                              </small>
                            </div>
                            <div className="memory-actions">
                              <button
                                className="icon-button"
                                aria-label={m.pinned ? t('เลิกปักหมุด', 'Unpin') : t('ปักหมุด', 'Pin')}
                                disabled={busy}
                                onClick={() =>
                                  call('memorySave', {
                                    id: m.id,
                                    category: m.category,
                                    text: m.text,
                                    moduleIds: m.moduleIds,
                                    pinned: !m.pinned,
                                  })
                                }
                              >
                                {m.pinned ? <PinOff size={15} /> : <Pin size={15} />}
                              </button>
                              <button
                                className="icon-button"
                                aria-label={t('แก้ไข', 'Edit')}
                                onClick={() => setEditing(m.id)}
                              >
                                <Pencil size={15} />
                              </button>
                              <button
                                className="icon-button"
                                aria-label={t('ลบ', 'Delete')}
                                disabled={busy}
                                onClick={() => {
                                  if (confirm(t('ลบความจำนี้?', 'Delete this memory?')))
                                    call('memoryDelete', { id: m.id });
                                }}
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </>
                        )}
                      </li>
                    ))}
                </ul>
              </div>
            ))
        )}
      </section>

      <section className="panel">
        <h3>{t('ที่ระบบสรุปจากบันทึกของคุณ', 'Summarised from your records')}</h3>
        <p className="muted">
          {t(
            'คำนวณจากบทฝึก ผลประเมินจริง และโครงการ แก้ไขที่ต้นทางได้ หรือซ่อนไม่ให้ส่งให้ AI',
            'Computed from your practices, real assessments and projects. Edit them at the source, or hide them from the AI.',
          )}
        </p>
        {!derived.length ? (
          <p className="muted">{t('ยังไม่มีข้อมูลให้สรุป', 'Nothing to summarise yet')}</p>
        ) : (
          <ul className="memory-list">
            {derived.map((d) => {
              const hidden = prefs.hidden.includes(d.key);
              return (
                <li key={d.key} className={hidden ? 'is-hidden' : ''}>
                  <div>
                    <span className="memory-tag">{L(derivedLabel[d.kind])}</span>
                    <p>{lang === 'th' ? d.th : d.en}</p>
                  </div>
                  <div className="memory-actions">
                    <button
                      className="icon-button"
                      aria-label={
                        hidden ? t('แสดงให้ AI', 'Show to AI') : t('ซ่อนจาก AI', 'Hide from AI')
                      }
                      disabled={busy}
                      onClick={() =>
                        call('memoryPrefs', hidden ? { unhide: d.key } : { hide: d.key })
                      }
                    >
                      {hidden ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="panel memory-preview">
        <div className="section-title">
          <h3>{t('ตัวอย่างสิ่งที่จะส่งให้ AI', 'Preview of what the AI receives')}</h3>
          <select
            value={previewModule}
            onChange={(e) => setPreviewModule(e.target.value)}
            aria-label={t('เลือกเส้นทาง', 'Choose a path')}
          >
            {modules.map((m) => (
              <option key={m.id} value={m.id}>
                {lang === 'th' ? m.name : m.en}
              </option>
            ))}
          </select>
        </div>
        {preview ? (
          <pre>{JSON.stringify(preview, null, 2)}</pre>
        ) : (
          <p className="muted">
            {t('ปิดการใช้ความจำอยู่ จึงไม่ส่งข้อมูลใด', 'Memory is off, so nothing is sent.')}
          </p>
        )}
        <small className="muted">
          {t(
            'ส่งพร้อมคำตอบปัจจุบันและบทสนทนาล่าสุดของบทฝึก เฉพาะเมื่อเชื่อมต่อ AI จริง',
            'Sent with the current answer and recent dialogue, only when a real AI is connected.',
          )}
        </small>
      </section>
    </>
  );
}

function MemoryEditor({
  memory,
  textOnly = false,
  busy,
  t,
  onSave,
  onCancel,
}: {
  memory?: Memory;
  /** Only the text can change (used when accepting an AI proposal). */
  textOnly?: boolean;
  busy: boolean;
  t: T;
  onSave: (input: Record<string, unknown>) => Promise<void>;
  onCancel: () => void;
}) {
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    onSave({
      category: f.get('category'),
      text: f.get('text'),
      moduleIds: f.getAll('moduleIds'),
      pinned: f.get('pinned') === 'on',
    });
  }
  return (
    <form className="memory-editor" onSubmit={submit}>
      {!textOnly && (
        <div className="form-row">
          <label>
            {t('ประเภท', 'Category')}
            <select name="category" defaultValue={memory?.category ?? 'goal'}>
              {memoryCategories.map((c) => (
                <option key={c} value={c}>
                  {t(...categoryLabel[c])}
                </option>
              ))}
            </select>
          </label>
          <label className="inline-check">
            <input type="checkbox" name="pinned" defaultChecked={memory?.pinned} />
            {t('ปักหมุด (ส่งให้ AI เสมอ)', 'Pin (always sent to the AI)')}
          </label>
        </div>
      )}
      <label>
        {t('ข้อความ', 'Text')}
        <textarea name="text" required maxLength={300} rows={2} defaultValue={memory?.text} />
      </label>
      {!textOnly && (
        <fieldset className="module-checks">
          <legend className="muted">
            {t('เกี่ยวกับเส้นทาง (ไม่เลือก = ทุกเส้นทาง)', 'Relevant paths (none = all)')}
          </legend>
          {modules.map((m) => (
            <label key={m.id} className="inline-check">
              <input
                type="checkbox"
                name="moduleIds"
                value={m.id}
                defaultChecked={memory?.moduleIds.includes(m.id)}
              />
              {m.name}
            </label>
          ))}
        </fieldset>
      )}
      <div className="button-row">
        <button className="primary" disabled={busy}>
          {textOnly ? t('แก้แล้วยอมรับ', 'Accept with edits') : t('บันทึก', 'Save')}
        </button>
        <button type="button" className="secondary" onClick={onCancel}>
          {t('ยกเลิก', 'Cancel')}
        </button>
      </div>
    </form>
  );
}
