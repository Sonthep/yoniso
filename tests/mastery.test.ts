import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bangkokDate, bangkokNoon, projectInsights, projectProblem } from '../src/lib/mastery';
import { projectLogSchema, projectSchema, type Project, type ProjectLog } from '../src/lib/schemas';

// Monday 7 Dec 2026, 10:00 Bangkok.
const NOW = new Date('2026-12-07T03:00:00Z');
const day = (n: number) => new Date(NOW.getTime() - n * 86_400_000).toISOString();
let seq = 0;
const log = (daysAgo: number, extra: Partial<ProjectLog> = {}): ProjectLog => ({
  id: `l${++seq}`,
  at: day(daysAgo),
  minutes: 30,
  focusArea: '',
  did: 'practised',
  observation: '',
  adjustment: '',
  ...extra,
});
function project(logs: ProjectLog[], extra: Partial<Project> = {}): Project {
  return {
    id: 'p',
    title: 'ฝึกแต่งเพลง',
    domain: 'ดนตรีและการแต่งเพลง',
    chanda: 'อยากเล่าเรื่องผ่านเพลง',
    sessionsPerWeek: 2,
    minutesPerSession: 30,
    focusAreas: ['ทำนอง', 'คอร์ด', 'เนื้อเพลง'],
    vimamsa: 'อัดเสียงทุกสัปดาห์แล้วเทียบ',
    status: 'active',
    createdAt: day(40),
    planUpdatedAt: day(40),
    logs,
    ...extra,
  };
}
const pillars = (p: Project) => projectInsights(p, NOW).nudges.map((n) => n.pillar);

test('plan validation follows the four bases and sensible limits', () => {
  const ok = {
    title: 'x',
    domain: 'ดนตรี',
    chanda: 'why',
    sessionsPerWeek: 3,
    minutesPerSession: 30,
    focusAreas: ['a'],
    vimamsa: 'how',
  };
  assert.equal(projectSchema.safeParse(ok).success, true);
  assert.equal(projectSchema.safeParse({ ...ok, focusAreas: [] }).success, false);
  assert.equal(projectSchema.safeParse({ ...ok, focusAreas: Array(9).fill('a') }).success, false);
  assert.equal(projectSchema.safeParse({ ...ok, sessionsPerWeek: 0 }).success, false);
  assert.equal(projectSchema.safeParse({ ...ok, minutesPerSession: 241 }).success, false);
  assert.equal(projectSchema.safeParse({ ...ok, chanda: '  ' }).success, false);
  assert.equal(
    projectLogSchema.safeParse({ projectId: crypto.randomUUID(), minutes: 0, did: 'x' }).success,
    false,
  );
});

test('this week and the last four full weeks are counted against the cadence', () => {
  // Weeks start Mon 30 Nov, 23 Nov, 16 Nov, 9 Nov (Bangkok).
  const p = project([
    log(0), // this week
    log(2),
    log(3), // week of 30 Nov: 2 → met
    log(9), // week of 23 Nov: 1 → not met
    log(16),
    log(17),
    log(18), // week of 16 Nov: 3 → met
  ]);
  const ins = projectInsights(p, NOW);
  assert.deepEqual(ins.thisWeek, {
    sessions: 1,
    minutes: 30,
    targetSessions: 2,
    targetMinutes: 60,
  });
  assert.deepEqual(
    ins.weeks.map((w) => [w.weekStart, w.sessions, w.met]),
    [
      ['2026-11-09', 0, false],
      ['2026-11-16', 3, true],
      ['2026-11-23', 1, false],
      ['2026-11-30', 2, true],
    ],
  );
  assert.equal(ins.weeksMet, 2);
  assert.ok(!pillars(p).includes('viriya')); // half is not "fewer than half"
});

test('weeks before the project existed are not counted as missed', () => {
  const p = project([], { createdAt: day(3), planUpdatedAt: day(3) });
  assert.equal(projectInsights(p, NOW).weeks.length, 1);
  assert.deepEqual(pillars(p), []);
});

test('chanda: a lapse of two weeks suggests reconnecting with why', () => {
  assert.ok(pillars(project([log(15)])).includes('chanda'));
  assert.ok(!pillars(project([log(13)])).includes('chanda'));
  assert.ok(pillars(project([], { createdAt: day(8) })).includes('chanda'));
});

test('viriya: missing the cadence in most weeks suggests a smaller target', () => {
  assert.ok(pillars(project([log(9)])).includes('viriya'));
});

test('citta: names focus areas without attention in four weeks', () => {
  const p = project([
    log(1, { focusArea: 'ทำนอง' }),
    log(2, { focusArea: 'ทำนอง' }),
    log(3, { focusArea: 'คอร์ด' }),
  ]);
  const ins = projectInsights(p, NOW);
  assert.deepEqual(ins.neglected, ['เนื้อเพลง']);
  assert.match(ins.nudges.find((n) => n.pillar === 'citta')!.th, /เนื้อเพลง/);
});

test('vimamsa: unobserved practice and an old plan prompt investigation', () => {
  const unobserved = project([log(1), log(2), log(3)]);
  assert.ok(pillars(unobserved).includes('vimamsa'));
  const observed = project([1, 2, 3].map((d) => log(d, { observation: 'วัดได้' })));
  assert.ok(!pillars(observed).includes('vimamsa'));

  const due = project([1, 2, 3, 4].map((d) => log(d, { observation: 'x' })));
  assert.equal(projectInsights(due, NOW).reviewDue, true);
  const fresh = project(
    [1, 2, 3, 4].map((d) => log(d, { observation: 'x' })),
    {
      planUpdatedAt: day(5),
    },
  );
  assert.equal(projectInsights(fresh, NOW).reviewDue, false);
});

test('paused and completed projects get no nudges', () => {
  assert.deepEqual(pillars(project([log(30)], { status: 'paused' })), []);
  assert.deepEqual(pillars(project([log(30)], { status: 'done' })), []);
});

test('practice prompt carries the plan and latest observation, capped', () => {
  const text = projectProblem(project([log(1, { observation: 'ทำนองซ้ำเกินไป' })]));
  assert.match(text, /ฉันทะ.*อยากเล่าเรื่อง/);
  assert.match(text, /ทำนองซ้ำเกินไป/);
  const long = projectProblem(project([], { chanda: 'x'.repeat(5000) }));
  assert.ok(long.length <= 3000);
});

test('Bangkok dates convert to noon local time', () => {
  assert.equal(bangkokNoon('2026-12-07'), '2026-12-07T05:00:00.000Z');
  assert.equal(bangkokDate(new Date('2026-12-06T17:30:00Z')), '2026-12-07');
});
