# YONISO — The Art of Thinking

Thai-first thinking practice built from `plan.md`. This repository implements the Phase 1 development foundation with real server persistence, five modules, guided sessions, answer revision, history, journal, export/delete, and an optional OpenAI assessment provider. It is not yet a production-certified implementation of the full master plan.

## Run locally

Requires Node **22.13+** (Node 24 recommended) and npm.

```powershell
npm install
Copy-Item .env.example .env.local
npm run dev
```

Open **http://127.0.0.1:3000**. Select the development entry button. Each browser receives an opaque HttpOnly identity cookie; actual sessions and journal records persist in `.data/yoniso.sqlite`. No seeded history or skill scores are shown. Clearing the cookie or signing out loses access to that local identity; export first. Demo data is stored unencrypted on the local disk; do not use sensitive real-world data in development.

`APP_MODE=demo` and `AI_PROVIDER=mock` are the explicit local defaults. Mock AI asks scaffolded module-specific questions and quotes part of the submitted answer, but **does not evaluate ability or assign scores**. It is not a substitute for the adaptive AI trainer. All demo identities and records are isolated. An empty cookie cannot access existing data.

## Connect real services

1. Create a Supabase project. Apply `supabase/migrations/001_phase_one.sql`, then `supabase/seed.sql` in its SQL editor (or use the Supabase CLI).
2. Set `APP_MODE=supabase`, `NEXT_PUBLIC_SUPABASE_URL`, and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Do not supply a service-role key. Supabase email/password Auth is used; configure email confirmation and SMTP before public registration.
3. Set `AI_PROVIDER=openai`, `OPENAI_API_KEY`, and `OPENAI_MODEL`. The key is only read server-side. Responses API uses `store:false`, a strict JSON schema, Zod validation, and exact-substring evidence checking. Do not treat an exact quote as proof that an AI assessment is correct; users should critically review the feedback.
4. Restart the app. Sign up, confirm your email if required, and sign in. A failure in a real service returns an error; it never silently falls back to simulated results.

If real AI is configured, the submitted answer, recent dialogue and training context are sent to OpenAI, plus (unless switched off on the Learning memory page) approved memories, recent session summaries of the same path, a skill overview and active project titles. Journal entries are never sent to AI. Full privacy-policy and retention configuration must be completed before accepting sensitive production data.

## Checks

```powershell
npm test
npm run typecheck
npm run build
# With npm run dev already running:
node tests/smoke.mjs
```

The production build may run without credentials, but requests will show setup instructions until connected mode is configured. Demo identity and mock AI are disabled at runtime in production.

Local verification completed: 55 unit tests (domain, adaptive engine, weekly review, skill tree, mastery projects, learning memory, thinking patterns), 195 HTTP assertions across all five complete training flows, user isolation, origin checks, persistence, journal creation/deletion and workflow guards. Browser visual QA was unavailable in the development session. Supabase/OpenAI integration remains unverified without credentials. The smoke script uses disposable local identities and removes only its own test records; it must run against local demo mode.

## Deploy

Deploy this Next.js project to a Node-capable host (for example Vercel) with the connected environment variables above. Use HTTPS, apply migration/seed first, configure Supabase Auth, and perform an end-to-end signup/session/delete check against the actual project. Run `npm run build`, then `npm start` for a standalone Node deployment. The SQLite development store is not used in connected mode and must not be deployed as a public data store. This work does not create an external hosted Site or provision cloud services; the requested repository is the deliverable.

## Scope and implementation decisions

See [implementation specification](docs/implementation.md). UI uses CSS tokens with the requested dark palette, optional light theme, responsive navigation, keyboard search, Thai default and English navigation. The primary exercise content is Thai; full English content is pending.

The Phase 1 storage adapter uses one per-user versioned aggregate (`learner_data`) with sessions/messages/assessments/journals, protected by RLS and optimistic concurrency. This is a deliberate simplification from the full normalized target schema. Module/library definitions are bundled with the application; SQL seeds establish the initial catalog for future database-backed editorial tooling. Sources are explicitly unverified; no citations or RAG verification are fabricated.

Phase 2 has started: an adaptive engine (evidence-weighted skill estimates, per-module spaced repetition, and a ranked practice plan with reasons) drives the dashboard, and a compact aggregate learner profile is sent to the real AI trainer. In mock mode there are no scores, so the plan relies on coverage and review timing only and says so. A Weekly review page summarises each Bangkok week (practice, revisions, real-evidence skill changes, take-aways, next focus) and stores one learner reflection per week. Mastery projects let the learner plan a skill with อิทธิบาท 4, log real practice and receive per-pillar suggestions. A Learning memory page lets the learner write, edit, pin, hide and delete what the AI trainer may use, approve or reject AI-proposed learning notes (which must quote the learner's answer), preview what is sent, or switch it off. With real AI, approved memories, recent session summaries of the same path and a skill overview are sent; journals never are. A Thinking patterns page tracks recurring reasoning pitfalls the real AI quotes from answers (recurring, improving, self-corrected), lets the learner dispute detections, and feeds the adaptive plan. Semantic RAG, document import, causal-map studio, voice, streaming trainer responses, and complete English content are not implemented. All ten assessment dimensions are returned by real AI; insufficient evidence stays unscored. Evidence scores are practice feedback, not IQ, spiritual rank, or a scientifically validated wisdom measure. The Skill tree page shows rubric levels per skill that require repeated real evidence, and game ranks I–VII derived from them; ranks are explicitly not Buddhist attainment or certified wisdom.

Current rate limiting is in-process and not durable across multiple instances. A shared limiter, bounded aggregate archival, full account deletion/recovery workflow, verified knowledge sources, connected-service integration testing, accessibility audit, and deployment review remain production hardening work. Learning-data deletion clears app records; deleting the Supabase Auth identity currently requires an administrator.

## Official references consulted

- [Next.js installation](https://nextjs.org/docs/app/getting-started/installation)
- [Supabase server-side Auth](https://supabase.com/docs/guides/auth/server-side)
- [OpenAI Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create)
