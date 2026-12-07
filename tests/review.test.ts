import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shiftWeek, weekBounds, weekStartOf, weeklyReview } from '../src/lib/review';
import { weeklyNoteSchema, type Journal, type Session } from '../src/lib/schemas';

// Monday 7 Dec 2026, 10:00 Bangkok.
const NOW = new Date('2026-12-07T03:00:00Z');
const WEEK = '2026-12-07';

function session(completedAt: string, extra: Partial<Session> = {}): Session {
  return {
    id: completedAt,
    moduleId: 'causal',
    duration: 15,
    domain: 'ธุรกิจ',
    difficulty: 'beginner',
    customProblem: '',
    phase: 4,
    status: 'completed',
    createdAt: completedAt,
    completedAt,
    messages: [],
    ...extra,
  };
}
const journal = (createdAt: string, lesson: string): Journal => ({
  id: createdAt,
  createdAt,
  title: 't',
  event: 'e',
  facts: '',
  feelings: '',
  interpretation: '',
  assumptions: '',
  causes: '',
  options: '',
  decision: '',
  outcome: '',
  lesson,
});

test('weeks start on Monday in Bangkok time, not UTC', () => {
  // Sunday 23:30 UTC is already Monday 06:30 in Bangkok.
  assert.equal(weekStartOf(new Date('2026-12-06T23:30:00Z')), '2026-12-07');
  // Monday 00:30 Bangkok is still Sunday in UTC.
  assert.equal(weekStartOf(new Date('2026-12-06T17:30:00Z')), '2026-12-07');
  assert.equal(weekStartOf(new Date('2026-12-06T16:59:00Z')), '2026-11-30');
  assert.equal(weekStartOf(new Date('2026-12-13T16:59:00Z')), '2026-12-07');
  const { start, end } = weekBounds(WEEK);
  assert.equal(new Date(start).toISOString(), '2026-12-06T17:00:00.000Z');
  assert.equal(end - start, 7 * 86_400_000);
  assert.equal(shiftWeek(WEEK, -1), '2026-11-30');
});

test('counts only this week, and compares with the previous week', () => {
  const data = {
    sessions: [
      session('2026-12-07T02:00:00Z'),
      session('2026-12-08T02:00:00Z', { domain: 'การเงิน' }),
      session('2026-12-08T05:00:00Z'),
      session('2026-12-01T02:00:00Z'),
      session('2026-12-14T02:00:00Z'), // next week
      session('2026-12-09T02:00:00Z', { status: 'active', completedAt: undefined }),
    ],
    journals: [
      journal('2026-12-07T05:00:00Z', 'ตรวจหลักฐานก่อนสรุป'),
      journal('2026-11-20T05:00:00Z', 'old'),
    ],
  };
  const r = weeklyReview(data, WEEK, NOW);
  assert.equal(r.completed, 3);
  assert.equal(r.started, 4);
  assert.equal(r.previousCompleted, 1);
  assert.equal(r.practiceDays, 2);
  assert.equal(r.minutes, 45);
  assert.deepEqual(r.domains.sort(), ['การเงิน', 'ธุรกิจ']);
  assert.equal(r.journals, 1);
  assert.equal(r.isCurrentWeek, true);
  assert.ok(r.focus);
});

test('skill changes come only from real evidence, compared with earlier weeks', () => {
  const mk = (at: string, score: number) =>
    session(at, {
      evidence: [{ skill: 'Causal Understanding', score, confidence: 'high', at }],
    });
  const r = weeklyReview(
    {
      sessions: [
        mk('2026-11-20T02:00:00Z', 2),
        mk('2026-11-25T02:00:00Z', 2),
        mk('2026-12-08T02:00:00Z', 4),
      ],
      journals: [],
    },
    WEEK,
    NOW,
  );
  assert.deepEqual(r.skillChanges, [
    { skill: 'Causal Understanding', week: 4, before: 2, delta: 2, observations: 1 },
  ]);
  const unscored = weeklyReview(
    { sessions: [session('2026-12-08T02:00:00Z')], journals: [] },
    WEEK,
    NOW,
  );
  assert.deepEqual(unscored.skillChanges, []);
});

test('revisions and hints are counted from the dialogue', () => {
  const s = session('2026-12-08T02:00:00Z', {
    messages: [
      { role: 'assistant', phase: 0, text: 'q' },
      { role: 'user', phase: 0, text: 'a1' },
      { role: 'assistant', phase: 0, text: 'feedback' },
      { role: 'assistant', phase: 0, text: 'hint' },
      { role: 'user', phase: 0, text: 'a2 revised' },
      { role: 'assistant', phase: 0, text: 'feedback' },
      { role: 'assistant', phase: 1, text: 'principle' },
      { role: 'user', phase: 1, text: 'b1' },
      { role: 'assistant', phase: 1, text: 'feedback' },
    ],
  });
  const r = weeklyReview({ sessions: [s], journals: [] }, WEEK, NOW);
  assert.equal(r.revisions, 1);
  assert.equal(r.hints, 1);
});

test('take-aways collect session reflections and journal lessons in order', () => {
  const r = weeklyReview(
    {
      sessions: [session('2026-12-09T02:00:00Z', { reflection: 'แยกสหสัมพันธ์ออกจากเหตุ' })],
      journals: [
        journal('2026-12-08T02:00:00Z', 'ฟังก่อนตัดสิน'),
        journal('2026-12-10T02:00:00Z', '  '),
      ],
    },
    WEEK,
    NOW,
  );
  assert.deepEqual(
    r.takeaways.map((k) => [k.source, k.text]),
    [
      ['journal', 'ฟังก่อนตัดสิน'],
      ['session', 'แยกสหสัมพันธ์ออกจากเหตุ'],
    ],
  );
});

test('past weeks do not show forward-looking focus, and notes are per week', () => {
  const notes = [{ weekStart: '2026-11-30', note: 'last week', updatedAt: '2026-12-05T00:00:00Z' }];
  const past = weeklyReview({ sessions: [], journals: [], weeklyNotes: notes }, '2026-11-30', NOW);
  assert.equal(past.isCurrentWeek, false);
  assert.equal(past.focus, null);
  assert.deepEqual(past.dueNextWeek, []);
  assert.equal(past.note?.note, 'last week');
  assert.equal(
    weeklyReview({ sessions: [], journals: [], weeklyNotes: notes }, WEEK, NOW).note,
    null,
  );
});

test('weekly note validation requires a Monday and non-empty text', () => {
  assert.equal(weeklyNoteSchema.safeParse({ weekStart: '2026-12-07', note: 'ok' }).success, true);
  assert.equal(weeklyNoteSchema.safeParse({ weekStart: '2026-12-08', note: 'ok' }).success, false);
  assert.equal(weeklyNoteSchema.safeParse({ weekStart: 'monday', note: 'ok' }).success, false);
  assert.equal(weeklyNoteSchema.safeParse({ weekStart: '2026-12-07', note: '   ' }).success, false);
  assert.equal(
    weeklyNoteSchema.safeParse({ weekStart: '2026-12-07', note: 'x'.repeat(5001) }).success,
    false,
  );
});
