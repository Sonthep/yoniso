/**
 * Weekly Review (Phase 2).
 *
 * Pure summary of one Monday–Sunday week in Asia/Bangkok (UTC+7, no DST) built
 * from the learner's own records and the adaptive engine. It reports practice
 * facts, real-evidence skill changes, self-correction signals and what is due
 * next, and hands back the learner's own take-aways for retrieval practice.
 * It never invents scores: skill changes appear only from real evidence.
 */
import { recommendations, reviewSchedule, sessionEvidence, type Skill } from './adaptive';
import type { Journal, Session, UserData, WeeklyNote } from './schemas';

const DAY = 86_400_000;
const BANGKOK_OFFSET = 7 * 3_600_000;
/** Weeks the learner can page back through. */
export const REVIEW_WEEKS = 12;

/** Monday (YYYY-MM-DD, Bangkok) of the week that contains `date`. */
export function weekStartOf(date: Date): string {
  const local = new Date(date.getTime() + BANGKOK_OFFSET);
  const back = (local.getUTCDay() + 6) % 7; // Monday = 0
  return new Date(local.getTime() - back * DAY).toISOString().slice(0, 10);
}
/** UTC instants bounding a Bangkok week. */
export function weekBounds(weekStart: string) {
  const start = Date.parse(`${weekStart}T00:00:00Z`) - BANGKOK_OFFSET;
  return { start, end: start + 7 * DAY };
}
export function shiftWeek(weekStart: string, weeks: number) {
  return new Date(Date.parse(`${weekStart}T00:00:00Z`) + weeks * 7 * DAY)
    .toISOString()
    .slice(0, 10);
}

const inRange = (iso: string | undefined, start: number, end: number) => {
  if (!iso) return false;
  const t = Date.parse(iso);
  return t >= start && t < end;
};
const bangkokDay = (iso: string) =>
  new Date(Date.parse(iso) + BANGKOK_OFFSET).toISOString().slice(0, 10);
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const round1 = (n: number) => Math.round(n * 10) / 10;

export type SkillChange = {
  skill: Skill;
  week: number;
  before: number | null;
  delta: number | null;
  observations: number;
};

export type WeeklyReview = {
  weekStart: string;
  isCurrentWeek: boolean;
  completed: number;
  started: number;
  minutes: number;
  practiceDays: number;
  previousCompleted: number;
  modules: string[];
  domains: string[];
  journals: number;
  /** Answers revised within the same step: a self-correction signal. */
  revisions: number;
  hints: number;
  skillChanges: SkillChange[];
  takeaways: { source: 'session' | 'journal'; moduleId?: string; text: string; at: string }[];
  dueNextWeek: { moduleId: string; dueAt: string }[];
  focus: ReturnType<typeof recommendations>[number] | null;
  note: WeeklyNote | null;
  hasActivity: boolean;
};

export type { WeeklyNote };

function countRevisionsAndHints(s: Session) {
  const answersPerPhase = new Map<number, number>();
  let hints = 0;
  for (const [i, m] of s.messages.entries()) {
    if (m.role === 'user') answersPerPhase.set(m.phase, (answersPerPhase.get(m.phase) ?? 0) + 1);
    // A hint is an assistant message that directly follows another assistant
    // message in the same phase after the learner answered (see API "hint").
    const prev = s.messages[i - 1];
    if (m.role === 'assistant' && prev?.role === 'assistant' && prev.phase === m.phase) hints++;
  }
  const revisions = [...answersPerPhase.values()].reduce((n, c) => n + Math.max(0, c - 1), 0);
  return { revisions, hints };
}

export function weeklyReview(
  data: Pick<UserData, 'sessions' | 'journals'> & { weeklyNotes?: WeeklyNote[] },
  weekStart: string,
  now = new Date(),
): WeeklyReview {
  const { start, end } = weekBounds(weekStart);
  const prev = weekBounds(shiftWeek(weekStart, -1));
  const sessions = data.sessions;
  const completed = sessions.filter(
    (s) => s.status === 'completed' && inRange(s.completedAt, start, end),
  );
  const touched = sessions.filter((s) => inRange(s.createdAt, start, end));
  const journals: Journal[] = data.journals.filter((j) => inRange(j.createdAt, start, end));

  let revisions = 0;
  let hints = 0;
  for (const s of new Set([...completed, ...touched])) {
    const c = countRevisionsAndHints(s);
    revisions += c.revisions;
    hints += c.hints;
  }

  // Real evidence only: this week's completed sessions vs. everything before.
  const before = new Map<Skill, number[]>();
  const during = new Map<Skill, number[]>();
  for (const s of sessions) {
    if (s.status !== 'completed' || !s.completedAt) continue;
    const t = Date.parse(s.completedAt);
    const bucket = t < start ? before : t < end ? during : null;
    if (!bucket) continue;
    for (const e of sessionEvidence(s))
      bucket.set(e.skill, [...(bucket.get(e.skill) ?? []), e.score]);
  }
  const skillChanges: SkillChange[] = [...during]
    .map(([skill, scores]) => {
      const week = round1(mean(scores)!);
      const b = mean(before.get(skill) ?? []);
      return {
        skill,
        week,
        before: b === null ? null : round1(b),
        delta: b === null ? null : round1(week - b),
        observations: scores.length,
      };
    })
    .sort((a, b) => Math.abs(b.delta ?? 0) - Math.abs(a.delta ?? 0));

  const takeaways = [
    ...completed
      .filter((s) => s.reflection)
      .map((s) => ({
        source: 'session' as const,
        moduleId: s.moduleId,
        text: s.reflection!,
        at: s.completedAt!,
      })),
    ...journals
      .filter((j) => j.lesson.trim())
      .map((j) => ({ source: 'journal' as const, text: j.lesson, at: j.createdAt })),
  ].sort((a, b) => a.at.localeCompare(b.at));

  // Looking ahead only makes sense for the week in progress: what falls due
  // by the end of next week, and the engine's top focus.
  const isCurrentWeek = weekStartOf(now) === weekStart;
  const dueNextWeek = isCurrentWeek
    ? reviewSchedule(sessions, now)
        .filter((s) => s.dueAt && Date.parse(s.dueAt) < end + 7 * DAY)
        .map((s) => ({ moduleId: s.moduleId, dueAt: s.dueAt! }))
        .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
    : [];
  return {
    weekStart,
    isCurrentWeek,
    completed: completed.length,
    started: touched.length,
    minutes: completed.reduce((n, s) => n + s.duration, 0),
    practiceDays: new Set(completed.map((s) => bangkokDay(s.completedAt!))).size,
    previousCompleted: sessions.filter(
      (s) => s.status === 'completed' && inRange(s.completedAt, prev.start, prev.end),
    ).length,
    modules: [...new Set(completed.map((s) => s.moduleId))],
    domains: [...new Set(completed.map((s) => s.domain))],
    journals: journals.length,
    revisions,
    hints,
    skillChanges,
    takeaways,
    dueNextWeek,
    focus: isCurrentWeek ? (recommendations(sessions, now, 1)[0] ?? null) : null,
    note: data.weeklyNotes?.find((n) => n.weekStart === weekStart) ?? null,
    hasActivity: completed.length + touched.length + journals.length > 0,
  };
}
