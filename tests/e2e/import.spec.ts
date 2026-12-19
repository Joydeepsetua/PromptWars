import { test, expect } from "@playwright/test";
test("preview, import, reload, detect file repeat and remove", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("main").getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: "Fill both" }).click();
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("button", { name: "New workspace" }).click();
  await page.getByLabel("Workspace name").fill("Year");
  await page.getByLabel("Year", { exact: true }).fill("2025");
  await page.getByRole("button", { name: "Create workspace" }).click();
  await expect(page.getByText("Try sample data")).toHaveCount(0);
  await page.getByRole("link", { name: "Go to Import" }).click();
  const upload = () =>
    page.getByLabel("Import files").setInputFiles({
      name: "work.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("Date,Task\n2025-04-04,Launch"),
    });
  await upload();
  await page.getByText("Import 1 valid records").click();
  await expect(page.getByText("1 saved records")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Preview" }).click();
  await expect(page.getByText(/Launch/)).toBeVisible();
  await upload();
  await expect(page.getByText(/Already imported/)).toBeVisible();
  await page.getByText("Skip file").click();
  page.once("dialog", (d) => d.accept());
  await page.getByText("Remove", { exact: true }).click();
  await expect(page.getByText("0 saved records")).toBeVisible();
});

test("answers the expense total locally and cites all 24 rows", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("main").getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: "Fill both" }).click();
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("button", { name: "New workspace" }).click();
  await page.getByLabel("Workspace name").fill("Expenses");
  await page.getByLabel("Year", { exact: true }).fill("2026");
  await page.getByRole("button", { name: "Create workspace" }).click();
  await page.getByRole("link", { name: "Go to Import" }).click();
  const rows = Array.from({ length: 24 }, (_, i) =>
    ["2026-01-01", "Item " + i, i === 23 ? 549 : 3000, "INR"].join(","),
  );
  await page.getByLabel("Import files").setInputFiles({
    name: "expenses.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(["Date,Title,Amount,Currency", ...rows].join("\n")),
  });
  await page.getByText("Import 24 valid records").click();
  await expect(page.getByText("24 saved records")).toBeVisible();
  await page.getByRole("link", { name: "Ask Yearly" }).click();
  await page.route("**/api/ai/chat", (route) => route.abort());
  await page.getByLabel("Your question").fill("How much did I spend?");
  await page.getByLabel("Your question").press("Enter");
  await expect(page.getByRole("article")).toContainText(/24 records: INR\s*69,549.00/);
  await expect(page.getByText("View 24 cited records")).toBeVisible();
});

test("switches between personal and sample records in a mixed workspace", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("main").getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: "Fill both" }).click();
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("button", { name: "New workspace" }).click();
  await page.getByLabel("Workspace name").fill("Mixed workspace");
  await page.getByLabel("Year", { exact: true }).fill("2025");
  await page.getByRole("button", { name: "Create workspace" }).click();
  await page.getByRole("link", { name: "Go to Import" }).click();
  await page.getByLabel("Import files").setInputFiles({
    name: "work.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("Date,Task\n2025-09-04,Personal record"),
  });
  await page.getByText("Import 1 valid records").click();
  await page.getByText("Try sample data").click();
  await page.getByRole("button", { name: "Import 17 valid records" }).click();
  await page.getByRole("link", { name: "View overview" }).click();
  await expect(page.getByLabel("Sep · 1", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "View sample data" }).click();
  await expect(page.getByLabel("Sep · No data")).toBeDisabled();
  await page.getByRole("button", { name: "View your data" }).click();
  await expect(page.getByLabel("Sep · 1", { exact: true })).toBeVisible();
});
