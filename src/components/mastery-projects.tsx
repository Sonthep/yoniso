import { useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft, Mountain, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import { domains } from '@/lib/content';
import { bangkokDate, projectInsights, projectProblem, type Pillar } from '@/lib/mastery';
import type { Project } from '@/lib/schemas';
import { Empty, Heading, type Lang, type StartConfig, type T } from './shared';

type Call = (action: string, input: Record<string, unknown>) => Promise<boolean>;

const pillars: Record<Pillar, { th: string; en: string; prompt: [string, string] }> = {
  chanda: {
    th: 'ฉันทะ',
    en: 'Chanda · Aspiration',
    prompt: ['ทำไมเรื่องนี้จึงสำคัญกับคุณ?', 'Why does this matter to you?'],
  },
  viriya: {
    th: 'วิริยะ',
    en: 'Viriya · Steady effort',
    prompt: ['จังหวะการฝึกที่ทำได้จริงอย่างสม่ำเสมอ', 'A cadence you can actually sustain'],
  },
  citta: {
    th: 'จิตตะ',
    en: 'Citta · Attention',
    prompt: ['ทักษะย่อยที่จะใส่ใจ (บรรทัดละหนึ่งอย่าง)', 'Sub-skills to focus on (one per line)'],
  },
  vimamsa: {
    th: 'วิมังสา',
    en: 'Vimamsa · Investigation',
    prompt: ['คุณจะรู้ได้อย่างไรว่าพัฒนาขึ้น?', 'How will you know you are improving?'],
  },
};
const statusLabel: Record<Project['status'], [string, string]> = {
  active: ['กำลังฝึก', 'Active'],
  paused: ['พักไว้', 'Paused'],
  done: ['สำเร็จแล้ว', 'Completed'],
};

export function MasteryProjects({
  projects,
  busy,
  lang,
  t,
  call,
  start,
}: {
  projects: Project[];
  busy: boolean;
  lang: Lang;
  t: T;
  call: Call;
  start: (config: StartConfig) => Promise<void>;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState<'new' | string | null>(null);
  const project = projects.find((p) => p.id === selected);

  if (editing)
    return (
      <ProjectForm
        project={projects.find((p) => p.id === editing)}
        busy={busy}
        t={t}
        onCancel={() => setEditing(null)}
        onSave={async (input) => {
          if (await call('projectSave', input)) {
            setEditing(null);
            if (input.id) setSelected(input.id as string);
          }
        }}
      />
    );
  if (project)
    return (
      <ProjectDetail
        project={project}
        busy={busy}
        lang={lang}
        t={t}
        call={call}
        start={start}
        onBack={() => setSelected(null)}
        onEdit={() => setEditing(project.id)}
      />
    );

  return (
    <>
      <Heading
        eyebrow="ITTHIPADA 4 · THE FOUR BASES OF SUCCESS"
        title={t('โครงการฝึกฝน', 'Mastery projects')}
        subtitle={t(
          'วางแผนฝึกทักษะที่คุณรักด้วยอิทธิบาท 4 บันทึกการฝึกจริง แล้วปรับแผนจากสิ่งที่สังเกตได้',
          'Plan a skill you care about with the four bases of success, log real practice, and adjust from what you observe.',
        )}
      />
      <button className="primary" onClick={() => setEditing('new')}>
        <Plus size={17} />
        {t('สร้างโครงการ', 'New project')}
      </button>
      {!projects.length ? (
        <Empty
          icon={Mountain}
          title={t('เริ่มจากสิ่งที่คุณอยากเก่งขึ้น', 'Start with something you want to grow in')}
          text={t(
            'เช่น ฝึกแต่งเพลง เรียนภาษาอังกฤษ หรือเขียนโปรแกรม',
            'For example songwriting, learning English, or programming.',
          )}
        />
      ) : (
        <div className="project-grid">
          {projects.map((p) => {
            const ins = projectInsights(p);
            const [sTh, sEn] = statusLabel[p.status];
            return (
              <button className="panel project-card" key={p.id} onClick={() => setSelected(p.id)}>
                <span className={`status ${p.status === 'active' ? '' : 'completed'}`}>
                  {t(sTh, sEn)}
                </span>
                <h3>{p.title}</h3>
                <p className="muted">{p.domain}</p>
                <div className="project-week">
                  <span>
                    {t('สัปดาห์นี้', 'This week')} {ins.thisWeek.sessions}/{ins.thisWeek.targetSessions}{' '}
                    {t('ครั้ง', 'sessions')}
                  </span>
                  <meter
                    min={0}
                    max={ins.thisWeek.targetSessions}
                    value={Math.min(ins.thisWeek.sessions, ins.thisWeek.targetSessions)}
                  />
                </div>
                <small className="muted">
                  {ins.totalSessions} {t('ครั้ง', 'sessions')} · {ins.totalMinutes}{' '}
                  {t('นาทีรวม', 'minutes total')}
                  {ins.nudges.length > 0 &&
                    ` · ${ins.nudges.length} ${t('ข้อสังเกต', ins.nudges.length > 1 ? 'suggestions' : 'suggestion')}`}
                </small>
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}

function ProjectForm({
  project,
  busy,
  t,
  onSave,
  onCancel,
}: {
  project?: Project;
  busy: boolean;
  t: T;
  onSave: (input: Record<string, unknown>) => Promise<void>;
  onCancel: () => void;
}) {
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const text = (k: string) => String(f.get(k) ?? '');
    onSave({
      ...(project ? { id: project.id } : {}),
      title: text('title'),
      domain: text('domain'),
      chanda: text('chanda'),
      sessionsPerWeek: Number(text('sessionsPerWeek')),
      minutesPerSession: Number(text('minutesPerSession')),
      focusAreas: text('focusAreas')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      vimamsa: text('vimamsa'),
    });
  }
  return (
    <>
      <Heading
        eyebrow="DESIGN YOUR PRACTICE"
        title={
          project
            ? t('ปรับแผนการฝึก', 'Revise your plan')
            : t('สร้างโครงการฝึกฝน', 'New mastery project')
        }
        subtitle={t(
          'เขียนด้วยคำของคุณเอง แผนที่ดีคือแผนที่ทำได้จริงและตรวจสอบได้',
          'In your own words. A good plan is one you can keep and check.',
        )}
      />
      <form className="panel project-form" onSubmit={submit}>
        <div className="form-row">
          <label>
            {t('ชื่อโครงการ', 'Project')}
            <input
              name="title"
              required
              maxLength={120}
              defaultValue={project?.title}
              placeholder={t('เช่น ฝึกแต่งเพลง', 'e.g. Songwriting')}
            />
          </label>
          <label>
            {t('บริบท', 'Context')}
            <select name="domain" defaultValue={project?.domain ?? domains[0]}>
              {[...new Set([...(project ? [project.domain] : []), ...domains])].map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
        </div>
        <PillarField pillar="chanda" t={t}>
          <textarea
            name="chanda"
            required
            maxLength={2000}
            rows={3}
            defaultValue={project?.chanda}
          />
        </PillarField>
        <PillarField pillar="viriya" t={t}>
          <div className="form-row">
            <label>
              {t('ครั้งต่อสัปดาห์', 'Sessions per week')}
              <input
                name="sessionsPerWeek"
                type="number"
                min={1}
                max={14}
                required
                defaultValue={project?.sessionsPerWeek ?? 3}
              />
            </label>
            <label>
              {t('นาทีต่อครั้ง', 'Minutes per session')}
              <input
                name="minutesPerSession"
                type="number"
                min={5}
                max={240}
                required
                defaultValue={project?.minutesPerSession ?? 30}
              />
            </label>
          </div>
        </PillarField>
        <PillarField pillar="citta" t={t}>
          <textarea
            name="focusAreas"
            required
            rows={4}
            defaultValue={project?.focusAreas.join('\n')}
            placeholder={t('เช่น\nทำนอง\nคอร์ด\nเนื้อเพลง', 'e.g.\nMelody\nChords\nLyrics')}
          />
          <small className="muted">
            {t('1–8 อย่าง ไม่เกิน 80 ตัวอักษรต่ออย่าง', '1–8 items, up to 80 characters each')}
          </small>
        </PillarField>
        <PillarField pillar="vimamsa" t={t}>
          <textarea
            name="vimamsa"
            required
            maxLength={2000}
            rows={3}
            defaultValue={project?.vimamsa}
          />
        </PillarField>
        <div className="button-row">
          <button className="primary" disabled={busy}>
            {busy ? t('กำลังบันทึก…', 'Saving…') : t('บันทึกแผน', 'Save plan')}
          </button>
          <button type="button" className="secondary" onClick={onCancel}>
            {t('ยกเลิก', 'Cancel')}
          </button>
        </div>
      </form>
    </>
  );
}

function PillarField({ pillar, t, children }: { pillar: Pillar; t: T; children: ReactNode }) {
  const p = pillars[pillar];
  return (
    <fieldset className={`pillar-field pillar-${pillar}`}>
      <legend>
        <strong>{p.th}</strong> <span className="muted">{p.en}</span>
      </legend>
      <p className="muted">{t(...p.prompt)}</p>
      {children}
    </fieldset>
  );
}

function ProjectDetail({
  project: p,
  busy,
  lang,
  t,
  call,
  start,
  onBack,
  onEdit,
}: {
  project: Project;
  busy: boolean;
  lang: Lang;
  t: T;
  call: Call;
  start: (config: StartConfig) => Promise<void>;
  onBack: () => void;
  onEdit: () => void;
}) {
  const ins = projectInsights(p);
  const [showAll, setShowAll] = useState(false);
  const locale = lang === 'th' ? 'th-TH' : 'en-GB';
  const fmt = (iso: string, o: Intl.DateTimeFormatOptions) =>
    new Date(iso).toLocaleDateString(locale, { timeZone: 'Asia/Bangkok', ...o });
  const logs = showAll ? p.logs : p.logs.slice(0, 10);

  async function submitLog(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const text = (k: string) => String(f.get(k) ?? '');
    const ok = await call('projectLog', {
      projectId: p.id,
      date: text('date'),
      minutes: Number(text('minutes')),
      focusArea: text('focusArea'),
      did: text('did'),
      observation: text('observation'),
      adjustment: text('adjustment'),
    });
    if (ok) form.reset();
  }

  return (
    <>
      <button className="text-button back-link" onClick={onBack}>
        <ArrowLeft size={16} />
        {t('โครงการทั้งหมด', 'All projects')}
      </button>
      <Heading
        eyebrow={p.domain.toUpperCase()}
        title={p.title}
        subtitle={`${t(...statusLabel[p.status])} · ${t('เริ่ม', 'Started')} ${fmt(p.createdAt, { day: 'numeric', month: 'short', year: 'numeric' })} · ${ins.totalSessions} ${t('ครั้ง', 'sessions')} · ${ins.totalMinutes} ${t('นาที', 'min')}`}
      />
      <div className="button-row project-actions">
        <button className="secondary" onClick={onEdit}>
          <Pencil size={16} />
          {t('ปรับแผน', 'Revise plan')}
        </button>
        <button
          className="secondary"
          disabled={busy}
          onClick={() =>
            start({
              moduleId: 'mastery',
              duration: 15,
              domain: p.domain,
              difficulty: 'beginner',
              customProblem: projectProblem(p),
            })
          }
        >
          <Sparkles size={16} />
          {t('ฝึกวิเคราะห์แผนนี้ด้วยอิทธิบาท 4', 'Analyse this plan in a practice session')}
        </button>
        {(['active', 'paused', 'done'] as const)
          .filter((s) => s !== p.status)
          .map((s) => (
            <button
              key={s}
              className="text-button"
              disabled={busy}
              onClick={() => call('projectStatus', { projectId: p.id, status: s })}
            >
              {s === 'active'
                ? t('กลับมาฝึกต่อ', 'Resume')
                : s === 'paused'
                  ? t('พักไว้ก่อน', 'Pause')
                  : t('ทำเครื่องหมายว่าสำเร็จ', 'Mark completed')}
            </button>
          ))}
        <button
          className="icon-button"
          aria-label={t('ลบโครงการ', 'Delete project')}
          disabled={busy}
          onClick={async () => {
            if (
              confirm(t('ลบโครงการนี้และบันทึกการฝึกทั้งหมด?', 'Delete this project and all its logs?')) &&
              (await call('projectDelete', { projectId: p.id }))
            )
              onBack();
          }}
        >
          <Trash2 size={17} />
        </button>
      </div>
      <small className="muted">
        {t(
          'ปุ่มฝึกวิเคราะห์จะใช้ข้อความของแผนนี้เป็นโจทย์ และจะส่งให้ AI เมื่อเชื่อมต่อ AI จริง',
          'The analyse button uses this plan as the practice prompt, which is sent to the AI when a real AI is connected.',
        )}
      </small>

      {ins.nudges.length > 0 && (
        <ul className="nudges">
          {ins.nudges.map((n, i) => (
            <li key={i} className={`pillar-${n.pillar}`}>
              <strong>{pillars[n.pillar].th}</strong> {lang === 'th' ? n.th : n.en}
            </li>
          ))}
        </ul>
      )}

      <div className="pillar-grid">
        <section className="panel pillar-card pillar-chanda">
          <PillarTitle pillar="chanda" />
          <p>{p.chanda}</p>
        </section>
        <section className="panel pillar-card pillar-viriya">
          <PillarTitle pillar="viriya" />
          <p>
            {t(
              `เป้า ${p.sessionsPerWeek} ครั้ง/สัปดาห์ ครั้งละ ${p.minutesPerSession} นาที`,
              `${p.sessionsPerWeek} sessions/week, ${p.minutesPerSession} min each`,
            )}
          </p>
          <p className="muted">
            {t('สัปดาห์นี้', 'This week')}: {ins.thisWeek.sessions}/{ins.thisWeek.targetSessions}{' '}
            {t('ครั้ง', 'sessions')} · {ins.thisWeek.minutes}/{ins.thisWeek.targetMinutes}{' '}
            {t('นาที', 'min')}
          </p>
          {ins.weeks.length > 0 && (
            <div className="week-bars" aria-label={t('4 สัปดาห์ที่ผ่านมา', 'Last 4 weeks')}>
              {ins.weeks.map((w) => (
                <span
                  key={w.weekStart}
                  className={w.met ? 'met' : ''}
                  title={`${w.weekStart}: ${w.sessions}`}
                >
                  <i
                    style={{ height: `${Math.min(100, (w.sessions / p.sessionsPerWeek) * 100)}%` }}
                  />
                  <small>
                    {fmt(`${w.weekStart}T12:00:00+07:00`, { day: 'numeric', month: 'short' })}
                  </small>
                </span>
              ))}
            </div>
          )}
        </section>
        <section className="panel pillar-card pillar-citta">
          <PillarTitle pillar="citta" />
          <ul className="focus-list">
            {ins.focus.map((f) => (
              <li key={f.area} className={f.sessions ? '' : 'neglected'}>
                <span>{f.area}</span>
                <span className="muted">
                  {f.sessions} {t('ครั้ง', 'sessions')} · {f.minutes} {t('นาที', 'min')}
                </span>
              </li>
            ))}
          </ul>
          <small className="muted">{t('ใน 4 สัปดาห์ที่ผ่านมา', 'In the last 4 weeks')}</small>
        </section>
        <section className="panel pillar-card pillar-vimamsa">
          <PillarTitle pillar="vimamsa" />
          <p>{p.vimamsa}</p>
          <p className="muted">
            {ins.observationRate === null
              ? t('ยังไม่มีบันทึกการสังเกต', 'No observations yet')
              : t(
                  `บันทึกสิ่งที่สังเกต ${Math.round(ins.observationRate * 100)}% ของ 10 ครั้งล่าสุด · ปรับวิธี ${ins.adjustments} ครั้งใน 4 สัปดาห์`,
                  `Observations in ${Math.round(ins.observationRate * 100)}% of the last 10 logs · ${ins.adjustments} adjustments in 4 weeks`,
                )}
          </p>
        </section>
      </div>

      <form className="panel log-form" onSubmit={submitLog}>
        <h3>{t('บันทึกการฝึก', 'Log a practice')}</h3>
        <div className="form-row">
          <label>
            {t('วันที่', 'Date')}
            <input
              name="date"
              type="date"
              required
              defaultValue={bangkokDate(new Date())}
              max={bangkokDate(new Date())}
            />
          </label>
          <label>
            {t('นาที', 'Minutes')}
            <input
              name="minutes"
              type="number"
              min={1}
              max={600}
              required
              defaultValue={p.minutesPerSession}
            />
          </label>
          <label>
            {t('จุดที่ใส่ใจ', 'Focus area')}
            <select name="focusArea" defaultValue="">
              <option value="">{t('— ไม่ระบุ —', '— none —')}</option>
              {p.focusAreas.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
        </div>
        <label>
          {t('ฝึกอะไร', 'What you practised')}
          <textarea name="did" required maxLength={2000} rows={2} />
        </label>
        <label>
          {t('สิ่งที่สังเกตหรือวัดได้ (วิมังสา)', 'What you observed or measured (vimamsa)')}
          <textarea name="observation" maxLength={2000} rows={2} />
        </label>
        <label>
          {t('ครั้งหน้าจะปรับอะไร', 'What you will adjust next time')}
          <textarea name="adjustment" maxLength={2000} rows={2} />
        </label>
        <button className="primary" disabled={busy}>
          {busy ? t('กำลังบันทึก…', 'Saving…') : t('บันทึกการฝึก', 'Save log')}
        </button>
      </form>

      {p.logs.length > 0 && (
        <div className="log-list">
          {logs.map((l) => (
            <article className="panel log-entry" key={l.id}>
              <div className="section-title">
                <small className="muted">
                  {fmt(l.at, { weekday: 'short', day: 'numeric', month: 'short' })} · {l.minutes}{' '}
                  {t('นาที', 'min')}
                  {l.focusArea && ` · ${l.focusArea}`}
                </small>
                <button
                  className="icon-button"
                  aria-label={t('ลบบันทึก', 'Delete log')}
                  disabled={busy}
                  onClick={() => {
                    if (confirm(t('ลบบันทึกนี้?', 'Delete this log?')))
                      call('projectDeleteLog', { projectId: p.id, logId: l.id });
                  }}
                >
                  <Trash2 size={15} />
                </button>
              </div>
              <p>{l.did}</p>
              {l.observation && (
                <p className="muted">
                  <strong>{t('สังเกต', 'Observed')}:</strong> {l.observation}
                </p>
              )}
              {l.adjustment && (
                <p className="muted">
                  <strong>{t('จะปรับ', 'Adjust')}:</strong> {l.adjustment}
                </p>
              )}
            </article>
          ))}
          {p.logs.length > 10 && (
            <button className="text-button" onClick={() => setShowAll(!showAll)}>
              {showAll
                ? t('แสดงน้อยลง', 'Show less')
                : t(`ดูทั้งหมด ${p.logs.length} รายการ`, `Show all ${p.logs.length}`)}
            </button>
          )}
        </div>
      )}
    </>
  );
}

function PillarTitle({ pillar }: { pillar: Pillar }) {
  return (
    <h3>
      {pillars[pillar].th} <small className="muted">{pillars[pillar].en}</small>
    </h3>
  );
}
