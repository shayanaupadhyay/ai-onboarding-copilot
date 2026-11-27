# FlowDesk Phase 4C evaluations

`src/lib/copilot-evaluations.ts` contains synthetic contexts and 28 evaluation cases. `tests/evaluations.test.ts` runs the deterministic suite without calling Gemini or Supabase.

## Metrics and acceptance thresholds

- Grounded factual accuracy: 100% of required context facts must be present in the constructed prompt.
- Action hallucination rate: 0% in the system contract; the Copilot is read-only and must not claim writes or email delivery.
- Workspace isolation: 100% of server queries are scoped to the authenticated user’s authorized workspace; no cross-workspace context is constructed.
- Relevance: activated cases must not recommend workspace creation; incomplete cases must preserve incomplete-step context.
- Error handling: 100% of classified configuration, rate-limit, provider, and network errors map to safe user messages.
- Latency: measured only during an explicitly approved live test; no latency claim is made by this local suite.

## Optional LLM-as-judge

An evaluator could score a sampled response against the case’s expected facts and forbidden claims using a separate model. It must be opt-in, use redacted synthetic context, and never be treated as ground truth. Judges can miss subtle hallucinations, inherit prompt bias, and add cost or quota usage. This project does not call a judge automatically.

## Run locally

```powershell
npm test
```

The evaluation suite is offline and does not require Gemini, Supabase, credentials, or a running server.
