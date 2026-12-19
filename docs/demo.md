# Yearly demo

Allow five minutes. Select **Log in**, **Fill both** and **Sign in** using the public demo account. Use the labelled sample throughout. Keep private files and API keys out of the demo.

1. Create a 2025 team review and choose **Go to Import** followed by **Try sample data**. Confirm the mapping and import 17 valid project updates. Eleven months contain observations. September is unknown.
2. Choose **View overview** and select July in **All records** to inspect four updates. Switch to **Completed items**. July has one completion and August has two despite having fewer updates. Explain why volume alone cannot establish productivity.
3. Open **Ask Yearly**. Ask “Which months had the most activity?” and check the July citation. With Gemini configured, review the outgoing request and ask “What changed between July and August?” Open a cited month and challenge the reading with “August was when our team opened the garden.” Inspect the proposed correction and decide whether to accept it. The original imported records remain visible. If Gemini is offline, use the measured comparisons and skip live interpretation. Do not present a simulated answer.
4. Open **Planner**. Inspect the blockers behind the first goal. Choose a realistic follow-up target and check monthly actions. Accept the goal and save the plan. If available, compare a Gemini proposal after checking the exact outgoing data.
5. Open **Story**. Select the sample source, hide a chapter and inspect the public text. Save settings. Use Present and the arrow keys. Approve the reviewed content and choose PDF or HTML. Show that the report has no filenames, individual entries or private conversation history.
6. Revisit Privacy & settings. Removing a workspace deletes its local records, conversation and plans. This cannot revoke downloaded copies or prior external requests.

## Release checks

Run the GitHub Actions checks with Node 24. Production uses the Next.js preset, project root, npm lockfile and build command. Configure Gemini credentials only as server environment variables. Configure provider budget limits and distributed rate limiting on the three AI routes before opening public access. Smoke-test a preview using the synthetic workspace and verify deletion and export. Check keyboard traversal, focus return, responsive layout, reduced motion, chart labels, network request payloads and empty states.
