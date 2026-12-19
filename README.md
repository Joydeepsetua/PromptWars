# Yearly

[Public GitHub repository](https://github.com/Joydeepsetua/PromptWars) · [Five-minute demo](docs/demo.md)

## Chosen vertical

**Personal and team productivity, with a focus on annual reviews and planning.** Yearly helps people turn scattered project updates, time logs, spending records and reflections into a review they can check against the original entries. They can challenge an interpretation, turn findings into next-year goals and choose what to share.

## Try it locally

Use Node.js 22.13+ or 24 and npm.

```sh
git clone https://github.com/Joydeepsetua/PromptWars.git
cd PromptWars
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Choose **Log in**, then **Fill both** and **Sign in**. The public demo credentials are `demo@yearly.app` and `Yearly2026`. The sample walkthrough works without a Gemini key or a database server. Development and production builds copy parser assets from the installed dependencies.

## How it works

1. Create a **Team** workspace for **2025**. Choose **Go to Import**, then **Try sample data**. Confirm the mapping and import 17 updates.
2. Open **View overview**. Compare **All records** with **Completed items**. July has four updates and one completion. August has two updates and two completions. September has no observations. Select a bar to inspect the underlying rows.
3. In **Ask Yearly**, ask “Which months had the most activity?” The browser calculates July from all dated rows. With Gemini configured, ask a follow-up, inspect its citations and challenge the interpretation if it misses context.
4. In **Planner**, edit a goal and its milestones, accept it and save. In **Story**, select a source, review the chapters and approve the content before exporting HTML or PDF.

## Approach and logic

| Stage | Implementation |
| --- | --- |
| [Import](src/features/ingestion) | A browser worker parses files. Field mappings turn rows into dated or undated records. File hashes and row fingerprints identify duplicates before saving. |
| [Storage](src/lib/storage/workspaces.ts) | Dexie transactions keep sources and records consistent in IndexedDB. Mixed workspaces load records for the selected dataset while retaining source metadata for switching. |
| [Analysis](src/features/analysis/engine.ts) | Group dated rows by month. Count completed project updates, sum recorded durations and group signed amounts by currency. Each chart point retains its evidence. |
| [Questions](src/features/assistant) | Calculate supported totals locally. For other questions, search mapped fields, let the user review the outgoing context and validate Gemini’s response format, citations and numerical evidence. |
| [Planning](src/features/planning) and [reporting](src/features/reporting) | Turn findings into editable goals. Recalculate the story from approved sources when the selection changes. Reuse that analysis when editing the dedication or hiding chapters. |

## Assumptions and limits

- Each workspace covers one calendar year. Dates retain their written calendar day. Missing months are unknown. A recorded zero is distinct from a missing observation.
- A completion is a status update. Repeated updates can refer to the same task and logged durations may overlap. Activity counts alone cannot measure productivity.
- Spending answers use the signs in the file and may include refunds, income or transfers. Different currencies stay separate. No exchange rate is assumed.
- Team mode supports a shared review on one browser profile. The demo login controls the interface only. It does not authenticate users or isolate their data. Use synthetic data on shared devices.
- Gemini is optional. A valid citation does not prove that an interpretation is correct. Users review proposed revisions before accepting them.

## Quality checks

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run e2e
```

[GitHub Actions](.github/workflows/checks.yml) runs these checks on pushes and pull requests. Browser tests use desktop and mobile Chromium profiles. They mock Gemini for the challenge workflow. The separate live check below uses provider quota.

The guest page loads workspace tools after sign-in. Chat and review features load on demand. The chart uses labelled keyboard buttons, presentations support arrow keys and the page respects reduced motion. For selectable report text, use HTML. PDF pages are images.

The workspace recommends the Microsoft ESLint extension for VS Code. The same ESLint rules run in GitHub Actions through `npm run lint`. Warnings fail the check. Type-aware rules check promise handling and unsafe conversions, and JSX rules check labels and keyboard interaction. `npm run typecheck` checks the app and the test suite separately.

## Data boundaries

Workspace metadata, source details and mapped records are stored in IndexedDB under yearly. Clearing site data removes workspaces. Anyone with access to the same browser profile can view them. AI is optional and requires a separate send action for each request. Removing a source deletes its records transactionally. Removing a workspace also clears all its sources and records.

## Import workflow

Open the **Import** tab to add files, manage existing sources or try the labelled project sample. Empty workspaces link to Import. After saving, select **View overview** to explore the timeline and highlights. Review each file individually. Change field mappings, date order, currency and duration units as needed. Only valid rows are saved. Dates use the calendar day as written. Undated text remains undated. Exact file repeats are blocked per workspace. Matching rows require a keep or skip decision.

The current limits are 25 files per batch, 20 MB per file, 100 MB per batch, 10,000 rows and 250,000 cells per table. Use UTF-8, flat JSON objects and text-based PDFs of up to 250 pages. Scans require separate OCR. CSV parsing uses PapaParse inside the local file worker. PDF import requires the PDF.js browser assets. Sample data is marked on the source and should be kept separate from personal data.

## Dashboard and optional Gemini setup

Open a workspace and import the labelled project sample. Compare July and August using All records, then Completed items. July has four updates with one completion. August has two updates with two completions. September has no observations. Select a bar to inspect the source and row. Demo results are calculated separately.

The chart uses the dates written in imported data. Hours are sums of recorded durations and may overlap. Completion counts refer to status updates. Net amounts preserve signs, with a separate series for each currency. The dashboard recomputes from a consistent IndexedDB snapshot after imports or deletions.

The official Google GenAI SDK is included in the dependencies. Set GEMINI_API_KEY in .env.local or in the Vercel project's server environment. GEMINI_MODEL is optional. Restart or redeploy after configuring the server. Never put keys in client variables. Configure provider budgets and edge rate limits before public use. The routes have a per-instance request budget only.

Expand **Get an AI reflection** on Overview and select Review exact request before sending. Only the monthly counts are forwarded to Google. The server validates input, checks the returned month references and rejects digits in generated prose. Interpretation is a hypothesis and wording still requires human review. Dashboard interpretations remain in component memory unless included in a challenge. Use synthetic data to test the live service.

## Ask Yearly

Run `npm run check:gemini` to send a synthetic question to the configured model. This uses the configured provider quota. It checks connectivity and structured output without reading workspace data.

Select the **Ask Yearly** tab for dated or undated records. Pick a suggested question or write your own. Press Enter to send and Shift+Enter for a line break. Search uses mapped fields in the active dataset. Try a project name, a phrase from a PDF or “How much did I spend on travel in August?” Local results show matching records, signed totals by currency or logged minutes. These depend on the search terms and available fields.

Supported questions such as “How much did I spend on rent?” use exact category or description matches. Local answers show the supporting records and stay out of automatic Gemini history.

For Gemini questions, review the exact request before sending. The default context includes monthly counts and minutes, your question, any challenged interpretation, up to three recent exchanges and three accepted corrections. Check the excerpt option to include the local summary and up to six matching passages, which may contain sensitive information. No file binary, filename or local record ID is attached. Answers may repeat excerpts in later conversation history. For undated documents, select matching excerpts to provide evidence. Clicking a citation opens the original mapped record.

Use Challenge on a cited answer or Challenge interpretation on the dashboard. Pending proposals keep the original text and evidence references. Accepting a revision includes it as attributed context in later requests. Rejecting excludes it. Sample and personal conversations are separate. Changing the source set excludes older exchanges from new requests. Deleting a source deletes turns based on it. Clear conversation erases the local thread, including its corrections. Local deletion cannot recall data previously sent to Google.

## Planner and story

Planner offers local proposals based on measured findings. Each goal has a review interval, outcome, habit, obstacle and twelve editable milestones. Save the plan before leaving the review. Editing an accepted goal makes it a suggestion again. Requesting a Gemini alternative requires a separate action. The plan request includes the topic, evidence count, observed months and team flag. Sharing accepted corrections is optional. A returned recommendation must be explicitly adopted.

Story starts with no allowed sources. Its preview is derived from a separate aggregate snapshot, excluding financial rows, raw text, private goal wording, source identifiers, workspace names and chats. A public dedication is included verbatim only if enabled. Check it for private details. The next-year chapter uses predefined themes for accepted nonfinancial goals only when all sources are selected. Changing the visible content resets export approval. HTML is self-contained with selectable text. PDF pages are rendered as images. Native sharing depends on browser support.

Plans and story settings are stored separately for demo and personal datasets. Adding sources requires reviewing the resulting dataset change before replacing prior drafts. Removing a source also removes dependent reviews. The reset action deletes both plan and story settings for the active dataset. Local storage is specific to the current origin and browser profile.
