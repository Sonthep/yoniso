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
Phase 1 recommends the least-practised module, breaking ties in module order. This is a coverage recommendation, not the full adaptive learning engine. Future adaptation uses repeated evidence, uncertainty, transfer tasks and review intervals rather than random questions or XP.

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
