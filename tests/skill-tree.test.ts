import { test } from 'node:test';
import assert from 'node:assert/strict';
import { practiceRank, ranks, skillNodes, skillTree } from '../src/lib/skill-tree';
import { moduleSkills } from '../src/lib/adaptive';
import { dimensions, modules } from '../src/lib/content';
import type { Session, Skill } from '../src/lib/schemas';

let seq = 0;
function done(
  scores: Partial<Record<Skill, number>>,
  extra: Partial<Session> = {},
  moduleId = 'causal',
): Session {
  const at = new Date(Date.UTC(2026, 10, 1 + ++seq)).toISOString();
  return {
    id: `s${seq}`,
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
    evidence: Object.entries(scores).map(([skill, score]) => ({
      skill: skill as Skill,
      score: score!,
      confidence: 'high',
      at,
    })),
    ...extra,
  };
}
const CU = 'Causal Understanding';

test('the tree has one branch per path with the skills that path trains', () => {
  const { paths, hasEvidence } = skillTree([]);
  assert.deepEqual(
    paths.map((p) => p.moduleId),
    modules.map((m) => m.id),
  );
  for (const p of paths)
    assert.deepEqual(
      p.skills.map((s) => s.skill),
      moduleSkills[p.moduleId],
    );
  assert.equal(hasEvidence, false);
});

test('one strong answer is not a level: it must be repeated', () => {
  const once = skillNodes([done({ [CU]: 5 })])[CU];
  assert.equal(once.level, 0);
  assert.equal(once.best, 5);
  assert.deepEqual(once.next, {
    level: 1,
    score: 1,
    sessionsNeeded: 1,
    requiresHarder: false,
    domainsNeeded: 0,
  });
  assert.equal(skillNodes([done({ [CU]: 3 }), done({ [CU]: 3 })])[CU].level, 3);
});

test('level 4 needs harder challenges; level 5 needs two domains', () => {
  const beginner = skillNodes([done({ [CU]: 5 }), done({ [CU]: 5 })])[CU];
  assert.equal(beginner.level, 3);
  assert.equal(beginner.next?.requiresHarder, true);

  const harder = { difficulty: 'intermediate' };
  const sameDomain = skillNodes([done({ [CU]: 5 }, harder), done({ [CU]: 5 }, harder)])[CU];
  assert.equal(sameDomain.level, 4);
  assert.equal(sameDomain.next?.domainsNeeded, 1);

  const across = skillNodes([
    done({ [CU]: 5 }, harder),
    done({ [CU]: 5 }, { ...harder, domain: 'การเงิน' }),
  ])[CU];
  assert.equal(across.level, 5);
  assert.equal(across.next, null);
});

test('simulated and unfinished practice never raises a level', () => {
  const active = done({ [CU]: 5 }, { status: 'active' });
  const mock = done({});
  mock.evidence = undefined;
  mock.assessment = {
    simulated: true,
    feedback: 'f',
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
  const nodes = skillNodes([active, active, mock, mock]);
  assert.ok(dimensions.every((d) => nodes[d].level === 0 && nodes[d].observations === 0));
});

test('path mastery is the mean level; floor is the weakest skill', () => {
  const s = { [CU]: 3, 'Evidence Quality': 1, 'Reasoning Depth': 2 };
  const { paths } = skillTree([done(s), done(s)]);
  const causal = paths.find((p) => p.moduleId === 'causal')!;
  assert.equal(causal.mastery, 2);
  assert.equal(causal.floor, 1);
});

test('ranks need breadth and depth of repeated evidence, in order', () => {
  assert.equal(practiceRank(skillNodes([])).current.en, 'Seeker');
  assert.equal(practiceRank(skillNodes([])).next?.en, 'Learner');

  const three = { [CU]: 1, 'Evidence Quality': 1, 'Reasoning Depth': 1 };
  const learner = practiceRank(skillNodes([done(three), done(three)]));
  assert.equal(learner.current.en, 'Learner');
  assert.deepEqual(
    learner.nextRequirements.map((r) => r.met),
    [false],
  );
  assert.match(learner.nextRequirements[0].en, /\(0\/5\)/);

  // Many level-3 skills but no path fully at level 2 → Thinker, not Analyst.
  const five = Object.fromEntries(
    [
      'Causal Understanding',
      'Evidence Quality',
      'Reasoning Depth',
      'Logical Consistency',
      'Ethical Awareness',
    ].map((s) => [s, 3]),
  );
  const thinker = practiceRank(skillNodes([done(five), done(five)]));
  assert.equal(thinker.current.en, 'Thinker');
  assert.equal(thinker.nextRequirements.find((r) => !r.met)?.en.startsWith('Paths'), true);

  const all = Object.fromEntries(dimensions.map((d) => [d, 5]));
  const harder = { difficulty: 'advanced' };
  const sage = practiceRank(
    skillNodes([done(all, harder), done(all, { ...harder, domain: 'การเงิน' })]),
  );
  assert.equal(sage.current.en, 'Sage');
  assert.equal(sage.next, null);
  assert.equal(ranks.length, 7);
});
