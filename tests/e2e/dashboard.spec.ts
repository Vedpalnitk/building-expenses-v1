import { test, expect } from "@playwright/test";

const formatUniqueLabel = (prefix: string) => `${prefix} ${Date.now()}`;

test.describe("Dashboard smoke tests", () => {
  test("renders primary widgets", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Live Snapshot" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Total expense summary" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Expense timeline" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Member balance overview" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Expense category breakdown" })).toBeVisible();
  });

  test("allows adding a new expense and listing it", async ({ page }) => {
    const expenseLabel = formatUniqueLabel("Playwright expense");

    await page.goto("/");
    await page.getByRole("button", { name: "+ Expense" }).click();
    await page.getByPlaceholder("Short summary").fill(expenseLabel);
    await page.getByRole("spinbutton", { name: "Amount" }).fill("1800");
    await page.getByPlaceholder("Optional details").fill("Added through Playwright");
    await page.getByRole("button", { name: "Add expense" }).click();

    await page.getByRole("button", { name: "Expenses" }).click();
    await page
      .getByPlaceholder("Search description, payer, project")
      .fill(expenseLabel);

    const expenseRow = page.getByRole("row", { name: new RegExp(expenseLabel) });
    await expect(expenseRow).toBeVisible();
    await expect(expenseRow).toContainText("₹1,800.00");
  });
});
