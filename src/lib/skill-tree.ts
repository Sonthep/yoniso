/**
 * Skill Tree and practice ranks (Phase 2).
 *
 * Five paths (modules) branch into the assessment skills they train. Each skill
 * climbs the plan's 0–5 rubric, but a level counts only when it has been
 * *demonstrated repeatedly* in real (non-simulated) AI evidence:
 *
 *   level L is reached when at least REPEAT completed sessions scored ≥ L,
 *   level 4 additionally needs those sessions at intermediate/advanced difficulty
 *     (rubric: "analyses complex situations"),
 *   level 5 additionally needs them across at least two domains
 *     (rubric: "applies across contexts and checks own thinking").
 *
 * Ranks are a game layer on top of the tree, based on breadth and depth of
 * demonstrated levels, never on XP, streaks or a single good answer. They are
 * not Buddhist attainment or certified wisdom.
 */
import { moduleSkills, sessionEvidence, type Skill } from './adaptive';
import { dimensions, modules, type ModuleId } from './content';
import type { Session } from './schemas';

export const REPEAT = 2;
export const MAX_LEVEL = 5;

export const rubric: Record<number, { th: string; en: string }> = {
  0: { th: 'ยังไม่มีหลักฐานเพียงพอ', en: 'Not enough evidence yet' },
  1: { th: 'เข้าใจพื้นฐาน', en: 'Basic understanding' },
  2: { th: 'ประยุกต์ใช้โดยมีคำแนะนำ', en: 'Applies with guidance' },
  3: { th: 'ประยุกต์ใช้ได้ด้วยตนเอง', en: 'Applies independently' },
  4: { th: 'วิเคราะห์สถานการณ์ซับซ้อนได้', en: 'Analyses complex situations' },
  5: {
    th: 'ประยุกต์ข้ามบริบทและตรวจสอบความคิดตนเองได้',
    en: 'Transfers across contexts and self-checks',
  },
};

type Observation = { score: number; domain: string; difficulty: string };

function observations(sessions: Session[]) {
  const bySkill = new Map<Skill, Observation[]>();
  for (const s of sessions) {
    if (s.status !== 'completed') continue;
    for (const e of sessionEvidence(s))
      bySkill.set(e.skill, [
        ...(bySkill.get(e.skill) ?? []),
        { score: e.score, domain: s.domain, difficulty: s.difficulty },
      ]);
  }
  return bySkill;
}

const qualifying = (obs: Observation[], level: number) =>
  obs.filter((o) => o.score >= level && (level < 4 || o.difficulty !== 'beginner'));

function meets(obs: Observation[], level: number) {
  const q = qualifying(obs, level);
  if (q.length < REPEAT) return false;
  return level < 5 || new Set(q.map((o) => o.domain)).size >= 2;
}

export type Milestone = {
  level: number;
  /** Score each qualifying session must reach. */
  score: number;
  /** More qualifying sessions needed. */
  sessionsNeeded: number;
  /** Qualifying sessions must be at intermediate or advanced difficulty. */
  requiresHarder: boolean;
  /** Distinct domains still needed among qualifying sessions (level 5). */
  domainsNeeded: number;
};

export type SkillNode = {
  skill: Skill;
  level: number;
  observations: number;
  best: number | null;
  next: Milestone | null;
};

function nextMilestone(obs: Observation[], level: number): Milestone | null {
  if (level >= MAX_LEVEL) return null;
  const target = level + 1;
  const q = qualifying(obs, target);
  return {
    level: target,
    score: target,
    sessionsNeeded: Math.max(0, REPEAT - q.length),
    requiresHarder: target >= 4,
    domainsNeeded: target === 5 ? Math.max(0, 2 - new Set(q.map((o) => o.domain)).size) : 0,
  };
}

export function skillNodes(sessions: Session[]): Record<Skill, SkillNode> {
  const bySkill = observations(sessions);
  return Object.fromEntries(
    dimensions.map((skill) => {
      const obs = bySkill.get(skill) ?? [];
      let level = 0;
      while (level < MAX_LEVEL && meets(obs, level + 1)) level++;
      return [
        skill,
        {
          skill,
          level,
          observations: obs.length,
          best: obs.length ? Math.max(...obs.map((o) => o.score)) : null,
          next: nextMilestone(obs, level),
        },
      ];
    }),
  ) as Record<Skill, SkillNode>;
}

export type PathNode = {
  moduleId: ModuleId;
  skills: SkillNode[];
  /** Mean demonstrated level of the path's skills, one decimal. */
  mastery: number;
  /** Level every skill on this path has reached. */
  floor: number;
};

export function skillTree(sessions: Session[]) {
  const nodes = skillNodes(sessions);
  const paths: PathNode[] = modules.map((m) => {
    const skills = moduleSkills[m.id].map((s) => nodes[s]);
    const levels = skills.map((s) => s.level);
    return {
      moduleId: m.id,
      skills,
      mastery: Math.round((levels.reduce((a, b) => a + b, 0) / levels.length) * 10) / 10,
      floor: Math.min(...levels),
    };
  });
  return {
    paths,
    nodes,
    rank: practiceRank(nodes),
    hasEvidence: dimensions.some((d) => nodes[d].observations > 0),
  };
}

/** Number of skills at or above `level`. */
const atLeast = (nodes: Record<Skill, SkillNode>, level: number) =>
  dimensions.filter((d) => nodes[d].level >= level).length;
/** Paths whose every skill is at or above `level`. */
const pathsAt = (nodes: Record<Skill, SkillNode>, level: number) =>
  modules.filter((m) => moduleSkills[m.id].every((s) => nodes[s].level >= level)).length;

export type RankRequirement = { th: string; en: string; met: boolean };
export type Rank = {
  index: number;
  numeral: string;
  th: string;
  en: string;
  requirements: (nodes: Record<Skill, SkillNode>) => RankRequirement[];
};

const req = (th: string, en: string, have: number, need: number): RankRequirement => ({
  th: `${th} (${Math.min(have, need)}/${need})`,
  en: `${en} (${Math.min(have, need)}/${need})`,
  met: have >= need,
});

export const ranks: Rank[] = [
  { index: 0, numeral: 'I', th: 'ผู้ใฝ่รู้', en: 'Seeker', requirements: () => [] },
  {
    index: 1,
    numeral: 'II',
    th: 'ผู้ศึกษา',
    en: 'Learner',
    requirements: (n) => [req('ทักษะระดับ 1 ขึ้นไป', 'Skills at level 1+', atLeast(n, 1), 3)],
  },
  {
    index: 2,
    numeral: 'III',
    th: 'นักคิด',
    en: 'Thinker',
    requirements: (n) => [req('ทักษะระดับ 2 ขึ้นไป', 'Skills at level 2+', atLeast(n, 2), 5)],
  },
  {
    index: 3,
    numeral: 'IV',
    th: 'นักวิเคราะห์',
    en: 'Analyst',
    requirements: (n) => [
      req('ทักษะระดับ 3 ขึ้นไป', 'Skills at level 3+', atLeast(n, 3), 5),
      req('เส้นทางที่ทุกทักษะถึงระดับ 2', 'Paths with every skill at level 2+', pathsAt(n, 2), 3),
    ],
  },
  {
    index: 4,
    numeral: 'V',
    th: 'บัณฑิต',
    en: 'Scholar',
    requirements: (n) => [
      req('ทักษะระดับ 3 ขึ้นไป', 'Skills at level 3+', atLeast(n, 3), 8),
      req('ทักษะระดับ 4 ขึ้นไป', 'Skills at level 4+', atLeast(n, 4), 3),
    ],
  },
  {
    index: 5,
    numeral: 'VI',
    th: 'นักปรัชญา',
    en: 'Philosopher',
    requirements: (n) => [
      req('ทักษะระดับ 3 ขึ้นไป', 'Skills at level 3+', atLeast(n, 3), 10),
      req('ทักษะระดับ 4 ขึ้นไป', 'Skills at level 4+', atLeast(n, 4), 6),
    ],
  },
  {
    index: 6,
    numeral: 'VII',
    th: 'นักปราชญ์',
    en: 'Sage',
    requirements: (n) => [
      req('ทักษะระดับ 4 ขึ้นไป', 'Skills at level 4+', atLeast(n, 4), 10),
      req('ทักษะระดับ 5', 'Skills at level 5', atLeast(n, 5), 5),
    ],
  },
];

/** Highest rank whose requirements, and all lower ranks', are met. */
export function practiceRank(nodes: Record<Skill, SkillNode>) {
  let current = ranks[0];
  for (const r of ranks.slice(1)) {
    if (r.requirements(nodes).every((x) => x.met)) current = r;
    else break;
  }
  const next = ranks[current.index + 1] ?? null;
  return { current, next, nextRequirements: next ? next.requirements(nodes) : [] };
}
