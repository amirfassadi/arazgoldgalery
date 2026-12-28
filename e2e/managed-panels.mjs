import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const input = JSON.parse(readFileSync(0, "utf8"));
const executablePath = process.env.SMARTCORE_BROWSER_EXECUTABLE;
const browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });

async function signIn(contact, password) {
  const context = await browser.newContext({ ignoreHTTPSErrors: true, locale: "fa-IR" });
  const page = await context.newPage();
  await page.goto(input.origin);
  await page.locator("#mobile").fill(contact);
  await page.locator("#password").fill(password);
  await page.locator("#login-button").click();
  await page.locator("#dashboard").waitFor({ state: "visible" });
  return page;
}

async function clickAndRead(page, selector, pathname) {
  const [response] = await Promise.all([
    page.waitForResponse((candidate) => new URL(candidate.url()).pathname === pathname),
    page.locator(selector).click(),
  ]);
  assert.equal(response.status(), 200, pathname);
  return response.json();
}

try {
  const owner = await signIn(input.mobile, input.password);
  const selectBusiness = owner.locator(`#business-list button[data-business-id="${input.businessId}"]`);
  await selectBusiness.click();
  await owner.locator("#customer-admin-panel").waitFor({ state: "visible" });
  await owner.locator("#purchase-document-panel").waitFor({ state: "visible" });

  const customers = await clickAndRead(owner, "#load-customers-button", "/bff/business/customers/list");
  assert.ok(customers.customers.length, "Expected at least one seeded customer");
  const customer = await clickAndRead(owner, "#customer-list li:first-child button", "/bff/business/customers/detail");
  await owner.locator("#customer-detail-fields").waitFor({ state: "visible" });
  assert.equal(await owner.locator("#customer-detail-id").textContent(), customer.customer.personId);

  const purchases = await clickAndRead(owner, "#load-purchase-documents-button", "/bff/business/purchase-documents/list");
  const opening = purchases.documents.find((document) => document.documentReference === "TEST-OPENING-0001");
  assert.ok(opening, "Expected the opening document created by the HTTP fixture");
  const [response] = await Promise.all([
    owner.waitForResponse((candidate) => new URL(candidate.url()).pathname === "/bff/business/purchase-documents/read"),
    owner.locator("#purchase-document-list").getByRole("button", { name: /TEST-OPENING-0001/ }).click(),
  ]);
  assert.equal(response.status(), 200);
  await owner.locator("#purchase-document-detail-fields").waitFor({ state: "visible" });
  assert.equal(await owner.locator("#purchase-document-detail-id").textContent(), opening.documentId);
  const total = await owner.locator("#purchase-document-detail-total").textContent();
  assert.ok(opening.cost && typeof opening.cost.totalAmountIrr === "string",
    "Expected purchase document cost.totalAmountIrr");
  assert.ok(total.includes(new Intl.NumberFormat("fa-IR").format(BigInt(opening.cost.totalAmountIrr))));

  const viewer = await signIn(input.nonOwnerEmail, input.nonOwnerPassword);
  await viewer.locator(`#business-list button[data-business-id="${input.businessId}"]`).click();
  await viewer.waitForFunction((businessId) => {
    const detail = document.querySelector("#detail-id");
    return detail?.textContent === businessId && detail.getClientRects().length > 0;
  }, input.businessId);
  await viewer.locator("#customer-admin-panel").waitFor({ state: "hidden" });
  await viewer.locator("#purchase-document-panel").waitFor({ state: "hidden" });
  console.log("ARAZ MANAGED PANELS CHROMIUM PASS: owner customer and purchase details rendered; non-owner panels hidden.");
} finally {
  await browser.close();
}
