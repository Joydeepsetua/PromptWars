# Yearly

Your year. Understood.

## Development

Use Node 22.13+ or 24 with npm. Run `npm install`, then `npm run dev`. Open http://localhost:3000. No credentials or database server are required. The predev and prebuild scripts copy installed parser assets into the local public directory.

Run `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build`. Install Chromium with `npx playwright install chromium` before `npm run e2e`.

The workspace recommends the Microsoft ESLint extension for VS Code. The same ESLint rules run in GitHub Actions through `npm run lint`. Warnings fail the check. Type-aware rules check promise handling and unsafe conversions, and JSX rules check labels and keyboard interaction. `npm run typecheck` checks the app and the test suite separately.

## Development checklist

- [x] Phase 1. Architecture approved with local persistence only.
- [x] Phase 2. App shell, workspace form, local repository and privacy view implemented.
- [ ] Phase 2 verification remaining. Desktop and mobile browser tests.
- [ ] Phase 3. Import, mapping, preview, duplicate handling and local persistence implemented. Verify PapaParse, PDF.js and browser persistence before release.
- [x] Phase 4 local analysis. Calculate monthly metrics and observed coverage, compare sources and show evidence.
- [ ] Phase 4 verification. Run a live synthetic-data smoke test and check the deployed dashboard on mobile and desktop.
- [x] Phase 5 implementation. Consent, monthly evidence, follow-up chat and accepted or rejected revisions.
- [ ] Phase 5 verification. Exercise live answers and persistence in a browser.
- [x] Phase 6. Editable goals and monthly milestones, optional Gemini recommendations, source-controlled annual story, presentation, PDF and HTML exports.
- [x] Phase 7 local checks. Run type checking, linting, unit, component, API and export tests, and production compilation.
- [ ] Phase 7 release checks. Run browser journeys and verify security controls, accessibility and performance on the deployment.
- [ ] Phase 8. Publish the updated code and verify the deployed [demo](docs/demo.md).

## Evaluation

Prioritise code quality and problem alignment through domain contracts and observable user journeys. Check security and efficiency through local processing and bounded requests. Verify testing and accessibility with fixtures, keyboard checks and desktop and mobile Playwright runs.

## Data boundaries

Workspace metadata, source details and mapped records are stored in IndexedDB under yearly. Clearing site data removes workspaces. Anyone with access to the same browser profile can view them. AI is optional and requires a separate send action for each request. Removing a source deletes its records transactionally. Removing a workspace also clears all its sources and records.

## Import workflow

Open the **Import** tab to add files, manage existing sources or try the labelled project sample. Empty workspaces link to Import. After saving, select **View overview** to explore the timeline and highlights. Review each file individually. Change field mappings, date order, currency and duration units as needed. Only valid rows are saved. Dates use the calendar day as written. Undated text remains undated. Exact file repeats are blocked per workspace. Matching rows require a keep or skip decision.

The current limits are 25 files per batch, 20 MB per file, 100 MB per batch, 10,000 rows and 250,000 cells per table. Use UTF-8, flat JSON objects and text-based PDFs of up to 250 pages. Scans require separate OCR. CSV parsing uses PapaParse inside the local file worker. PDF import requires the PDF.js browser assets. Sample data is marked on the source and should be kept separate from personal data.

## Dashboard and optional Gemini setup

Open a workspace and import the labelled project sample. Compare July and August using All records, then Completed items. July has four updates with one completion. August has two updates with two completions. September has no observations. Select a bar to inspect the source and row. Demo results are calculated separately.

The chart uses the dates written in imported data. Hours are sums of recorded durations and may overlap. Completion counts refer to status updates. Net amounts preserve signs, with a separate series for each currency. The dashboard recomputes from a consistent IndexedDB snapshot after imports or deletions.

The official Google GenAI SDK is included in the dependencies. Set GEMINI_API_KEY in .env.local or in the Vercel project's server environment. GEMINI_MODEL is optional. Restart or redeploy after configuring the server. Never put keys in client variables. Configure provider budgets and edge rate limits before public use. The route has a per-instance request budget only.

Expand **Get an AI reflection** on Overview and select Review exact request before sending. Only the monthly counts are forwarded to Google. The server validates input, checks the returned month references and rejects digits in generated prose. Interpretation is a hypothesis and wording still requires human review. Dashboard interpretations remain in component memory unless included in a challenge. Use synthetic data to test the live service.

## Ask Yearly

Run `npm run check:gemini` to send a synthetic question to the configured model. This uses the configured provider quota. It checks connectivity and structured output without reading workspace data.

Select the **Ask Yearly** tab for dated or undated records. Pick a suggested question or write your own. Press Enter to send and Shift+Enter for a line break. Search uses mapped fields in the active dataset. Try a project name, a phrase from a PDF or “How much did I spend on travel in August?” Local results show matching records, signed totals by currency or logged minutes. These depend on the search terms and available fields.

Before sending, review the exact request. The default context includes monthly counts and minutes, your question, any challenged interpretation, up to three recent exchanges and three accepted corrections. Check the excerpt option to include the local summary and up to six matching passages, which may contain sensitive information. No file binary, filename or local record ID is attached. Answers may repeat excerpts in later conversation history. For undated documents, select matching excerpts to provide evidence. Clicking a citation opens the original mapped record.

Use Challenge on a cited answer or Challenge interpretation on the dashboard. Pending proposals keep the original text and evidence references. Accepting a revision includes it as attributed context in later requests. Rejecting excludes it. Sample and personal conversations are separate. Changing the source set excludes older exchanges from new requests. Deleting a source deletes turns based on it. Clear conversation erases the local thread, including its corrections. Local deletion cannot recall data previously sent to Google.

## Planner and story

Planner offers local proposals based on measured findings. Each goal has a review interval, outcome, habit, obstacle and twelve editable milestones. Save the plan before leaving the review. Editing an accepted goal makes it a suggestion again. Requesting a Gemini alternative requires a separate action. The plan request includes the topic, evidence count, observed months and team flag. Sharing accepted corrections is optional. A returned recommendation must be explicitly adopted.

Story starts with no allowed sources. Its preview is derived from a separate aggregate snapshot, excluding financial rows, raw text, private goal wording, source identifiers, workspace names and chats. A public dedication is included verbatim only if enabled. Check it for private details. The next-year chapter uses predefined themes for accepted nonfinancial goals only when all sources are selected. Changing the visible content resets export approval. HTML is self-contained with selectable text. PDF pages are rendered as images. Native sharing depends on browser support.

Plans and story settings are stored separately for demo and personal datasets. Adding sources requires reviewing the resulting dataset change before replacing prior drafts. Removing a source also removes dependent reviews. The reset action deletes both plan and story settings for the active dataset. Local storage is specific to the current origin and browser profile.
