import { test } from 'node:test';
import assert from 'node:assert/strict';
import { patternStats, recurringPatterns } from '../src/lib/patterns';
import { patternCatalog, patternIds, type PatternId } from '../src/lib/pattern-catalog';
import { learnerProfile, recommendations } from '../src/lib/adaptive';
import { derivedMemories, memoryContext } from '../src/lib/memory';
import { mockProvider } from '../src/lib/trainer';
import { assessmentSchema, validateEvidence, type Session } from '../src/lib/schemas';
import { modules } from '../src/lib/content';

const NOW = new Date('2026-12-07T03:00:00Z');
let seq = 0;
type Rec = { phase?: number; attempt?: number; patterns: PatternId[]; disputed?: boolean };
function session(day: number, records: Rec[], moduleId = 'causal'): Session {
  const at = new Date(Date.UTC(2026, 10, day)).toISOString();
  const id = `s${++seq}`;
  return {
    id,
    moduleId,
    duration: 15,
    domain: 'ธุรกิจ',
    difficulty: 'beginner',
    customProblem: '',
    phase: 4,
    status: 'completed',
    createdAt: at,
    completedAt: at,
    messages: [],
    patternLog: records.map((r, i) => ({
      id: `${id}r${i}`,
      phase: r.phase ?? 0,
      attempt: r.attempt ?? 1,
      at,
      patterns: r.patterns.map((pattern) => ({
        pattern,
        evidence: `quote ${pattern}`,
        note: '',
        disputed: r.disputed,
      })),
    })),
  };
}
const H = 'hasty_generalization';
const C = 'correlation_causation';

test('every pattern maps to a real path and has bilingual guidance', () => {
  for (const id of patternIds) {
    const p = patternCatalog[id];
    assert.ok(modules.some((m) => m.id === p.module));
    assert.ok(p.th && p.en && p.about[0] && p.about[1] && p.check[0] && p.check[1]);
  }
});

test('a pattern in one session is occasional; in two it is recurring', () => {
  assert.equal(patternStats([session(1, [{ patterns: [H] }])], NOW)[0].status, 'occasional');
  const two = patternStats([session(1, [{ patterns: [H] }]), session(2, [{ patterns: [H] }])], NOW);
  assert.equal(two[0].status, 'recurring');
  assert.equal(two[0].sessions, 2);
  // Twice in the same session still counts as one session.
  const same = patternStats([session(1, [{ patterns: [H] }, { patterns: [H], attempt: 2 }])], NOW);
  assert.equal(same[0].sessions, 1);
  assert.equal(same[0].occurrences.length, 2);
});

test('disputed detections are ignored but counted as disputed', () => {
  const stats = patternStats(
    [session(1, [{ patterns: [H] }]), session(2, [{ patterns: [H], disputed: true }])],
    NOW,
  );
  assert.equal(stats[0].status, 'occasional');
  assert.equal(stats[0].disputed, 1);
  assert.deepEqual(patternStats([session(1, [{ patterns: [H], disputed: true }])], NOW), []);
});

test('fixing a pattern in a later revision of the same step counts as self-correction', () => {
  const s = session(1, [
    { phase: 2, attempt: 1, patterns: [H] },
    { phase: 2, attempt: 2, patterns: [] },
    { phase: 3, attempt: 1, patterns: [C] },
  ]);
  const stats = patternStats([s], NOW);
  assert.equal(stats.find((x) => x.pattern === H)!.selfCorrected, 1);
  assert.equal(stats.find((x) => x.pattern === C)!.selfCorrected, 0);
});

test('absent from three later assessed sessions → improving', () => {
  const sessions = [
    session(1, [{ patterns: [H] }]),
    session(2, [{ patterns: [H] }]),
    session(3, [{ patterns: [] }]),
    session(4, [{ patterns: [C] }]),
    session(5, [{ patterns: [] }]),
  ];
  const h = patternStats(sessions, NOW).find((x) => x.pattern === H)!;
  assert.equal(h.clearStreak, 3);
  assert.equal(h.status, 'improving');
  assert.deepEqual(recurringPatterns(sessions, NOW), []);
});

test('a recurring pattern adds practice on the path that trains its antidote', () => {
  const sessions = [
    session(1, [{ patterns: [C] }], 'analytical'),
    session(2, [{ patterns: [C] }], 'analytical'),
    // Other practice without pattern assessments (e.g. before real AI).
    ...modules.map((m) => session(3, [], m.id)),
  ];
  const [top] = recommendations(sessions, NOW);
  assert.equal(top.moduleId, 'causal');
  assert.equal(top.kind, 'strengthen');
  assert.match(top.reason.en, /Correlation taken as causation/);
});

test('recurring patterns reach the profile and memory, and can be hidden', () => {
  const sessions = [session(1, [{ patterns: [H] }]), session(2, [{ patterns: [H] }])];
  assert.deepEqual(learnerProfile(sessions, 'causal', NOW).recurringPatterns, [
    { pattern: H, sessions: 2 },
  ]);
  assert.ok(derivedMemories({ sessions, journals: [] }, NOW).some((d) => d.key === `pattern:${H}`));
  const hidden = memoryContext(
    { sessions, journals: [], memoryPrefs: { useWithAI: true, hidden: [`pattern:${H}`] } },
    'causal',
    NOW,
  )!;
  assert.deepEqual(hidden.profile.recurringPatterns, []);
});

test('patterns must quote the answer, use known ids, and never come from mock', async () => {
  const base = await mockProvider.assess(session(1, []), 'answer');
  assert.deepEqual(base.patterns, []);
  const real = { ...base, simulated: false };
  const answer = 'ทุกคนก็ทำแบบนี้ จึงต้องถูกแน่นอน';
  const p = (evidence: string, pattern = 'appeal_to_popularity') => ({
    ...real,
    patterns: [{ pattern, evidence, note: '' }],
  });
  assert.doesNotThrow(() => validateEvidence(p('ทุกคนก็ทำแบบนี้'), answer));
  assert.throws(() => validateEvidence(p('invented'), answer));
  assert.throws(() => validateEvidence(p(''), answer));
  assert.throws(() => validateEvidence({ ...p('ทุกคน'), simulated: true }, answer));
  assert.equal(assessmentSchema.safeParse(p('ทุกคน', 'lazy_person')).success, false);
  assert.equal(
    assessmentSchema.safeParse({
      ...real,
      patterns: Array(4).fill({ pattern: H, evidence: 'ทุกคน', note: '' }),
    }).success,
    false,
  );
});
