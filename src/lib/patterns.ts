/**
 * Recurring thinking-pattern tracking (Phase 2).
 *
 * Built from the per-answer pattern records the real AI returns (each quoting
 * the answer). Simulated feedback never records patterns. Learners can dispute
 * a detection; disputed detections are ignored everywhere.
 *
 *  - recurring: seen in at least RECURRING_SESSIONS different sessions;
 *  - self-corrected: seen in one answer, then absent from a later assessed
 *    revision in the same step (the learner fixed it);
 *  - improving: absent from the last CLEAR_STREAK assessed sessions since it
 *    was last seen.
 */
import { patternCatalog, patternIds, type PatternId } from './pattern-catalog';
import type { Session } from './schemas';

export const RECURRING_SESSIONS = 2;
export const CLEAR_STREAK = 3;
const DAY = 86_400_000;

export type Occurrence = {
  sessionId: string;
  moduleId: string;
  recordId: string;
  phase: number;
  at: string;
  evidence: string;
  note: string;
};

export type PatternStat = {
  pattern: PatternId;
  occurrences: Occurrence[];
  sessions: number;
  recent: number;
  lastAt: string;
  selfCorrected: number;
  clearStreak: number;
  disputed: number;
  status: 'recurring' | 'improving' | 'occasional';
};

const assessed = (s: Session) => (s.patternLog?.length ?? 0) > 0;

export function patternStats(sessions: Session[], now = new Date()): PatternStat[] {
  const stats: PatternStat[] = [];
  const ordered = [...sessions].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const pattern of patternIds) {
    const occurrences: Occurrence[] = [];
    let disputed = 0;
    let selfCorrected = 0;
    for (const s of ordered) {
      const log = s.patternLog ?? [];
      for (const r of log)
        for (const p of r.patterns) {
          if (p.pattern !== pattern) continue;
          if (p.disputed) {
            disputed++;
            continue;
          }
          occurrences.push({
            sessionId: s.id,
            moduleId: s.moduleId,
            recordId: r.id,
            phase: r.phase,
            at: r.at,
            evidence: p.evidence,
            note: p.note,
          });
        }
      // Self-correction: present in some attempt of a phase, absent from that
      // phase's latest assessed attempt.
      const phases = new Set(log.map((r) => r.phase));
      for (const phase of phases) {
        const attempts = log.filter((r) => r.phase === phase).sort((a, b) => a.attempt - b.attempt);
        const has = (r: (typeof attempts)[number]) =>
          r.patterns.some((p) => p.pattern === pattern && !p.disputed);
        const last = attempts.at(-1)!;
        if (attempts.length > 1 && !has(last) && attempts.slice(0, -1).some(has)) selfCorrected++;
      }
    }
    if (!occurrences.length) continue;
    const lastAt = occurrences
      .map((o) => o.at)
      .sort()
      .at(-1)!;
    const clearStreak = ordered.filter(
      (s) =>
        assessed(s) &&
        s.patternLog!.every((r) => r.at > lastAt) &&
        !occurrences.some((o) => o.sessionId === s.id),
    ).length;
    const sessionCount = new Set(occurrences.map((o) => o.sessionId)).size;
    stats.push({
      pattern,
      occurrences,
      sessions: sessionCount,
      recent: occurrences.filter((o) => now.getTime() - Date.parse(o.at) < 30 * DAY).length,
      lastAt,
      selfCorrected,
      clearStreak,
      disputed,
      status:
        clearStreak >= CLEAR_STREAK
          ? 'improving'
          : sessionCount >= RECURRING_SESSIONS
            ? 'recurring'
            : 'occasional',
    });
  }
  const rank = { recurring: 0, occasional: 1, improving: 2 };
  return stats.sort(
    (a, b) =>
      rank[a.status] - rank[b.status] ||
      b.sessions - a.sessions ||
      b.lastAt.localeCompare(a.lastAt),
  );
}

export const recurringPatterns = (sessions: Session[], now = new Date()) =>
  patternStats(sessions, now).filter((p) => p.status === 'recurring');

/** Path that best practises the antidote to a pattern. */
export const patternModule = (pattern: PatternId) => patternCatalog[pattern].module;
