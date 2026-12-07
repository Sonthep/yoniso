import { Award, Check, Circle } from 'lucide-react';
import { moduleSkills, recommendations, skillLabel } from '@/lib/adaptive';
import { getModule, modules } from '@/lib/content';
import type { Session } from '@/lib/schemas';
import { MAX_LEVEL, rubric, skillTree, type Milestone } from '@/lib/skill-tree';
import { Heading, icons, type Lang, type StartConfig, type T } from './shared';

const sharedSkills = new Set(
  Object.values(moduleSkills)
    .flat()
    .filter((s, i, all) => all.indexOf(s) !== i),
);

function milestoneText(m: Milestone, t: T) {
  const parts: string[] = [];
  if (m.sessionsNeeded > 0)
    parts.push(
      t(
        `ได้ ${m.score} ขึ้นไปอีก ${m.sessionsNeeded} บทฝึก`,
        `score ${m.score}+ in ${m.sessionsNeeded} more session${m.sessionsNeeded > 1 ? 's' : ''}`,
      ),
    );
  if (m.requiresHarder) parts.push(t('ที่ระดับประยุกต์หรือเชิงลึก', 'at intermediate or advanced'));
  if (m.domainsNeeded > 0)
    parts.push(
      t(
        `ในบริบทใหม่อีก ${m.domainsNeeded} บริบท`,
        `in ${m.domainsNeeded} more context${m.domainsNeeded > 1 ? 's' : ''}`,
      ),
    );
  return parts.join(' · ');
}

export function SkillTreePanel({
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
  const { paths, rank, hasEvidence } = skillTree(sessions);
  const plan = recommendations(sessions, new Date(), modules.length);

  return (
    <>
      <Heading
        eyebrow="FIVE PATHS. TEN SKILLS. ONE GROWING MIND."
        title={t('แผนผังทักษะ', 'Skill tree')}
        subtitle={t(
          'แต่ละระดับต้องแสดงให้เห็นซ้ำหลายครั้ง ไม่ใช่จากคำตอบที่ดีเพียงครั้งเดียว',
          'Each level must be shown repeatedly, never from a single good answer.',
        )}
      />

      <section className="panel rank-card">
        <span className="rank-badge" aria-hidden="true">
          {rank.current.numeral}
        </span>
        <div>
          <p className="eyebrow">{t('ระดับผู้ฝึกปัจจุบัน', 'Current practice rank')}</p>
          <h2>
            {t(rank.current.th, rank.current.en)}
            <small>
              {' '}
              · Rank {rank.current.numeral} {lang === 'th' ? rank.current.en : rank.current.th}
            </small>
          </h2>
          {rank.next ? (
            <>
              <p className="muted">
                {t('เพื่อไปสู่', 'Towards')} Rank {rank.next.numeral} — {t(rank.next.th, rank.next.en)}
              </p>
              <ul className="rank-reqs">
                {rank.nextRequirements.map((r) => (
                  <li key={r.en} className={r.met ? 'met' : ''}>
                    {r.met ? <Check size={14} /> : <Circle size={10} />}
                    {t(r.th, r.en)}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="muted">{t('ถึงระดับสูงสุดของระบบแล้ว', 'Highest rank reached')}</p>
          )}
          <small className="muted">
            {t(
              'ระดับนี้เป็นเพียงระบบเกมเพื่อสะท้อนการฝึก ไม่ใช่ระดับบุคคลตามพระพุทธศาสนา หรือการรับรองความเป็นนักปราชญ์จริง',
              'A game layer reflecting practice only — not a Buddhist attainment or a certification of wisdom.',
            )}
          </small>
        </div>
        <Award className="rank-icon" size={36} strokeWidth={1.2} />
      </section>

      {!hasEvidence && (
        <div className="info-note">
          {t(
            'ทุกทักษะเริ่มที่ระดับ 0 ระดับจะขยับเมื่อมีผลประเมินจาก AI จริงซ้ำหลายบทฝึก โหมด AI จำลองไม่ให้คะแนนจึงไม่เลื่อนระดับ',
            'Every skill starts at level 0 and grows only with repeated real AI assessments. Simulated AI gives no scores, so levels do not move.',
          )}
        </div>
      )}

      <div className="tree">
        {paths.map((p) => {
          const m = getModule(p.moduleId);
          const Icon = icons[m.icon];
          const rec = plan.find((r) => r.moduleId === p.moduleId);
          return (
            <section className="panel tree-path" key={p.moduleId}>
              <header>
                <span className="icon-tile">
                  <Icon size={20} />
                </span>
                <div>
                  <p className="eyebrow">{m.en}</p>
                  <h3>{m.name}</h3>
                </div>
                <span className="path-mastery">
                  {p.mastery.toFixed(1)}
                  <small>/ {MAX_LEVEL}</small>
                </span>
              </header>
              <ul className="tree-skills">
                {p.skills.map((s) => (
                  <li key={s.skill}>
                    <div className="tree-skill-top">
                      <strong>
                        {skillLabel(s.skill, lang)}
                        {sharedSkills.has(s.skill) && (
                          <span className="subtle-tag">{t('ใช้ร่วมหลายเส้นทาง', 'shared')}</span>
                        )}
                      </strong>
                      <span
                        className="pips"
                        role="img"
                        aria-label={t(
                          `ระดับ ${s.level} จาก ${MAX_LEVEL}`,
                          `Level ${s.level} of ${MAX_LEVEL}`,
                        )}
                      >
                        {Array.from({ length: MAX_LEVEL }, (_, i) => (
                          <span key={i} className={i < s.level ? 'on' : ''} />
                        ))}
                      </span>
                    </div>
                    <p className="muted">
                      {t('ระดับ', 'Level')} {s.level}: {t(rubric[s.level].th, rubric[s.level].en)}
                      {s.observations > 0 && ` · ${s.observations} ${t('หลักฐาน', 'observations')}`}
                    </p>
                    {s.next && (
                      <small className="muted">
                        {t('ถัดไป', 'Next')}: {t(rubric[s.next.level].th, rubric[s.next.level].en)} —{' '}
                        {milestoneText(s.next, t)}
                      </small>
                    )}
                  </li>
                ))}
              </ul>
              {rec && (
                <button
                  className="text-button gold"
                  disabled={busy}
                  onClick={() =>
                    start({
                      moduleId: rec.moduleId,
                      duration: rec.duration,
                      domain: rec.domain,
                      difficulty: rec.difficulty,
                      customProblem: '',
                    })
                  }
                >
                  {t('ฝึกเส้นทางนี้', 'Practise this path')} · {rec.domain}
                </button>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
