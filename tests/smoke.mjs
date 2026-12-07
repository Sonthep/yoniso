import assert from 'node:assert/strict';
const origin = process.env.TEST_ORIGIN || 'http://127.0.0.1:3000';
const moduleIds = ['analytical', 'causal', 'learning', 'practical', 'mastery'];
let checks = 0;
const cookies = [];
async function call(
  cookie,
  action,
  input = {},
  expected = 200,
  path = '/api/app',
  requestOrigin = origin,
) {
  const response = await fetch(origin + path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: requestOrigin,
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: JSON.stringify({ action, ...input }),
  });
  const data = await response.json();
  assert.equal(response.status, expected, `${action}: ${JSON.stringify(data)}`);
  checks++;
  return { data, response };
}
async function read(cookie) {
  const response = await fetch(origin + '/api/app', { headers: { Cookie: cookie } });
  assert.equal(response.status, 200);
  return response.json();
}
try {
  const unauth = await fetch(origin + '/api/app');
  assert.equal(unauth.status, 401);
  checks++;
  await call('', 'demo', {}, 403, '/api/auth', 'https://other.example');
  let firstId;
  for (const moduleId of moduleIds) {
    const auth = await call('', 'demo', {}, 200, '/api/auth');
    const cookie = auth.response.headers.get('set-cookie').split(';')[0];
    cookies.push(cookie);
    assert.match(auth.response.headers.get('set-cookie'), /HttpOnly/i);
    checks++;
    const initial = await read(cookie);
    assert.equal(initial.sessions.length, 0);
    checks++;
    if (firstId)
      await call(
        cookie,
        'answer',
        { id: firstId, answer: 'This answer must not access another learner.' },
        404,
      );
    const { data: s } = await call(cookie, 'start', {
      moduleId,
      duration: 10,
      domain: 'ชีวิตประจำวัน',
      difficulty: 'beginner',
      customProblem: '',
    });
    firstId ??= s.id;
    await call(cookie, 'advance', { id: s.id }, 400);
    await call(cookie, 'hint', { id: s.id }, 400);
    for (let phase = 0; phase < 5; phase++) {
      const { data: answer } = await call(cookie, 'answer', {
        id: s.id,
        answer: `ขั้นตอน ${phase}: ฉันคิดว่าข้อมูลยังไม่พอ ต้องตรวจสอบสมมติฐานและหลักฐานจากหลายแหล่งก่อนสรุป`,
      });
      assert.equal(answer.assessment.simulated, true);
      assert.ok(answer.assessment.dimensions.every((d) => d.score === null));
      checks++;
      if (phase === 0) await call(cookie, 'hint', { id: s.id });
      const { data: next } = await call(cookie, 'advance', {
        id: s.id,
        reflection: 'ฉันจะตรวจสอบหลักฐานและพิจารณาทางเลือกก่อนสรุปในชีวิตจริง',
      });
      assert.equal(next.phase, Math.min(phase + 1, 4));
      checks++;
    }
    const persisted = await read(cookie);
    assert.equal(persisted.sessions[0].status, 'completed');
    assert.equal(persisted.sessions[0].messages.filter((m) => m.role === 'user').length, 5);
    checks++;
    await call(cookie, 'answer', { id: s.id, answer: 'Cannot change completed practice' }, 409);
  }
  const cookie = cookies[0];
  const input = {
    title: 'Synthetic smoke reflection',
    event: 'Test event',
    facts: 'Known facts',
    feelings: '',
    interpretation: '',
    assumptions: '',
    causes: '',
    options: '',
    decision: '',
    outcome: '',
    lesson: 'Learned to check evidence',
  };
  const { data: entry } = await call(cookie, 'journal', input);
  assert.equal((await read(cookie)).journals[0].title, input.title);
  checks++;
  assert.equal((await read(cookies[1])).journals.length, 0);
  checks++;
  await call(cookie, 'deleteJournal', { id: entry.id });
  assert.equal((await read(cookie)).journals.length, 0);
  checks++;
  const monday = (() => {
    const local = new Date(Date.now() + 7 * 3_600_000);
    local.setUTCDate(local.getUTCDate() - ((local.getUTCDay() + 6) % 7));
    return local.toISOString().slice(0, 10);
  })();
  await call(cookie, 'weeklyNote', { weekStart: monday, note: 'First weekly reflection' });
  await call(cookie, 'weeklyNote', { weekStart: monday, note: 'Revised weekly reflection' });
  const notes = (await read(cookie)).weeklyNotes;
  assert.equal(notes.length, 1);
  assert.equal(notes[0].note, 'Revised weekly reflection');
  checks++;
  assert.equal((await read(cookies[1])).weeklyNotes, undefined);
  checks++;
  await call(cookie, 'weeklyNote', { weekStart: '2026-12-08', note: 'Not a Monday' }, 400);
  await call(cookie, 'weeklyNote', { weekStart: monday, note: '   ' }, 400);
  // Mastery projects use another module's identity: cookies[0] has spent most
  // of its 30 writes/minute, and a new identity would exceed the auth limit
  // (10/minute per IP, already used by 5 sign-ins + 5 sign-outs).
  const owner = cookies[3];
  const plan = {
    title: 'Synthetic songwriting',
    domain: 'ดนตรีและการแต่งเพลง',
    chanda: 'Tell stories through songs',
    sessionsPerWeek: 3,
    minutesPerSession: 30,
    focusAreas: ['Melody', 'Lyrics'],
    vimamsa: 'Record weekly and compare',
  };
  const { data: project } = await call(owner, 'projectSave', plan);
  assert.equal(project.status, 'active');
  checks++;
  const { data: logged } = await call(owner, 'projectLog', {
    projectId: project.id,
    minutes: 25,
    focusArea: 'Melody',
    did: 'Wrote two melodies',
    observation: 'Second one flows better',
  });
  assert.equal(logged.logs.length, 1);
  checks++;
  await call(
    owner,
    'projectLog',
    { projectId: project.id, minutes: 10, focusArea: 'Drums', did: 'x' },
    400,
  );
  await call(
    owner,
    'projectLog',
    { projectId: project.id, minutes: 10, date: '2099-01-01', did: 'x' },
    400,
  );
  await call(
    cookies[1],
    'projectLog',
    { projectId: project.id, minutes: 10, did: 'intrusion' },
    404,
  );
  await call(cookies[1], 'projectDelete', { projectId: project.id }, 404);
  const { data: revised } = await call(owner, 'projectSave', {
    ...plan,
    id: project.id,
    sessionsPerWeek: 2,
  });
  assert.equal(revised.sessionsPerWeek, 2);
  assert.equal(revised.logs.length, 1);
  checks++;
  await call(owner, 'projectStatus', { projectId: project.id, status: 'paused' });
  await call(owner, 'projectStatus', { projectId: project.id, status: 'archived' }, 400);
  await call(owner, 'projectDeleteLog', { projectId: project.id, logId: logged.logs[0].id });
  assert.equal((await read(owner)).projects[0].logs.length, 0);
  checks++;
  await call(owner, 'projectDelete', { projectId: project.id });
  assert.equal((await read(owner)).projects.length, 0);
  checks++;
  await call(owner, 'projectSave', { ...plan, focusAreas: [] }, 400);
  // Learning memory, on another identity with write budget left.
  const learner = cookies[2];
  const { data: goal } = await call(learner, 'memorySave', {
    category: 'goal',
    text: 'Write songs that tell honest stories',
    moduleIds: ['mastery'],
  });
  assert.equal(goal.source, 'user');
  checks++;
  const { data: edited } = await call(learner, 'memorySave', {
    id: goal.id,
    category: 'goal',
    text: 'Write honest story songs',
    pinned: true,
  });
  assert.equal(edited.pinned, true);
  checks++;
  await call(cookies[1], 'memoryDelete', { id: goal.id });
  assert.equal((await read(learner)).memories.length, 1);
  checks++;
  await call(learner, 'memorySave', { category: 'personality', text: 'x' }, 400);
  await call(learner, 'memoryReview', { id: goal.id, decision: 'accept' }, 404);
  const { data: prefs } = await call(learner, 'memoryPrefs', {
    useWithAI: false,
    hide: 'session:x',
  });
  assert.deepEqual(prefs, { useWithAI: false, hidden: ['session:x'] });
  checks++;
  await call(learner, 'memoryDelete', { id: goal.id });
  assert.equal((await read(learner)).memories.length, 0);
  checks++;
  // Thinking patterns: mock AI records none, and disputes need a real record.
  const learnerSession = (await read(learner)).sessions[0];
  assert.equal(learnerSession.patternLog, undefined);
  checks++;
  await call(
    learner,
    'patternDispute',
    {
      id: learnerSession.id,
      recordId: '00000000-0000-4000-8000-000000000000',
      pattern: 'hasty_generalization',
      disputed: true,
    },
    404,
  );
  await call(cookie, 'start', { moduleId: 'invalid', duration: 10 }, 400);
  await call(cookie, 'deleteData', { confirm: 'wrong' }, 400);
  console.log(
    `PASS: ${checks} HTTP assertions; five complete modules, persistence, identity isolation, CSRF, workflow guards, journal, weekly notes, mastery projects, learning memory, thinking patterns and unscored mock feedback.`,
  );
} finally {
  for (const cookie of cookies) {
    await call(cookie, 'deleteData', { confirm: 'DELETE' });
    await call(cookie, 'signout', {}, 200, '/api/auth');
  }
}
