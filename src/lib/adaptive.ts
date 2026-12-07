/**
 * Adaptive Learning Engine (Phase 2).
 *
 * Pure, deterministic functions over a learner's sessions: no I/O, and `now` is
 * injectable so the behaviour is testable. The engine combines
 *  - per-skill estimates from real (non-simulated) AI evidence, weighted by
 *    confidence and recency, with an explicit evidence count;
 *  - a Leitner-style spaced-repetition schedule per module;
 *  - the plan's rules: strengthen weak skills, review what is due, test transfer
 *    to a new domain before raising difficulty, and explore unpractised modules.
 *
 * It never infers a skill from fewer than MIN_EVIDENCE sessions, and simulated
 * (mock) feedback never counts as evidence of ability.
 */
import { dimensions, domains, modules, type ModuleId } from './content';
import type { Confidence, EvidenceEntry, Session, Skill } from './schemas';
import { patternCatalog } from './pattern-catalog';
import { recurringPatterns } from './patterns';

export type { EvidenceEntry, Skill };
export type Difficulty = 'beginner' | 'intermediate' | 'advanced';

/** Skills each module mainly trains. Used to route weak skills to practice. */
export const moduleSkills: Record<ModuleId, Skill[]> = {
  analytical: [
    'Assumption Awareness',
    'Evidence Quality',
    'Reasoning Depth',
    'Logical Consistency',
  ],
  causal: ['Causal Understanding', 'Evidence Quality', 'Reasoning Depth'],
  learning: ['Self-correction', 'Cognitive Flexibility', 'Evidence Quality'],
  practical: ['Contextual Judgment', 'Ethical Awareness', 'Practical Application'],
  mastery: ['Practical Application', 'Self-correction', 'Cognitive Flexibility'],
};

export const MIN_EVIDENCE = 2; // sessions needed before calling a skill weak
export const STABLE_EVIDENCE = 3; // sessions needed before calling a skill stable
export const WEAK_BELOW = 2.5;
export const STRONG_AT = 3.5;
/** Review interval in days for each Leitner box. */
export const INTERVALS = [1, 3, 7, 14, 30, 60] as const;
/** Practice that carries no real assessment can raise the box at most to here. */
const UNSCORED_BOX_CAP = 2;
const HALF_LIFE_DAYS = 30;
const DAY = 86_400_000;
const confidenceWeight: Record<Confidence, number> = { low: 0.4, medium: 0.7, high: 1 };
const difficulties: Difficulty[] = ['beginner', 'intermediate', 'advanced'];

const completedInOrder = (sessions: Session[]) =>
  sessions
    .filter((s) => s.status === 'completed' && s.completedAt)
    .sort((a, b) => a.completedAt!.localeCompare(b.completedAt!));

/**
 * Real evidence for one session, latest entry per skill. Revisions inside a
 * session refine the answer, so the final scored entry represents it. Sessions
 * saved before the evidence log existed fall back to their last assessment.
 */
export function sessionEvidence(s: Session): EvidenceEntry[] {
  const log: EvidenceEntry[] =
    s.evidence ??
    (s.assessment && !s.assessment.simulated
      ? s.assessment.dimensions
          .filter((d) => d.score !== null)
          .map((d) => ({
            skill: d.skill,
            score: d.score!,
            confidence: d.confidence,
            at: s.completedAt ?? s.createdAt,
          }))
      : []);
  const latest = new Map<Skill, EvidenceEntry>();
  for (const e of log) latest.set(e.skill, e);
  return [...latest.values()];
}

export type SkillEstimate = {
  skill: Skill;
  /** Weighted 0–5 estimate, or null when there is no evidence. */
  estimate: number | null;
  /** Number of completed sessions with evidence for this skill. */
  sessions: number;
  status: 'insufficient' | 'emerging' | 'established';
  trend: 'up' | 'down' | 'flat' | null;
  lastAt: string | null;
  weak: boolean;
  strong: boolean;
};

export function skillEstimates(sessions: Session[], now = new Date()): SkillEstimate[] {
  const perSkill = new Map<Skill, EvidenceEntry[]>();
  for (const s of completedInOrder(sessions))
    for (const e of sessionEvidence(s))
      perSkill.set(e.skill, [...(perSkill.get(e.skill) ?? []), e]);

  return dimensions.map((skill) => {
    const rows = perSkill.get(skill) ?? [];
    if (!rows.length)
      return {
        skill,
        estimate: null,
        sessions: 0,
        status: 'insufficient',
        trend: null,
        lastAt: null,
        weak: false,
        strong: false,
      };
    let sum = 0;
    let weight = 0;
    for (const r of rows) {
      const ageDays = Math.max(0, (now.getTime() - Date.parse(r.at)) / DAY);
      const w = confidenceWeight[r.confidence] * 0.5 ** (ageDays / HALF_LIFE_DAYS);
      sum += r.score * w;
      weight += w;
    }
    const estimate = Math.round((sum / weight) * 10) / 10;
    const n = rows.length;
    let trend: SkillEstimate['trend'] = null;
    if (n >= 2) {
      const delta = rows[n - 1].score - rows[n - 2].score;
      trend = delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat';
    }
    return {
      skill,
      estimate,
      sessions: n,
      status: n >= STABLE_EVIDENCE ? 'established' : 'emerging',
      trend,
      lastAt: rows[n - 1].at,
      weak: n >= MIN_EVIDENCE && estimate < WEAK_BELOW,
      strong: n >= STABLE_EVIDENCE && estimate >= STRONG_AT,
    };
  });
}

export type Outcome = 'success' | 'hold' | 'lapse' | 'unscored';

/** How a completed session went for the skills its module trains. */
export function sessionOutcome(s: Session): Outcome {
  const targets = moduleSkills[s.moduleId as ModuleId] ?? [];
  const scores = sessionEvidence(s)
    .filter((e) => targets.includes(e.skill))
    .map((e) => e.score);
  if (!scores.length) return 'unscored';
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  return avg >= 3 ? 'success' : avg < 2 ? 'lapse' : 'hold';
}

export type ModuleSchedule = {
  moduleId: ModuleId;
  box: number;
  practised: number;
  lastAt: string | null;
  dueAt: string | null;
  overdueDays: number;
  due: boolean;
  /** Average of real scores on this module's target skills, if any. */
  performance: number | null;
  lastDifficulty: Difficulty;
  /** Domains in which this module was completed with a successful outcome. */
  successDomains: string[];
  scored: boolean;
};

export function reviewSchedule(sessions: Session[], now = new Date()): ModuleSchedule[] {
  const done = completedInOrder(sessions);
  return modules.map((m) => {
    const mine = done.filter((s) => s.moduleId === m.id);
    let box = 0;
    const scores: number[] = [];
    const successDomains = new Set<string>();
    for (const s of mine) {
      const outcome = sessionOutcome(s);
      if (outcome === 'success') {
        box = Math.min(box + 1, INTERVALS.length - 1);
        successDomains.add(s.domain);
      } else if (outcome === 'lapse') box = 0;
      else if (outcome === 'unscored') box = Math.max(box, Math.min(box + 1, UNSCORED_BOX_CAP));
      for (const e of sessionEvidence(s))
        if (moduleSkills[m.id].includes(e.skill)) scores.push(e.score);
    }
    const last = mine.at(-1);
    const lastAt = last?.completedAt ?? null;
    const dueAt = lastAt ? new Date(Date.parse(lastAt) + INTERVALS[box] * DAY).toISOString() : null;
    const overdueDays = dueAt
      ? Math.max(0, Math.floor((now.getTime() - Date.parse(dueAt)) / DAY))
      : 0;
    return {
      moduleId: m.id,
      box,
      practised: mine.length,
      lastAt,
      dueAt,
      overdueDays,
      due: !!dueAt && now.getTime() >= Date.parse(dueAt),
      performance: scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null,
      lastDifficulty: (last?.difficulty as Difficulty) ?? 'beginner',
      successDomains: [...successDomains],
      scored: scores.length > 0,
    };
  });
}

export type RecommendationKind = 'strengthen' | 'review' | 'transfer' | 'advance' | 'explore';
export type Recommendation = {
  moduleId: ModuleId;
  kind: RecommendationKind;
  domain: string;
  difficulty: Difficulty;
  duration: 10 | 15 | 30;
  priority: number;
  reason: { th: string; en: string };
  /** True when the reason rests on real AI evidence, not only practice history. */
  evidenceBased: boolean;
};

function favouriteDomain(sessions: Session[]) {
  const counts = new Map<string, number>();
  for (const s of sessions) counts.set(s.domain, (counts.get(s.domain) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? domains[0];
}

/** A domain this module has not yet succeeded in, preferring ones used least. */
function transferDomain(sessions: Session[], schedule: ModuleSchedule) {
  const used = new Map<string, number>();
  for (const s of sessions.filter((x) => x.moduleId === schedule.moduleId))
    used.set(s.domain, (used.get(s.domain) ?? 0) + 1);
  return [...domains]
    .filter((d) => !schedule.successDomains.includes(d))
    .sort((a, b) => (used.get(a) ?? 0) - (used.get(b) ?? 0))[0];
}

const thaiSkill: Record<Skill, string> = {
  'Reasoning Depth': 'ความลึกของการให้เหตุผล',
  'Logical Consistency': 'ความสอดคล้องเชิงตรรกะ',
  'Evidence Quality': 'คุณภาพของหลักฐาน',
  'Causal Understanding': 'การเข้าใจเหตุปัจจัย',
  'Assumption Awareness': 'การตระหนักถึงสมมติฐาน',
  'Cognitive Flexibility': 'ความยืดหยุ่นทางความคิด',
  'Contextual Judgment': 'การพิจารณาตามบริบท',
  'Practical Application': 'การนำไปใช้จริง',
  'Ethical Awareness': 'การตระหนักเชิงจริยธรรม',
  'Self-correction': 'การทบทวนแก้ไขความคิดตนเอง',
};
export const skillLabel = (skill: Skill, lang: 'th' | 'en') =>
  lang === 'th' ? thaiSkill[skill] : skill;

/**
 * Ranked practice plan. One candidate per module (its most pressing reason),
 * sorted by priority; ties keep module order.
 */
export function recommendations(
  sessions: Session[],
  now = new Date(),
  limit = 3,
): Recommendation[] {
  const skills = skillEstimates(sessions, now);
  const schedule = reviewSchedule(sessions, now);
  const home = favouriteDomain(sessions);
  const recurring = recurringPatterns(sessions, now);

  const candidates = schedule.map((sch, order): Recommendation & { order: number } => {
    const m = modules.find((x) => x.id === sch.moduleId)!;
    const level = difficulties.indexOf(sch.lastDifficulty);
    const options: Recommendation[] = [];

    // Plan §8: a recurring reasoning pattern adds practice on its antidote.
    const pattern = recurring.find((p) => patternCatalog[p.pattern].module === sch.moduleId);
    if (pattern) {
      const info = patternCatalog[pattern.pattern];
      options.push({
        moduleId: sch.moduleId,
        kind: 'strengthen',
        domain: home,
        difficulty: difficulties[level],
        duration: 15,
        priority: 65 + Math.min(pattern.sessions, 5) * 2, // 69–75: above any overdue review (≤68)
        evidenceBased: true,
        reason: {
          th: `ฝึกสังเกต “${info.th}” ที่พบใน ${pattern.sessions} บทฝึก ด้วย${m.name}`,
          en: `Work on “${info.en}”, seen in ${pattern.sessions} sessions, with ${m.en}`,
        },
      });
    }

    const weakest = skills
      .filter((s) => s.weak && moduleSkills[sch.moduleId].includes(s.skill))
      .sort((a, b) => a.estimate! - b.estimate!)[0];
    if (weakest) {
      const stepDown = sch.performance !== null && sch.performance < 2 && level > 0;
      options.push({
        moduleId: sch.moduleId,
        kind: 'strengthen',
        domain: home,
        difficulty: difficulties[stepDown ? level - 1 : level],
        duration: 15,
        priority: 60 + (WEAK_BELOW - weakest.estimate!) * 10,
        evidenceBased: true,
        reason: {
          th: `เสริม${thaiSkill[weakest.skill]} (ประมาณ ${weakest.estimate}/5 จาก ${weakest.sessions} บทฝึก) ด้วย${m.name}`,
          en: `Strengthen ${weakest.skill} (about ${weakest.estimate}/5 over ${weakest.sessions} sessions) with ${m.en}`,
        },
      });
    }

    if (sch.due) {
      options.push({
        moduleId: sch.moduleId,
        kind: 'review',
        domain: home,
        difficulty: sch.lastDifficulty,
        duration: 10,
        priority: 40 + Math.min(sch.overdueDays, 14) * 2,
        evidenceBased: sch.scored,
        reason: {
          th:
            sch.overdueDays > 0
              ? `ถึงรอบทบทวน${m.name}แล้ว (เลยกำหนด ${sch.overdueDays} วัน) เพื่อให้หลักการคงอยู่`
              : `ถึงรอบทบทวน${m.name}วันนี้ เพื่อให้หลักการคงอยู่`,
          en:
            sch.overdueDays > 0
              ? `${m.en} is due for review (${sch.overdueDays} days overdue) to keep it fresh`
              : `${m.en} is due for review today to keep it fresh`,
        },
      });
    }

    // Plan rule: do well in a familiar situation → test a new one first;
    // succeed across contexts → only then raise difficulty.
    if (sch.practised >= MIN_EVIDENCE && sch.performance !== null && sch.performance >= STRONG_AT) {
      if (sch.successDomains.length >= 2 && level < difficulties.length - 1)
        options.push({
          moduleId: sch.moduleId,
          kind: 'advance',
          domain: transferDomain(sessions, sch) ?? home,
          difficulty: difficulties[level + 1],
          duration: 30,
          priority: 35,
          evidenceBased: true,
          reason: {
            th: `คุณใช้${m.name}ได้ดีในหลายบริบทแล้ว ลองเพิ่มระดับความท้าทาย`,
            en: `You apply ${m.en} well across contexts. Try a harder challenge`,
          },
        });
      else {
        const target = transferDomain(sessions, sch);
        if (target)
          options.push({
            moduleId: sch.moduleId,
            kind: 'transfer',
            domain: target,
            difficulty: sch.lastDifficulty,
            duration: 15,
            priority: 30,
            evidenceBased: true,
            reason: {
              th: `ทำได้ดีในบริบทเดิมแล้ว ลองนำ${m.name}ไปใช้กับ “${target}” ก่อนเพิ่มความยาก`,
              en: `You do well in familiar contexts. Try ${m.en} in “${target}” before raising difficulty`,
            },
          });
      }
    }

    if (!sch.practised)
      options.push({
        moduleId: sch.moduleId,
        kind: 'explore',
        domain: home,
        difficulty: 'beginner',
        duration: 15,
        priority: 50,
        evidenceBased: false,
        reason: {
          th: `ยังไม่เคยฝึก${m.name} ลองเริ่มสำรวจเส้นทางนี้`,
          en: `You haven't tried ${m.en} yet. Start exploring this path`,
        },
      });

    const best = options.sort((a, b) => b.priority - a.priority)[0] ?? {
      moduleId: sch.moduleId,
      kind: 'review' as const,
      domain: home,
      difficulty: sch.lastDifficulty,
      duration: 15 as const,
      // Not due yet: the sooner it falls due, the higher it ranks.
      priority: 10 - Math.min(9, (Date.parse(sch.dueAt!) - now.getTime()) / DAY),
      evidenceBased: sch.scored,
      reason: {
        th: `ฝึก${m.name}ล่วงหน้าก่อนถึงรอบทบทวน`,
        en: `Practise ${m.en} ahead of its next review`,
      },
    };
    return { ...best, order };
  });

  return candidates
    .sort((a, b) => b.priority - a.priority || a.order - b.order)
    .slice(0, limit)
    .map(({ order: _order, ...r }) => r);
}

/**
 * Compact structured learner profile for the AI trainer (memory layer 3 in the
 * plan). Sends aggregates only, never past answers or journals, to keep token
 * use low and avoid exposing private text.
 */
export function learnerProfile(sessions: Session[], moduleId: string, now = new Date()) {
  const skills = skillEstimates(sessions, now).filter((s) => s.estimate !== null);
  const sch = reviewSchedule(sessions, now).find((s) => s.moduleId === moduleId);
  return {
    completedSessions: sessions.filter((s) => s.status === 'completed').length,
    thisModule: sch
      ? { practised: sch.practised, performance: sch.performance, box: sch.box }
      : null,
    weakSkills: skills.filter((s) => s.weak).map((s) => ({ skill: s.skill, estimate: s.estimate })),
    strongSkills: skills.filter((s) => s.strong).map((s) => s.skill),
    recurringPatterns: recurringPatterns(sessions, now).map((p) => ({
      pattern: p.pattern,
      sessions: p.sessions,
    })),
    note: 'Aggregated practice feedback, not a diagnosis. Use only to choose what to probe next.',
  };
}
