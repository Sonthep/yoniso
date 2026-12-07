import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  INTERVALS,
  learnerProfile,
  moduleSkills,
  recommendations,
  reviewSchedule,
  sessionOutcome,
  skillEstimates,
} from '../src/lib/adaptive';
import { dimensions, modules } from '../src/lib/content';
import type { EvidenceEntry, Session, Skill } from '../src/lib/schemas';

const NOW = new Date('2026-12-07T03:00:00Z');
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000).toISOString();
let seq = 0;

function done(
  moduleId: string,
  completedDaysAgo: number,
  scores: Partial<Record<Skill, number>> = {},
  extra: Partial<Session> = {},
): Session {
  const at = daysAgo(completedDaysAgo);
  const evidence: EvidenceEntry[] = Object.entries(scores).map(([skill, score]) => ({
    skill: skill as Skill,
    score: score!,
    confidence: 'high',
    at,
  }));
  return {
    id: `s${++seq}`,
    moduleId,
    duration: 15,
    domain: 'ชีวิตประจำวัน',
    difficulty: 'beginner',
    customProblem: '',
    phase: 4,
    status: 'completed',
    createdAt: at,
    completedAt: at,
    messages: [],
    evidence: evidence.length ? evidence : undefined,
    ...extra,
  };
}
const allTargets = (moduleId: keyof typeof moduleSkills, score: number) =>
  Object.fromEntries(moduleSkills[moduleId].map((s) => [s, score]));

test('every module trains only known assessment dimensions', () => {
  for (const m of modules)
    for (const skill of moduleSkills[m.id]) assert.ok(dimensions.includes(skill));
});

test('a new learner is guided to explore, in module order', () => {
  const recs = recommendations([], NOW);
  assert.deepEqual(
    recs.map((r) => [r.moduleId, r.kind]),
    [
      ['analytical', 'explore'],
      ['causal', 'explore'],
      ['learning', 'explore'],
    ],
  );
  assert.ok(recs.every((r) => !r.evidenceBased));
});

test('skills are not called weak or strong from too little evidence', () => {
  const one = skillEstimates([done('causal', 1, { 'Causal Understanding': 1 })], NOW);
  const causal = one.find((s) => s.skill === 'Causal Understanding')!;
  assert.equal(causal.estimate, 1);
  assert.equal(causal.status, 'emerging');
  assert.equal(causal.weak, false);
  assert.equal(one.find((s) => s.skill === 'Ethical Awareness')!.status, 'insufficient');
});

test('repeated weak evidence routes practice to a module that trains the skill', () => {
  const sessions = [
    done('causal', 3, { 'Causal Understanding': 1 }),
    done('causal', 2, { 'Causal Understanding': 2 }),
    ...modules.filter((m) => m.id !== 'causal').map((m) => done(m.id, 0)),
  ];
  const [top] = recommendations(sessions, NOW);
  assert.equal(top.moduleId, 'causal');
  assert.equal(top.kind, 'strengthen');
  assert.ok(top.evidenceBased);
  assert.match(top.reason.en, /Causal Understanding/);
});

test('simulated (unscored) practice never becomes evidence of ability', () => {
  const s = done('analytical', 1);
  s.assessment = {
    simulated: true,
    feedback: 'mock',
    question: 'q',
    nextExercise: 'n',
    patterns: [],
    memoryCandidates: [],
    dimensions: dimensions.map((skill) => ({
      skill,
      score: null,
      evidence: '',
      confidence: 'low',
      strength: '',
      improvement: '',
    })),
  };
  assert.equal(sessionOutcome(s), 'unscored');
  const active = done('causal', 1, { 'Causal Understanding': 4 }, { status: 'active' });
  assert.ok(skillEstimates([active], NOW).every((e) => e.estimate === null));
  assert.ok(skillEstimates([s], NOW).every((e) => e.estimate === null));
});

test('legacy sessions without an evidence log fall back to their final real assessment', () => {
  const s = done('causal', 1);
  s.assessment = {
    simulated: false,
    feedback: 'f',
    question: 'q',
    nextExercise: 'n',
    patterns: [],
    memoryCandidates: [],
    dimensions: dimensions.map((skill) => ({
      skill,
      score: skill === 'Causal Understanding' ? 4 : null,
      evidence: skill === 'Causal Understanding' ? 'x' : '',
      confidence: 'medium',
      strength: '',
      improvement: '',
    })),
  };
  assert.equal(
    skillEstimates([s], NOW).find((e) => e.skill === 'Causal Understanding')!.estimate,
    4,
  );
});

test('the latest revision in a session represents it', () => {
  const s = done('causal', 1);
  s.evidence = [
    { skill: 'Causal Understanding', score: 1, confidence: 'high', at: daysAgo(1) },
    { skill: 'Causal Understanding', score: 3, confidence: 'high', at: daysAgo(1) },
  ];
  const e = skillEstimates([s], NOW).find((x) => x.skill === 'Causal Understanding')!;
  assert.equal(e.estimate, 3);
  assert.equal(e.sessions, 1);
});

test('spaced repetition: success lengthens, lapse resets, unscored is capped', () => {
  const good = reviewSchedule(
    [done('causal', 20, allTargets('causal', 4)), done('causal', 10, allTargets('causal', 4))],
    NOW,
  ).find((s) => s.moduleId === 'causal')!;
  assert.equal(good.box, 2);
  assert.equal(
    good.dueAt,
    new Date(Date.parse(daysAgo(10)) + INTERVALS[2] * 86_400_000).toISOString(),
  );
  assert.equal(good.due, true);
  assert.equal(good.overdueDays, 3);

  const lapsed = reviewSchedule(
    [done('causal', 20, allTargets('causal', 4)), done('causal', 10, allTargets('causal', 1))],
    NOW,
  ).find((s) => s.moduleId === 'causal')!;
  assert.equal(lapsed.box, 0);

  const unscored = reviewSchedule(
    [1, 2, 3, 4, 5].map((n) => done('learning', 40 - n)),
    NOW,
  ).find((s) => s.moduleId === 'learning')!;
  assert.equal(unscored.box, 2);
  assert.equal(unscored.scored, false);
});

test('a due module is recommended for review', () => {
  const sessions = modules.map((m) => done(m.id, m.id === 'learning' ? 30 : 0));
  const [top] = recommendations(sessions, NOW);
  assert.equal(top.moduleId, 'learning');
  assert.equal(top.kind, 'review');
});

test('strong in one context → transfer to a new domain before raising difficulty', () => {
  const others = modules.filter((m) => m.id !== 'practical').map((m) => done(m.id, 0));
  const familiar = [
    done('practical', 2, allTargets('practical', 4)),
    done('practical', 1, allTargets('practical', 4)),
  ];
  const rec = recommendations([...familiar, ...others], NOW, 5).find(
    (r) => r.moduleId === 'practical',
  )!;
  assert.equal(rec.kind, 'transfer');
  assert.notEqual(rec.domain, 'ชีวิตประจำวัน');
  assert.equal(rec.difficulty, 'beginner');

  const acrossContexts = [
    done('practical', 2, allTargets('practical', 4)),
    done('practical', 1, allTargets('practical', 4), { domain: 'ธุรกิจ' }),
  ];
  const next = recommendations([...acrossContexts, ...others], NOW, 5).find(
    (r) => r.moduleId === 'practical',
  )!;
  assert.equal(next.kind, 'advance');
  assert.equal(next.difficulty, 'intermediate');
});

test('learner profile sends aggregates only, never answers or journals', () => {
  const s = done('causal', 1, { 'Causal Understanding': 1 });
  s.messages = [{ role: 'user', phase: 0, text: 'private answer text' }];
  s.reflection = 'private reflection';
  const profile = JSON.stringify(
    learnerProfile([s, done('causal', 2, { 'Causal Understanding': 1 })], 'causal', NOW),
  );
  assert.doesNotMatch(profile, /private/);
  assert.match(profile, /Causal Understanding/);
});
