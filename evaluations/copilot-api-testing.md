# Copilot API integration test plan

The local regression tests are in `tests/copilot-api.test.ts`. They test the API contract without contacting Supabase, Gemini, or any hosted project. The Gemini boundary is represented by `shouldCallGemini`; a false result means the route must stop before provider invocation.

## Automated local checks

```powershell
npm test
npm run lint
npx tsc --noEmit
npm run build
```

These tests verify:

- Unauthenticated requests produce `401`.
- Rate-limited requests produce `429`.
- `Retry-After` is numeric and safe.
- Limiter errors fail closed.
- Gemini is not eligible to run for unauthenticated or rejected requests.

## Optional hosted API checks after approval

Run these only with the Next.js server configured to `flowdesk-onboarding-test`, never the main project, and with Gemini mocked or disabled for the test path:

1. Send `POST http://localhost:3000/api/copilot` without cookies. Expect `401 AUTH_REQUIRED`.
2. Use an authenticated disposable test session after pre-exhausting only that user's test-project rate-limit bucket. Send one request. Expect `429 RATE_LIMITED` and a positive `Retry-After` header.
3. Confirm the provider mock was not invoked in either case.

Do not put cookies, passwords, API keys, or tokens in scripts, source files, query strings, or logs. These hosted checks are not executed by `npm test` and require explicit approval.

## Authentication investigation note

The temporary development diagnostic used during cookie investigation has been removed. The production authentication path remains cookie-based through the Supabase SSR server client, with no token or cookie logging.
