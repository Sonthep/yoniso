import { z } from 'zod';
import { dimensions } from './content';
import { patternIds, type PatternId } from './pattern-catalog';
export const startSchema = z.object({
  moduleId: z.enum(['analytical', 'causal', 'learning', 'practical', 'mastery']),
  duration: z.union([z.literal(10), z.literal(15), z.literal(30), z.literal(60)]),
  domain: z.string().min(1).max(100),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  customProblem: z.string().max(3000).default(''),
});
export const journalSchema = z.object({
  title: z.string().trim().min(1).max(200),
  event: z.string().trim().min(1).max(5000),
  facts: z.string().max(5000),
  feelings: z.string().max(3000),
  interpretation: z.string().max(5000),
  assumptions: z.string().max(5000),
  causes: z.string().max(5000),
  options: z.string().max(5000),
  decision: z.string().max(5000),
  outcome: z.string().max(5000),
  lesson: z.string().max(5000),
});
/** Memory categories a learner can write (plan §17). */
export const memoryCategories = [
  'goal',
  'style',
  'preference',
  'concept',
  'mistake',
  'insight',
  'question',
] as const;
/**
 * Categories the AI may *propose*: learning content only, never personality,
 * mental health, values or worth (plan §17). Proposals need learner approval.
 */
export const aiMemoryCategories = ['concept', 'mistake', 'insight', 'question'] as const;
export const assessmentSchema = z.object({
  simulated: z.boolean(),
  feedback: z.string().min(1).max(5000),
  question: z.string().min(1).max(1500),
  dimensions: z
    .array(
      z.object({
        skill: z.enum(dimensions),
        score: z.number().int().min(0).max(5).nullable(),
        evidence: z.string().max(2000),
        confidence: z.enum(['low', 'medium', 'high']),
        strength: z.string().max(1000),
        improvement: z.string().max(1000),
      }),
    )
    .length(10),
  nextExercise: z.string().max(2000),
  /** Up to three reasoning patterns seen in this answer, each quoting it. */
  patterns: z
    .array(
      z.object({
        pattern: z.enum(patternIds),
        evidence: z.string().max(500),
        note: z.string().max(300),
      }),
    )
    .max(3),
  /** Up to two learning memories the AI proposes, each quoting the answer. */
  memoryCandidates: z
    .array(
      z.object({
        category: z.enum(aiMemoryCategories),
        text: z.string().min(1).max(200),
        evidence: z.string().max(500),
      }),
    )
    .max(2),
});
export type Assessment = z.infer<typeof assessmentSchema>;
export type Skill = (typeof dimensions)[number];
export type Confidence = 'low' | 'medium' | 'high';
/** One real (non-simulated) scored observation, kept for every answer. */
export type EvidenceEntry = { skill: Skill; score: number; confidence: Confidence; at: string };
/** Patterns the real AI saw in one assessed answer. */
export type PatternRecord = {
  id: string;
  phase: number;
  /** 1-based count of the learner's answers in this phase at assessment time. */
  attempt: number;
  at: string;
  patterns: { pattern: PatternId; evidence: string; note: string; disputed?: boolean }[];
};
export type Session = {
  id: string;
  moduleId: string;
  duration: number;
  domain: string;
  difficulty: string;
  customProblem: string;
  phase: number;
  status: 'active' | 'completed';
  createdAt: string;
  completedAt?: string;
  reflection?: string;
  messages: { role: 'user' | 'assistant'; text: string; phase: number }[];
  /** Latest assessment, shown in the session view. */
  assessment?: Assessment;
  /** Compact log of every real scored observation in this session (Phase 2). */
  evidence?: EvidenceEntry[];
  /** One record per real assessed answer, even when no pattern was seen. */
  patternLog?: PatternRecord[];
};
export type Journal = z.infer<typeof journalSchema> & { id: string; createdAt: string };
export const weeklyNoteSchema = z.object({
  weekStart: z.iso.date().refine((d) => new Date(`${d}T00:00:00Z`).getUTCDay() === 1, {
    message: 'weekStart must be a Monday',
  }),
  note: z.string().trim().min(1).max(5000),
});
export type WeeklyNote = z.infer<typeof weeklyNoteSchema> & { updatedAt: string };
/**
 * Mastery project (Phase 2): a learner-authored practice plan structured by
 * the four bases of success (อิทธิบาท 4), plus a log of real practice.
 */
export const projectSchema = z.object({
  id: z.uuid().optional(),
  title: z.string().trim().min(1).max(120),
  domain: z.string().trim().min(1).max(100),
  /** ฉันทะ — why this matters to the learner. */
  chanda: z.string().trim().min(1).max(2000),
  /** วิริยะ — a sustainable cadence. */
  sessionsPerWeek: z.number().int().min(1).max(14),
  minutesPerSession: z.number().int().min(5).max(240),
  /** จิตตะ — the sub-skills to give full attention to. */
  focusAreas: z.array(z.string().trim().min(1).max(80)).min(1).max(8),
  /** วิมังสา — how progress will be checked. */
  vimamsa: z.string().trim().min(1).max(2000),
});
export const projectLogSchema = z.object({
  projectId: z.uuid(),
  /** Bangkok calendar date of the practice; defaults to today. */
  date: z.iso.date().optional(),
  minutes: z.number().int().min(1).max(600),
  focusArea: z.string().trim().max(80).default(''),
  did: z.string().trim().min(1).max(2000),
  observation: z.string().trim().max(2000).default(''),
  adjustment: z.string().trim().max(2000).default(''),
});
export type ProjectLog = Omit<z.infer<typeof projectLogSchema>, 'projectId' | 'date'> & {
  id: string;
  at: string;
};
export type Project = Required<Omit<z.infer<typeof projectSchema>, 'id'>> & {
  id: string;
  status: 'active' | 'paused' | 'done';
  createdAt: string;
  planUpdatedAt: string;
  logs: ProjectLog[];
};
export const memorySchema = z.object({
  id: z.uuid().optional(),
  category: z.enum(memoryCategories),
  text: z.string().trim().min(1).max(300),
  moduleIds: z
    .array(z.enum(['analytical', 'causal', 'learning', 'practical', 'mastery']))
    .max(5)
    .default([]),
  pinned: z.boolean().default(false),
});
export type Memory = Omit<z.infer<typeof memorySchema>, 'id'> & {
  id: string;
  source: 'user' | 'ai';
  /** AI proposals stay pending until the learner accepts them. */
  status: 'active' | 'pending';
  /** For AI proposals: the quoted words from the learner's answer. */
  evidence?: string;
  createdAt: string;
  updatedAt: string;
};
export type MemoryPrefs = {
  /** Send approved memories and session summaries to the AI trainer. */
  useWithAI: boolean;
  /** Keys of derived memories the learner chose to hide. */
  hidden: string[];
};
export type UserData = {
  sessions: Session[];
  journals: Journal[];
  /** One learner-written reflection per Bangkok week (Phase 2). */
  weeklyNotes?: WeeklyNote[];
  /** Mastery projects (Phase 2). */
  projects?: Project[];
  /** Long-term learning memory (Phase 2). */
  memories?: Memory[];
  memoryPrefs?: MemoryPrefs;
};
export function validateEvidence(raw: unknown, answer: string): Assessment {
  const parsed = assessmentSchema.parse(raw);
  for (const p of parsed.patterns) {
    if (parsed.simulated) throw new Error('Mock assessment cannot detect patterns');
    if (!p.evidence.trim() || !answer.includes(p.evidence))
      throw new Error('Patterns must quote the user answer');
  }
  for (const c of parsed.memoryCandidates) {
    if (parsed.simulated) throw new Error('Mock assessment cannot propose memories');
    if (!c.evidence.trim() || !answer.includes(c.evidence))
      throw new Error('Memory candidates must quote the user answer');
  }
  for (const d of parsed.dimensions) {
    if (d.score !== null && (!d.evidence.trim() || !answer.includes(d.evidence)))
      throw new Error('Assessment evidence must quote the user answer');
    if (parsed.simulated && d.score !== null)
      throw new Error('Mock assessment cannot assign scores');
  }
  return parsed;
}
