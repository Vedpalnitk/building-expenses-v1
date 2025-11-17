import { test, expect } from "@playwright/test";

const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const uniqueVendorName = () => `Playwright Vendor ${Date.now()}`;
const formatCurrency = (value: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 }).format(value);
const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const formatMonthLabel = (value: string) => {
  const date = new Date(value);
  const month = monthNames[date.getUTCMonth()] ?? "Jan";
  const year = String(date.getUTCFullYear()).slice(-2);
  return `${month}-${year}`;
};

test.describe("Payments flows", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Payments" }).click();
  });

  test("records a user to user transfer", async ({ page }) => {
    const transferAmount = 2601;
    const transferDate = "2026-02-01";

    await page.getByRole("button", { name: "+ Payment" }).first().click();
    const paymentModal = page.getByTestId("payment-dialog");
    await paymentModal.getByRole("spinbutton", { name: "Amount" }).fill(String(transferAmount));
    await paymentModal.getByLabel("Transfer date").fill(transferDate);
    await paymentModal
      .getByPlaceholder("UPI/NEFT ref, spreadsheet link, etc.")
      .fill("Playwright peer transfer");
    await paymentModal.getByRole("button", { name: "Save payment" }).click();

    const formattedAmount = formatCurrency(transferAmount);
    const label = formatMonthLabel(transferDate);
    await page.getByPlaceholder("Search date, payer or receiver").fill(label);
    const transferRow = page.getByRole("row", { name: new RegExp(escapeRegExp(label)) });
    await expect(transferRow.first()).toContainText(formattedAmount);
    await expect(transferRow.first()).toContainText("Floor-1");
    await expect(transferRow.first()).toContainText("Floor-2");
  });

  test("records a vendor payment", async ({ page }) => {
    const vendorName = uniqueVendorName();

    await page.getByRole("button", { name: "+ Payment" }).first().click();
    const paymentModal = page.getByTestId("payment-dialog");
    await paymentModal.getByRole("button", { name: "User → Vendor" }).click();
    await paymentModal.getByLabel("Vendor").fill(vendorName);
    await paymentModal.getByLabel("Service").fill("Automation QA");
    await paymentModal.getByRole("spinbutton", { name: "Amount" }).fill("4200");
    await paymentModal.getByLabel("Payment method").fill("NEFT");
    await paymentModal.getByLabel("Reference").fill("INV-E2E-1");
    await paymentModal.getByLabel("Invoice date").fill("2026-02-20");
    await paymentModal.getByLabel("Due date").fill("2026-03-01");
    await paymentModal.getByLabel("Status").selectOption("PAID");
    await paymentModal.getByRole("button", { name: "Save payment" }).click();

    await page
      .getByPlaceholder("Search vendor, service, reference")
      .fill(vendorName);

    const vendorRow = page.getByRole("row", { name: new RegExp(vendorName) });
    await expect(vendorRow).toBeVisible();
    await expect(vendorRow).toContainText("₹4,200.00");
    await expect(vendorRow).toContainText("PAID");
  });
});
