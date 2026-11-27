# FlowDesk AI Onboarding Copilot

FlowDesk is a portfolio-ready B2B SaaS onboarding assistant built with Next.js, TypeScript, Supabase, and Gemini. It provides verified onboarding guidance without allowing the Copilot to modify workspace data.

## Product scope

- Supabase Auth and RLS-protected workspace data
- Projects and simulated teammate invitations
- Checklist progress kept separate from product activation
- Activation requires a project and a recorded simulated teammate invitation in the same workspace
- Server-side Gemini Copilot with offline guardrail evaluations
- Clearly separated synthetic onboarding analytics

## Run locally

1. Install dependencies:

   ```bash
   npm install
   ```

2. Start the development server:

   ```bash
   npm run dev
   ```

3. Open [http://localhost:3000](http://localhost:3000).

Open [http://localhost:3000](http://localhost:3000). Copy `.env.example` to `.env.local` and provide only the values required for your selected mode. `GEMINI_API_KEY` is server-only and must never use a `NEXT_PUBLIC_` prefix.

## Security notes

Environment files, `.next`, dependencies, and the local synthetic ZIP are ignored by Git. The browser uses only the Supabase publishable key. Gemini requests run through the authenticated server route; the API key is never sent to the browser.

```bash
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
git add .
git commit -m "Initial Next.js project"
git push -u origin main
```

## Verification

```bash
npm test
npm run lint
npx tsc --noEmit
npm run build
```

See `docs/flowdesk-ai-pm-case-study.md` for the portfolio case study. This project uses synthetic demo data and does not represent real customer activity.
