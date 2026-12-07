/**
 * Long-term learning memory (Phase 2, plan §17).
 *
 * Layers:
 *  1. Short-term session context — the recent dialogue (trainer.ts).
 *  2. Session summaries — derived from completed sessions (no extra storage).
 *  3. Structured learner profile — aggregates from the adaptive engine.
 *  4. Long-term memories — learner-written notes and AI proposals the learner
 *     accepted. (Semantic/vector retrieval is deferred; retrieval here is by
 *     category, module relevance, pinning and recency.)
 *
 * The learner can see, edit, hide and delete everything, preview exactly what
 * would be sent, and switch sending off. Journals are never sent. Only a small,
 * relevant selection is sent per request to limit tokens.
 */
import { learnerProfile, skillEstimates, type Skill } from './adaptive';
import { getModule } from './content';
import { patternCatalog } from './pattern-catalog';
import { recurringPatterns } from './patterns';
import type { Memory, MemoryPrefs, UserData } from './schemas';

export const MAX_MEMORIES = 200;
export const MAX_PENDING = 20;
const CONTEXT_ITEMS = 8;
const CONTEXT_CHARS = 1500;
const RECENT_SESSIONS = 3;
const DAY = 86_400_000;

export const defaultPrefs: MemoryPrefs = { useWithAI: true, hidden: [] };
export const prefsOf = (data: Pick<UserData, 'memoryPrefs'>) => data.memoryPrefs ?? defaultPrefs;

export type DerivedKind = 'demonstrated' | 'weak' | 'pattern' | 'exercise' | 'project';
export type DerivedMemory = { key: string; kind: DerivedKind; th: string; en: string };

/** Memories the system derives from records. Read-only; the learner can hide them. */
export function derivedMemories(data: UserData, now = new Date()): DerivedMemory[] {
  const out: DerivedMemory[] = [];
  for (const s of skillEstimates(data.sessions, now)) {
    if (s.strong)
      out.push({
        key: `skill-strong:${s.skill}`,
        kind: 'demonstrated',
        th: `ทำได้ดีอย่างสม่ำเสมอ: ${s.skill} (ประมาณ ${s.estimate}/5 จาก ${s.sessions} บทฝึก)`,
        en: `Consistently strong: ${s.skill} (about ${s.estimate}/5 over ${s.sessions} sessions)`,
      });
    if (s.weak)
      out.push({
        key: `skill-weak:${s.skill}`,
        kind: 'weak',
        th: `ยังพัฒนาได้: ${s.skill} (ประมาณ ${s.estimate}/5 จาก ${s.sessions} บทฝึก)`,
        en: `Still developing: ${s.skill} (about ${s.estimate}/5 over ${s.sessions} sessions)`,
      });
  }
  for (const p of recurringPatterns(data.sessions, now)) {
    const info = patternCatalog[p.pattern];
    out.push({
      key: `pattern:${p.pattern}`,
      kind: 'pattern',
      th: `รูปแบบที่พบซ้ำ: ${info.th} (${p.sessions} บทฝึก)`,
      en: `Recurring pattern: ${info.en} (${p.sessions} sessions)`,
    });
  }
  const completed = data.sessions
    .filter((s) => s.status === 'completed' && s.completedAt)
    .sort((a, b) => b.completedAt!.localeCompare(a.completedAt!))
    .slice(0, 5);
  for (const s of completed) {
    const m = getModule(s.moduleId);
    const note = s.reflection ? ` — “${s.reflection.slice(0, 120)}”` : '';
    out.push({
      key: `session:${s.id}`,
      kind: 'exercise',
      th: `ฝึก${m.name} · ${s.domain}${note}`,
      en: `Practised ${m.en} · ${s.domain}${note}`,
    });
  }
  for (const p of (data.projects ?? []).filter((x) => x.status === 'active'))
    out.push({
      key: `project:${p.id}`,
      kind: 'project',
      th: `โครงการฝึกฝน: ${p.title} (${p.domain})`,
      en: `Mastery project: ${p.title} (${p.domain})`,
    });
  return out;
}

function relevance(m: Memory, moduleId: string, now: Date) {
  let score = 0;
  if (m.pinned) score += 100;
  if (m.category === 'goal' || m.category === 'style' || m.category === 'preference') score += 30;
  if (m.moduleIds.includes(moduleId as Memory['moduleIds'][number])) score += 40;
  else if (!m.moduleIds.length) score += 10;
  else score -= 20; // tagged for other paths
  if (now.getTime() - Date.parse(m.updatedAt) < 30 * DAY) score += 10;
  return score;
}

/**
 * The learner context sent with an AI request for a session in `moduleId`, or
 * null when the learner has switched memory off.
 */
export function memoryContext(data: UserData, moduleId: string, now = new Date()) {
  const prefs = prefsOf(data);
  if (!prefs.useWithAI) return null;
  const hidden = new Set(prefs.hidden);

  const ranked = (data.memories ?? [])
    .filter((m) => m.status === 'active')
    .map((m) => ({ m, score: relevance(m, moduleId, now) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || b.m.updatedAt.localeCompare(a.m.updatedAt));
  const memories: { category: Memory['category']; text: string }[] = [];
  let chars = 0;
  for (const { m } of ranked) {
    if (memories.length >= CONTEXT_ITEMS || chars + m.text.length > CONTEXT_CHARS) break;
    memories.push({ category: m.category, text: m.text });
    chars += m.text.length;
  }

  const recentSessions = data.sessions
    .filter(
      (s) =>
        s.status === 'completed' &&
        s.completedAt &&
        s.moduleId === moduleId &&
        !hidden.has(`session:${s.id}`),
    )
    .sort((a, b) => b.completedAt!.localeCompare(a.completedAt!))
    .slice(0, RECENT_SESSIONS)
    .map((s) => ({
      date: s.completedAt!.slice(0, 10),
      domain: s.domain,
      difficulty: s.difficulty,
      reflection: s.reflection?.slice(0, 200) ?? '',
    }));

  const profile = learnerProfile(data.sessions, moduleId, now);
  const notHidden = (prefix: string, skill: Skill) => !hidden.has(`${prefix}:${skill}`);
  return {
    profile: {
      ...profile,
      weakSkills: profile.weakSkills.filter((s) => notHidden('skill-weak', s.skill)),
      strongSkills: profile.strongSkills.filter((s) => notHidden('skill-strong', s)),
      recurringPatterns: profile.recurringPatterns.filter(
        (p) => !hidden.has(`pattern:${p.pattern}`),
      ),
    },
    memories,
    recentSessions,
    activeProjects: (data.projects ?? [])
      .filter((p) => p.status === 'active' && !hidden.has(`project:${p.id}`))
      .slice(0, 3)
      .map((p) => p.title),
  };
}
export type LearnerContext = NonNullable<ReturnType<typeof memoryContext>>;

/** Add AI proposals as pending memories, skipping duplicates; keep the newest. */
export function addProposals(
  memories: Memory[],
  proposals: { category: Memory['category']; text: string; evidence: string }[],
  now: string,
  newId: () => string,
): Memory[] {
  const seen = new Set(memories.map((m) => m.text.trim().toLowerCase()));
  const added: Memory[] = proposals
    .filter((p) => !seen.has(p.text.trim().toLowerCase()))
    .map((p) => ({
      id: newId(),
      category: p.category,
      text: p.text.trim(),
      moduleIds: [],
      pinned: false,
      source: 'ai',
      status: 'pending',
      evidence: p.evidence,
      createdAt: now,
      updatedAt: now,
    }));
  const all = [...added, ...memories];
  const pending = all.filter((m) => m.status === 'pending').slice(0, MAX_PENDING);
  const active = all.filter((m) => m.status === 'active');
  return [...pending, ...active];
}
