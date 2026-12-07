import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addProposals, derivedMemories, memoryContext } from '../src/lib/memory';
import { mockProvider } from '../src/lib/trainer';
import {
  assessmentSchema,
  memorySchema,
  validateEvidence,
  type Memory,
  type Session,
  type UserData,
} from '../src/lib/schemas';

const NOW = new Date('2026-12-07T03:00:00Z');
let seq = 0;
const memory = (extra: Partial<Memory>): Memory => ({
  id: `m${++seq}`,
  category: 'insight',
  text: `note ${seq}`,
  moduleIds: [],
  pinned: false,
  source: 'user',
  status: 'active',
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
  ...extra,
});
const session = (moduleId: string, day: number, reflection: string): Session => {
  const at = new Date(Date.UTC(2026, 10, day)).toISOString();
  return {
    id: `s${moduleId}${day}`,
    moduleId,
    duration: 15,
    domain: 'ธุรกิจ',
    difficulty: 'beginner',
    customProblem: '',
    phase: 4,
    status: 'completed',
    createdAt: at,
    completedAt: at,
    reflection,
    messages: [{ role: 'user', phase: 0, text: 'PRIVATE ANSWER' }],
  };
};
const data = (extra: Partial<UserData> = {}): UserData => ({
  sessions: [],
  journals: [
    {
      id: 'j',
      createdAt: '2026-12-01T00:00:00Z',
      title: 'JOURNAL TITLE',
      event: 'JOURNAL EVENT',
      facts: '',
      feelings: 'JOURNAL FEELINGS',
      interpretation: '',
      assumptions: '',
      causes: '',
      options: '',
      decision: '',
      outcome: '',
      lesson: 'JOURNAL LESSON',
    },
  ],
  ...extra,
});

test('context never contains journals or past answers', () => {
  const ctx = memoryContext(
    data({
      sessions: [session('causal', 1, 'reflection one')],
      memories: [memory({ text: 'อยากแต่งเพลงให้ดีขึ้น', category: 'goal' })],
    }),
    'causal',
    NOW,
  );
  const json = JSON.stringify(ctx);
  assert.doesNotMatch(json, /JOURNAL|PRIVATE ANSWER/);
  assert.match(json, /อยากแต่งเพลง/);
  assert.match(json, /reflection one/);
});

test('switching memory off sends nothing', () => {
  const d = data({
    memories: [memory({ pinned: true })],
    memoryPrefs: { useWithAI: false, hidden: [] },
  });
  assert.equal(memoryContext(d, 'causal', NOW), null);
});

test('retrieval prefers pinned, goals, and memories for this path; skips other paths and pending', () => {
  const d = data({
    memories: [
      memory({ text: 'other path', moduleIds: ['practical'] }),
      memory({ text: 'general' }),
      memory({ text: 'this path', moduleIds: ['causal'] }),
      memory({ text: 'goal', category: 'goal' }),
      memory({ text: 'pinned', pinned: true, moduleIds: ['practical'] }),
      memory({ text: 'pending', status: 'pending', source: 'ai' }),
    ],
  });
  const texts = memoryContext(d, 'causal', NOW)!.memories.map((m) => m.text);
  assert.deepEqual(texts, ['pinned', 'this path', 'goal', 'general']);
});

test('retrieval is bounded in count and characters', () => {
  const many = Array.from({ length: 30 }, (_, i) => memory({ text: `${i}`.padEnd(250, '.') }));
  const ctx = memoryContext(data({ memories: many }), 'causal', NOW)!;
  assert.ok(ctx.memories.length <= 8);
  assert.ok(ctx.memories.reduce((n, m) => n + m.text.length, 0) <= 1500);
});

test('session summaries are the latest three of this path, minus hidden ones', () => {
  const sessions = [1, 2, 3, 4].map((d) => session('causal', d, `r${d}`));
  sessions.push(session('practical', 5, 'other'));
  const ctx = memoryContext(
    data({ sessions, memoryPrefs: { useWithAI: true, hidden: ['session:scausal3'] } }),
    'causal',
    NOW,
  )!;
  assert.deepEqual(
    ctx.recentSessions.map((s) => s.reflection),
    ['r4', 'r2', 'r1'],
  );
});

test('derived memories list recent exercises and active projects', () => {
  const derived = derivedMemories(
    data({
      sessions: [session('causal', 1, 'แยกเหตุออกจากสหสัมพันธ์')],
      projects: [
        {
          id: 'p1',
          title: 'ฝึกแต่งเพลง',
          domain: 'ดนตรี',
          chanda: '',
          sessionsPerWeek: 2,
          minutesPerSession: 30,
          focusAreas: ['a'],
          vimamsa: '',
          status: 'active',
          createdAt: '',
          planUpdatedAt: '',
          logs: [],
        },
      ],
    }),
    NOW,
  );
  assert.deepEqual(
    derived.map((d) => d.key),
    ['session:scausal1', 'project:p1'],
  );
});

test('AI proposals become pending, deduplicated and capped', () => {
  const existing = [memory({ text: 'Already known' })];
  const out = addProposals(
    existing,
    [
      { category: 'mistake', text: 'already known', evidence: 'x' },
      { category: 'question', text: 'New question', evidence: 'y' },
    ],
    '2026-12-07T00:00:00Z',
    () => 'new',
  );
  assert.equal(out.length, 2);
  assert.deepEqual(
    out.map((m) => [m.text, m.status, m.source]),
    [
      ['New question', 'pending', 'ai'],
      ['Already known', 'active', 'user'],
    ],
  );
  let pending: Memory[] = [];
  for (let i = 0; i < 25; i++)
    pending = addProposals(
      pending,
      [{ category: 'insight', text: `p${i}`, evidence: 'e' }],
      `${i}`,
      () => `id${i}`,
    );
  assert.equal(pending.length, 20);
  assert.equal(pending[0].text, 'p24');
});

test('AI may propose only learning memories that quote the answer', async () => {
  const base = await mockProvider.assess(session('causal', 1, ''), 'answer');
  const real = { ...base, simulated: false };
  const answer = 'ฉันมักสรุปเร็วเกินไปจากข้อมูลน้อย';
  assert.doesNotThrow(() =>
    validateEvidence(
      {
        ...real,
        memoryCandidates: [{ category: 'mistake', text: 'ด่วนสรุป', evidence: 'สรุปเร็วเกินไป' }],
      },
      answer,
    ),
  );
  assert.throws(() =>
    validateEvidence(
      { ...real, memoryCandidates: [{ category: 'mistake', text: 'x', evidence: 'invented' }] },
      answer,
    ),
  );
  assert.throws(() =>
    validateEvidence(
      { ...base, memoryCandidates: [{ category: 'mistake', text: 'x', evidence: 'สรุป' }] },
      answer,
    ),
  );
  for (const category of ['personality', 'mental_health', 'goal'])
    assert.equal(
      assessmentSchema.safeParse({
        ...real,
        memoryCandidates: [{ category, text: 'x', evidence: 'สรุป' }],
      }).success,
      false,
    );
  assert.equal(
    assessmentSchema.safeParse({
      ...real,
      memoryCandidates: Array(3).fill({ category: 'insight', text: 'x', evidence: 'สรุป' }),
    }).success,
    false,
  );
});

test('learner memories are validated', () => {
  assert.equal(memorySchema.safeParse({ category: 'goal', text: 'x' }).success, true);
  assert.equal(memorySchema.safeParse({ category: 'goal', text: ' ' }).success, false);
  assert.equal(memorySchema.safeParse({ category: 'goal', text: 'x'.repeat(301) }).success, false);
  assert.equal(memorySchema.safeParse({ category: 'personality', text: 'x' }).success, false);
  assert.equal(
    memorySchema.safeParse({ category: 'goal', text: 'x', moduleIds: ['nope'] }).success,
    false,
  );
});
