import { z } from 'zod';
import { dimensions } from './content';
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
});
export type Assessment = z.infer<typeof assessmentSchema>;
export type Skill = (typeof dimensions)[number];
export type Confidence = 'low' | 'medium' | 'high';
/** One real (non-simulated) scored observation, kept for every answer. */
export type EvidenceEntry = { skill: Skill; score: number; confidence: Confidence; at: string };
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
};
export type Journal = z.infer<typeof journalSchema> & { id: string; createdAt: string };
export const weeklyNoteSchema = z.object({
  weekStart: z.iso.date().refine((d) => new Date(`${d}T00:00:00Z`).getUTCDay() === 1, {
    message: 'weekStart must be a Monday',
  }),
  note: z.string().trim().min(1).max(5000),
});
export type WeeklyNote = z.infer<typeof weeklyNoteSchema> & { updatedAt: string };
export type UserData = {
  sessions: Session[];
  journals: Journal[];
  /** One learner-written reflection per Bangkok week (Phase 2). */
  weeklyNotes?: WeeklyNote[];
};
export function validateEvidence(raw: unknown, answer: string): Assessment {
  const parsed = assessmentSchema.parse(raw);
  for (const d of parsed.dimensions) {
    if (d.score !== null && (!d.evidence.trim() || !answer.includes(d.evidence)))
      throw new Error('Assessment evidence must quote the user answer');
    if (parsed.simulated && d.score !== null)
      throw new Error('Mock assessment cannot assign scores');
  }
  return parsed;
}
