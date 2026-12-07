import { modules } from './content';
import type { Session } from './schemas';
export function recommend(sessions: Session[]) {
  return [...modules].sort(
    (a, b) =>
      sessions.filter((s) => s.moduleId === a.id && s.status === 'completed').length -
      sessions.filter((s) => s.moduleId === b.id && s.status === 'completed').length,
  )[0];
}
export function skillProgress(sessions: Session[]) {
  const rows = sessions
    .filter((s) => s.status === 'completed' && s.assessment && !s.assessment.simulated)
    .flatMap((s) => s.assessment!.dimensions);
  return [...new Set(rows.map((r) => r.skill))].map((skill) => {
    const evidence = rows.filter((r) => r.skill === skill && r.score !== null);
    return {
      skill,
      score: evidence.length ? evidence.reduce((n, r) => n + r.score!, 0) / evidence.length : null,
      count: evidence.length,
    };
  });
}
