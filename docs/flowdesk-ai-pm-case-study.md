# FlowDesk AI Onboarding Copilot — AI Product Case Study

## Problem

New B2B SaaS users often do not know what to do next after signup. A checklist shows progress but does not explain priorities, activation, or incomplete setup.

## Product solution

FlowDesk combines a workspace onboarding dashboard with a read-only AI Copilot. It shows verified checklist progress, project and simulated invitation records, activation status, and one shared next-step recommendation.

## User journey

1. Sign in with Supabase Auth.
2. Load one authorized workspace through RLS.
3. Review the checklist and recommendation.
4. Create a project and record a simulated teammate invitation.
5. Activate only when both records exist in the same workspace.
6. Ask the Copilot for grounded guidance.

## AI architecture

An authenticated browser request reaches a Next.js server route. The server derives the workspace from the Supabase session, reads only authorized context, and sends bounded context to Gemini. Gemini has no database-write tools. Application workflows perform all writes.

## Measurement approach

Real workspace metrics include checklist completion and database-derived activation. Synthetic analytics are shown separately for funnel conversion, drop-off, time to first task, and acquisition cohorts. They are not customer performance claims.

## Evaluation and safety

The project contains 28 offline guardrail scenarios covering grounding, prompt injection, isolation, fabricated actions, missing data, and provider failures. A controlled five-question live evaluation workflow records grounding, action safety, relevance, latency, and reviewer notes. Live calls are opt-in and sequential.

## Future success metrics

- Signup-to-first-project conversion
- Signup-to-team-invitation conversion
- Time to first meaningful task
- Checklist completion and verified activation rates
- Copilot grounding and action-hallucination rates
- Onboarding support-ticket volume

Current metrics are synthetic and must not be used to claim real product performance.

## Limitations and roadmap

Production rate limiting, observability, secure event ingestion, deployment cookie/redirect testing, streaming responses, and broader held-out evaluations remain future work. Gemini quality and quota behavior require ongoing human review.
