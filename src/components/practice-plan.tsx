import { ArrowDown, ArrowUp, Leaf, Lightbulb, Minus } from 'lucide-react';
import {
  recommendations,
  reviewSchedule,
  skillEstimates,
  skillLabel,
  type RecommendationKind,
} from '@/lib/adaptive';
import { getModule } from '@/lib/content';
import type { Session } from '@/lib/schemas';
import type { Lang, StartConfig, T } from './shared';

const kindLabel: Record<RecommendationKind, [string, string]> = {
  strengthen: ['เสริมจุดที่ยังไม่มั่นคง', 'Strengthen'],
  review: ['ถึงรอบทบทวน', 'Review'],
  transfer: ['ลองบริบทใหม่', 'New context'],
  advance: ['เพิ่มความท้าทาย', 'Level up'],
  explore: ['สำรวจเส้นทางใหม่', 'Explore'],
};
const difficultyLabel: Record<string, [string, string]> = {
  beginner: ['เริ่มต้น', 'Beginner'],
  intermediate: ['ประยุกต์', 'Intermediate'],
  advanced: ['เชิงลึก', 'Advanced'],
};

export function PracticePlan({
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
  const recs = recommendations(sessions);
  const dueCount = reviewSchedule(sessions).filter((s) => s.due).length;
  const anyEvidence = recs.some((r) => r.evidenceBased);
  return (
    <section className="panel recommendation practice-plan">
      <span className="icon-tile">
        <Lightbulb size={21} />
      </span>
      <div>
        <p className="eyebrow">YOUR ADAPTIVE PRACTICE PLAN</p>
        <h3>{t('แผนฝึกที่ปรับตามคุณ', 'A plan that adapts to you')}</h3>
        <p className="muted">
          {dueCount > 0
            ? t(
                `มี ${dueCount} เส้นทางที่ถึงรอบทบทวน · `,
                `${dueCount} path${dueCount > 1 ? 's' : ''} due for review · `,
              )
            : ''}
          {anyEvidence
            ? t(
                'จัดลำดับจากหลักฐานการประเมินจริง รอบทบทวน และบริบทที่คุณเคยฝึก',
                'Ranked from real assessment evidence, review timing, and contexts you have practised.',
              )
            : t(
                'ยังไม่มีคะแนนจาก AI จริง จึงจัดจากความครอบคลุมและรอบทบทวนเท่านั้น',
                'No real AI scores yet, so this is based on coverage and review timing only.',
              )}
        </p>
        <ol className="plan-list">
          {recs.map((r) => {
            const m = getModule(r.moduleId);
            const [kTh, kEn] = kindLabel[r.kind];
            const [dTh, dEn] = difficultyLabel[r.difficulty];
            return (
              <li key={r.moduleId}>
                <div>
                  <span className={`plan-kind kind-${r.kind}`}>{t(kTh, kEn)}</span>
                  <strong>{lang === 'th' ? m.name : m.en}</strong>
                  <p className="muted">{lang === 'th' ? r.reason.th : r.reason.en}</p>
                  <small className="muted">
                    {r.domain} · {t(dTh, dEn)} · {r.duration} {t('นาที', 'min')}
                  </small>
                </div>
                <button
                  className="text-button gold"
                  disabled={busy}
                  onClick={() =>
                    start({
                      moduleId: r.moduleId,
                      duration: r.duration,
                      domain: r.domain,
                      difficulty: r.difficulty,
                      customProblem: '',
                    })
                  }
                >
                  {t('เริ่ม', 'Start')}
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

export function SkillProgress({ sessions, lang, t }: { sessions: Session[]; lang: Lang; t: T }) {
  const skills = skillEstimates(sessions).filter((s) => s.estimate !== null);
  return (
    <section className="panel progress-panel">
      {!skills.length ? (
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
          {skills.map((s) => (
            <div key={s.skill}>
              <div className="skill-label">
                <span>
                  {skillLabel(s.skill, lang)}
                  {s.trend === 'up' && <ArrowUp size={12} aria-label={t('ดีขึ้น', 'improving')} />}
                  {s.trend === 'down' && (
                    <ArrowDown size={12} aria-label={t('ลดลง', 'declining')} />
                  )}
                  {s.trend === 'flat' && <Minus size={12} aria-label={t('คงที่', 'steady')} />}
                </span>
                <span>
                  {s.estimate!.toFixed(1)} / 5 · {s.sessions} {t('บทฝึก', 'sessions')}
                  {s.status === 'emerging' && ` · ${t('หลักฐานยังน้อย', 'early evidence')}`}
                </span>
              </div>
              <meter
                min={0}
                max={5}
                low={2.5}
                high={3.5}
                optimum={5}
                value={s.estimate!}
                className={s.status}
              />
            </div>
          ))}
          <small className="muted skills-note">
            {t(
              'ค่าประมาณถ่วงน้ำหนักตามความมั่นใจและความใหม่ของหลักฐาน ไม่ใช่ IQ หรือเครื่องมือวัดปัญญาที่ผ่านการรับรอง',
              'Estimates are weighted by confidence and recency. Not IQ or a validated measure of wisdom.',
            )}
          </small>
        </div>
      )}
    </section>
  );
}
