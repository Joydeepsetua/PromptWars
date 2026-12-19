# Yearly

Your year. Understood.

## Development

Use Node 22.13+ or 24 with npm. Run `npm install`, then `npm run dev`. Open http://localhost:3000. No credentials or database server are required. Generate and review the lockfile during the first connected installation.

Run `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build`. Install Chromium with `npx playwright install chromium` before `npm run e2e`.

## Development checklist

- [x] Phase 1. Architecture approved with local persistence only.
- [x] Phase 2. App shell, workspace form, local repository and privacy view implemented.
- [ ] Phase 2 verification. Connected installation, lockfile, Git setup, lint, component tests, desktop and mobile browser tests.
- [ ] Phase 3. Import, map, preview, deduplicate and persist records.
- [ ] Phase 4. Compute metrics, show coverage and connect insights to evidence.
- [ ] Phase 5. Add consent, Gemini conversations and versioned challenges.
- [ ] Phase 6. Build plans and privacy-filtered stories.
- [ ] Phase 7. Verify security, accessibility, performance and complete journeys.
- [ ] Phase 8. Deploy and verify demo.

## Evaluation

Prioritise code quality and problem alignment through domain contracts and observable user journeys. Check security and efficiency through local processing and bounded requests. Verify testing and accessibility with fixtures, keyboard checks and desktop and mobile Playwright runs.

## Data boundaries

Workspace metadata is stored in IndexedDB under yearly. Clearing site data removes workspaces. Anyone with access to the same browser profile can view them. The current build has no AI endpoints. Add dependent record deletion in the same transaction when new stores arrive.
