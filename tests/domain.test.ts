import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startSchema, journalSchema, validateEvidence, type Session } from '../src/lib/schemas';
import { mockProvider } from '../src/lib/trainer';
const session: Session = {
  id: 'a',
  moduleId: 'analytical',
  duration: 30,
  domain: 'ชีวิตประจำวัน',
  difficulty: 'beginner',
  customProblem: '',
  phase: 2,
  status: 'active',
  createdAt: new Date().toISOString(),
  messages: [],
};
test('start validation rejects unsupported durations/modules and oversized private text', () => {
  assert.equal(startSchema.safeParse({ ...session, duration: 5 }).success, false);
  assert.equal(startSchema.safeParse({ ...session, moduleId: 'unknown' }).success, false);
  assert.equal(
    startSchema.safeParse({ ...session, customProblem: 'x'.repeat(3001) }).success,
    false,
  );
  assert.equal(startSchema.safeParse(session).success, true);
});
test('journal requires a title and an event', () => {
  assert.equal(journalSchema.safeParse({ title: '', event: '' }).success, false);
});
test('mock assessment never assigns skill scores', async () => {
  const result = await mockProvider.assess(session, 'ข้อมูลยอดฟังไม่เพียงพอสำหรับสรุปเรื่องคุณภาพ');
  assert.equal(result.simulated, true);
  assert.equal(result.dimensions.length, 10);
  assert.ok(result.dimensions.every((d) => d.score === null));
  assert.doesNotThrow(() => validateEvidence(result, 'คำตอบ'));
});
test('assessment rejects invented or absent evidence and simulated scores', async () => {
  const result = await mockProvider.assess(session, 'answer');
  result.simulated = false;
  result.dimensions[0].score = 3;
  result.dimensions[0].evidence = 'invented quote';
  assert.throws(() => validateEvidence(result, 'actual answer'));
  result.dimensions[0].evidence = '';
  assert.throws(() => validateEvidence(result, 'actual answer'));
  result.dimensions[0].evidence = 'actual';
  assert.doesNotThrow(() => validateEvidence(result, 'actual answer'));
  result.simulated = true;
  assert.throws(() => validateEvidence(result, 'actual answer'));
});
