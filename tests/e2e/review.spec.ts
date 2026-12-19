import { test, expect } from "@playwright/test";
test("sample to challenge, persisted plan and private export", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("main").getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: "Fill both" }).click();
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("button", { name: "New workspace" }).click();
  await page.getByLabel("Workspace name").fill("Private studio");
  await page.getByLabel("Year", { exact: true }).fill("2025");
  await page.getByRole("button", { name: "Create workspace" }).click();
  await expect(page.getByText("Try sample data")).toHaveCount(0);
  await page.getByRole("link", { name: "Go to Import" }).click();
  await page.getByText("Try sample data").click();
  await page.getByRole("button", { name: "Import 17 valid records" }).click();
  await page.getByRole("link", { name: "View overview" }).click();
  await expect(page.getByText("Try sample data")).toHaveCount(0);
  await expect(page.getByText("Monthly timeline")).toBeVisible();
  await page.route("**/api/ai/chat", async (route) => {
    const request = route.request().postDataJSON();
    expect(request.question).not.toBe("Which months had the most activity?");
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
  await page.getByRole("link", { name: "Ask Yearly" }).click();
  await page.getByRole("button", { name: "Which months had the most activity?" }).click();
  await page.getByRole("button", { name: "Calculate monthly activity" }).click();
  await expect(page.getByText("July had the most activity with 4 records.", { exact: true })).toBeVisible();
  await expect(page.getByText("Yearly · Calculated locally")).toBeVisible();
  await page.getByLabel("Your question").fill("Compare July and August");
  await page.getByLabel("Your question").press("Enter");
  await page.getByRole("article").filter({ hasText: "Activity volume changed." }).getByRole("button", { name: "Challenge", exact: true }).click();
  await page
    .getByLabel("What did the interpretation miss?")
    .fill("We launched the project.");
  await page.getByRole("button", { name: "Send correction to Gemini" }).click();
  await page.getByText("Accept revision").click();
  await expect(page.getByText("Revision · accepted")).toBeVisible();
  await page.getByRole("link", { name: "Planner" }).click();
  await page
    .getByLabel("Measurable outcome")
    .fill("Resolve blockers within four days.");
  await page.getByText("Accept goal").click();
  await page.getByText("Save plan").click();
  await expect(page.getByText("Saved in this browser.", { exact: true })).toBeVisible();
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
