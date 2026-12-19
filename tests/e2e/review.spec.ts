import { test, expect } from "@playwright/test";
test("sample to challenge, persisted plan and private export", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New workspace" }).click();
  await page.getByLabel("Workspace name").fill("Private studio");
  await page.getByLabel("Year", { exact: true }).fill("2025");
  await page.getByRole("button", { name: "Create workspace" }).click();
  await page.getByText("Try sample data").click();
  await page.getByRole("button", { name: "Import 17 valid records" }).click();
  await expect(page.getByText("Monthly timeline")).toBeVisible();
  await page.route("**/api/ai/chat", async (route) => {
    const request = route.request().postDataJSON();
    expect(JSON.stringify(request)).not.toContain("Private studio");
    const revision = !!request.challenge;
    await route.fulfill({
      json: {
        answer: revision
          ? "The reported launch adds context to the logged activity."
          : "Activity volume changed.",
        months: [7, 8],
        insufficient: false,
        limitation: "The record does not measure impact.",
        change: revision ? "Your account clarifies the outcome." : "",
      },
    });
  });
  await page.getByRole("button", { name: "Ask Yearly" }).click();
  await page.getByLabel("Your question").fill("Compare July and August");
  await page.getByText("Send question to Gemini").click();
  await page.getByRole("button", { name: "Challenge", exact: true }).click();
  await page
    .getByLabel("What did the interpretation miss?")
    .fill("We launched the project.");
  await page.getByText("Send correction to Gemini").click();
  await page.getByText("Accept revision").click();
  await expect(page.getByText("Revision · accepted")).toBeVisible();
  await page.getByRole("link", { name: "Planner" }).click();
  await page
    .getByLabel("Measurable outcome")
    .fill("Resolve blockers within four days.");
  await page.getByText("Accept goal").click();
  await page.getByText("Save plan").click();
  await expect(page.getByText("Saved in this browser.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Measurable outcome")).toHaveValue(
    "Resolve blockers within four days.",
  );
  await page.getByRole("link", { name: "Story", exact: true }).click();
  await expect(page.getByText("Download PDF")).toHaveCount(0);
  await page.getByLabel("sample-projects.json").check();
  await page.getByLabel(/I reviewed all/).check();
  const pending = page.waitForEvent("download");
  await page.getByText("Download PDF").click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("Yearly-2025-sample.pdf");
  expect(await download.failure()).toBeNull();
});
