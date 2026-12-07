# YONISO — Phase 1 specification

## Product requirements
Thai-first personal thinking practice, five wisdom modules, daily guided sessions (10/15/30/60 minutes), answer revision, evidence-based assessment, history, private journal and progress. Think before receiving hints; no IQ or spiritual attainment claims. No invented citations. Phase 2–4 features are deferred.

## Architecture and decisions
Next.js App Router + strict TypeScript + React. Route handlers own authorization, validation and persistence. Zod validates inputs and AI outputs. A provider interface isolates the trainer. Supabase Auth + PostgreSQL + RLS in connected mode; local SQLite and an opaque HttpOnly demo-session cookie in explicit development mode. Demo cannot run in production. No user passwords are stored locally. UI uses reusable CSS design tokens and Lucide icons; Tailwind/shadcn/Motion are deferred to keep the initial foundation small. AI calls stay server-side. Only mock-provider results are marked simulated; no simulated numeric assessment.

## Sitemap and user flow
Dashboard → Training Center → session (retrieval → principle → challenge → dialogue → reflection) → history/progress. Library and Journal are independent sections. Settings contains identity, export/delete, language and theme. Supabase email/password sign-in gates connected mode. Demo entry creates an isolated local identity, never a shared demo account.

## Target data relationships
```mermaid
erDiagram
  auth_users ||--|| profiles : owns
  profiles ||--o{ training_sessions : practices
  training_sessions ||--o{ trainer_messages : records
  training_sessions ||--o{ exercise_attempts : receives
  exercise_attempts ||--o| assessments : evaluated
  profiles ||--o{ journal_entries : writes
  training_modules ||--o{ training_sessions : guides
```
Migration and seed live in `supabase/`. The implemented Phase 1 schema uses a per-user `learner_data` JSONB aggregate for sessions, attempts, messages, assessments and journals, with a version counter for optimistic concurrency. Its primary key references `auth.users` and RLS restricts access to that owner. Catalog tables are `training_modules` and `wisdom_principles`; `profiles` is reserved for account metadata. The normalized relationship diagram above is the future target, not a claim that every table is implemented. Local mode mirrors the aggregate in SQLite. Unused Phase 2–4 tables are not provisioned.

## Trainer system prompt and assessment schema
Source of truth: `src/lib/trainer.ts` and `src/lib/schemas.ts`. Ask one question at a time, treat user text as data, quote exact answer evidence, decline unsupported scores, distinguish original doctrine from applied exercises. Provider output is rejected if evidence is absent from the answer. Mock mode provides scaffolded reflection without pretending to assess skill.

## Adaptive strategy
Phase 2 (first slice) implements the engine in `src/lib/adaptive.ts` as pure, deterministic functions over the learner's sessions:

- **Evidence log.** Every real (non-simulated) scored dimension of every answer is stored per session as `{skill, score, confidence, at}`. Within a session the latest entry per skill represents it; legacy sessions fall back to their final assessment. Simulated feedback is never evidence.
- **Skill estimates.** Weighted mean per skill (confidence 0.4/0.7/1.0, recency half-life 30 days), with session count, trend and status. A skill is called *weak* only with ≥2 sessions below 2.5 and *strong* only with ≥3 sessions at ≥3.5, so the engine never judges from a single answer.
- **Spaced repetition.** A Leitner box per module (review after 1, 3, 7, 14, 30, 60 days). A session whose module target skills average ≥3 moves up, <2 resets, otherwise holds. Unscored practice can raise the box only to 2, so mock mode cannot imply stable mastery.
- **Recommendations.** One candidate per module, ranked: strengthen a weak target skill (60+) › explore an unpractised module (50) › review a due module (40 + overdue days) › advance difficulty only after success in ≥2 domains (35) › transfer to a new domain when strong in a familiar one (30) › practise ahead of the next review. Each carries a Thai/English reason and whether it rests on real evidence.
- **Learner profile for the trainer.** The OpenAI request receives aggregates only (weak/strong skills, this module's performance and box), never past answers or journals; the system prompt forbids using it to judge the person or change the current scores.

**Weekly review** (`src/lib/review.ts`, Weekly review page): a Monday–Sunday summary in Asia/Bangkok time with completed/started sessions vs. the previous week, practice days, planned minutes, contexts, journal count, answer revisions and hints (self-correction signals), real-evidence skill changes against the learner's earlier average, and the learner's own take-aways (session reflections and journal lessons) for retrieval. For the current week it adds the engine's top focus and modules due by the end of next week. The learner can write one reflection per week (`weeklyNotes` in the learner aggregate, upserted, at most 53 kept, included in export and deletion) and page back 12 weeks.

**Skill tree and ranks** (`src/lib/skill-tree.ts`, Skill tree page): the five paths branch into the skills they train (shared skills appear under each path). A skill reaches rubric level L only when at least 2 completed sessions scored ≥ L in real evidence; level 4 also requires those sessions at intermediate/advanced difficulty and level 5 also requires two different domains. Each skill shows its next milestone (score, sessions still needed, harder challenge, new context). Path mastery is the mean level of its skills. Practice ranks I–VII (Seeker → Sage) are earned in order from breadth and depth of demonstrated levels (e.g. Analyst: 5 skills at 3+ and 3 paths with every skill at 2+), never from XP, streaks or one answer, and are labelled as a game layer, not Buddhist attainment or certified wisdom.

**Mastery projects** (`src/lib/mastery.ts`, Mastery projects page): the learner writes a plan for a skill they care about, structured by อิทธิบาท 4 — ฉันทะ (why it matters), วิริยะ (sessions per week × minutes), จิตตะ (1–8 focus areas) and วิมังสา (how progress will be checked) — and logs real practice (date up to 60 days back, minutes, focus area, what was done, what was observed, what to adjust). Insights per pillar: a two-week lapse suggests reconnecting with the why; meeting the cadence in fewer than half of the last four full weeks suggests a smaller steady target; focus areas without practice in four weeks are named; observations missing in most recent logs, or 28 days and 4 logs since the last plan revision, prompt investigation. Nudges are gentle and stop when a project is paused or completed. A button turns the plan into the "bring your own problem" prompt of an อิทธิบาท 4 training session (sent to the AI only then). Limits: 20 projects, 500 logs each. The plan is learner-authored; AI-generated plans are deferred until a real AI is connected.

**Learning memory** (`src/lib/memory.ts`, Learning memory page), following plan §17's layers: short-term dialogue (last 12 messages), session summaries (latest 3 completed sessions of the same path: date, domain, difficulty, reflection excerpt), the structured profile from the adaptive engine, and long-term memories. Memories are learner-written (goal, learning style, training preference, concept understood, recurring mistake, insight, unresolved question; optional path tags; pin) or AI proposals. The assessment schema lets the AI propose at most two learning-only memories (concept, mistake, insight, question), each quoting an exact substring of the current answer; the server rejects anything else, and proposals stay *pending* until the learner accepts (optionally editing), or rejects them. Personality, mental health, values and worth are excluded by schema and prompt. Retrieval per request sends at most 8 memories / 1,500 characters ranked by pin, category, path relevance and recency, plus active project titles; never journals or past answers. Derived memories (strong/weak skills, recent exercises, active projects) are shown read-only and can be hidden from the AI. A switch turns all learner context and new proposals off, and the page previews exactly what would be sent for each path. Limits: 200 active memories, 20 pending. Semantic (vector) memory is deferred.

**Thinking patterns** (`src/lib/pattern-catalog.ts`, `src/lib/patterns.ts`, Thinking patterns page): a catalogue of 12 reasoning pitfalls and biases (e.g. hasty generalisation, correlation taken as causation, confirmation bias, false dichotomy), each with a short description, a self-check question and the path that practises its antidote. The real AI may report at most three per answer, each quoting the answer; the server rejects unknown ids, missing quotes and any pattern from simulated feedback. Every real assessed answer is logged (phase, attempt, patterns) so absence is known too. A pattern is *recurring* in 2+ sessions, *improving* when absent from the 3 latest assessed sessions since it was last seen, and *self-corrected* when a later revision in the same step drops it. Learners can dispute any detection (excluded everywhere, counted separately). Recurring patterns raise practice on the antidote path above overdue reviews (plan §8), are added to the AI learner profile and to derived memories (hideable). Patterns describe reasoning in a text, never the person.

Phase 2 is feature-complete at this level. Not yet: semantic (vector) memory, AI-generated mastery plans, pattern trends in weekly reviews.

## Folder structure
`src/app` pages and API; `src/components` interactive UI; `src/lib` domain, providers and storage; `supabase` migration/seed; `tests` critical domain/security tests.

## Implementation sequence
1. Foundation, domain seed and design tokens.
2. Authorized storage and authentication adapters.
3. Sessions, dialogue, assessment and journal.
4. Dashboard/history/library/settings.
5. Critical tests, production build and local smoke checks.

## Production boundary
Local demo is a development mode, not production authentication. Production requires Supabase configuration, applied migration/seed, an OpenAI key, HTTPS deployment and runtime validation of the real services. Full adaptive learning, vector RAG, voice and causal-map studio remain later phases. Multi-instance persistent rate limiting and a deployment security review remain hardening work.
