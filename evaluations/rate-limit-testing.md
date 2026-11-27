# Copilot rate-limit test plan

The opt-in script is `scripts/test-copilot-rate-limiter.ts`. It calls only `reserve_copilot_request()` in `flowdesk-onboarding-test`; it does not call `/api/copilot` or Gemini.

## Local setup

Set these PowerShell environment variables for one terminal session. Do not put them in source files or commit them:

```powershell
$env:FLOWDESK_TEST_SUPABASE_URL = "https://<test-project-ref>.supabase.co"
$env:FLOWDESK_TEST_SUPABASE_PUBLISHABLE_KEY = "<test-publishable-key>"
$env:FLOWDESK_TEST_SUPABASE_HOST = "<test-project-ref>.supabase.co"
$env:FLOWDESK_TEST_USER_EMAIL = "<disposable-test-user-email>"
$env:FLOWDESK_TEST_USER_PASSWORD = "<temporary-test-password>"
```

The script refuses to run if the URL host matches `NEXT_PUBLIC_SUPABASE_URL`, and it validates the explicit expected test host. It does not print credentials, tokens, cookies, or question text.

## Automatic test

Run from the project folder:

```powershell
npm run test:rate-limit
```

Expected results are five allowed reservations, a sixth `USER_MINUTE_LIMIT` rejection, and a following same-window rejection. This proves the public RPC behavior but cannot inspect the protected counter table directly.

The script waits for a fresh UTC minute when started late in the current minute. This avoids a false failure where the sixth request is rejected in one bucket but the follow-up request crosses into the next bucket.

## Read-only counter verification in SQL Editor

This query is for the `flowdesk-onboarding-test` SQL Editor only. It is read-only and should be run with the test user's UUID substituted locally; do not use it as an ordinary-user RLS test because the SQL Editor may use an administrative database role.

```sql
select bucket_key, user_id, window_started_at, request_count
from public.copilot_rate_limits
where user_id = 'DISPOSABLE_TEST_USER_UUID'
order by window_started_at desc;
```

After five allowed reservations, the current user-minute bucket should show `request_count = 5`. Rejected sixth and seventh reservations must leave that value unchanged. The global bucket is shared and should be interpreted only in the context of other test traffic.

## Remaining checks

- New-minute behavior: wait for the next UTC minute and rerun with the same disposable user; the first request should be allowed.
- Concurrency: use two independent authenticated clients/sessions and send simultaneous RPC calls. This requires two database sessions and is not proven by one sequential script.

The prepared command for that check is `npm run test:rate-limit-concurrency`. It sends ten simultaneous RPC reservations through two independent authenticated clients using the same disposable user. Expected result: exactly five allowed, five `USER_MINUTE_LIMIT` rejections, followed by a rejected follow-up request. It changes only rate-limit bucket counters for that test user and minute.
- API `401`: call the local `/api/copilot` endpoint without a session; it should reject before the limiter and before Gemini.
- API `429`: test only with the application configured against the test project and a safe mocked Gemini/provider path, or after quota is pre-exhausted without allowing requests to reach Gemini. Do not use the main project or live Gemini for this check.

The script creates only rate-limit bucket rows for the disposable user. It does not alter workspaces or application records. Bucket rows are not automatically removed; use a disposable test user and clean only those test-project rate-limit rows with approved administrative test cleanup if required.
