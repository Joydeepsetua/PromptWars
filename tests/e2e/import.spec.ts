import { test, expect } from "@playwright/test";
test("preview, import, reload, detect file repeat and remove", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New workspace" }).click();
  await page.getByLabel("Workspace name").fill("Year");
  await page.getByLabel("Year", { exact: true }).fill("2025");
  await page.getByRole("button", { name: "Create workspace" }).click();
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
