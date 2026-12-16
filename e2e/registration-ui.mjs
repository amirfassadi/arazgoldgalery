// Isolated UI contract checks with a mocked same-origin BFF. No Identity/DB/SMS acceptance.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const publicRoot = new URL("../public/", import.meta.url);
const server = createServer(async (request, response) => {
  const pathname = new URL(request.url, "http://localhost").pathname;
  if (!/^\/[A-Za-z0-9_.-]*$/.test(pathname)) { response.writeHead(404).end(); return; }
  try {
    const file = new URL(pathname === "/" ? "index.html" : pathname.slice(1), publicRoot);
    const content = await readFile(fileURLToPath(file));
    const type = pathname.endsWith(".js") ? "text/javascript" : pathname.endsWith(".css") ? "text/css" : "text/html";
    response.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" }).end(content);
  } catch { response.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
let browser;
const password = "Araz isolated fixture password 42";
const token = "a".repeat(43);
let passed = 0;

async function fixture({ enabled = true, invite = false, handler, mobile = false } = {}) {
  const context = await browser.newContext();
  const page = await context.newPage();
  page.setDefaultTimeout(7000);
  const errors = [];
  const calls = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/bff/**", async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const body = request.method() === "POST" ? request.postDataJSON() : undefined;
    calls.push({ path, body });
    let status = 200;
    let payload;
    if (path === "/bff/preview-capabilities") {
      payload = Object.fromEntries(["reviewerAccountsOnly", "registrationEnabled", "recoveryEnabled", "businessReadEnabled",
        "invitationAcceptanceEnabled", "invitationIssuanceEnabled", "introducerReviewEnabled", "inventoryWriteEnabled",
        "tradingEnabled", "businessCapabilityConfigurationEnabled", "businessCreationEnabled", "commerceCatalogEnabled"]
        .map(flag => [flag, flag === "registrationEnabled" ? enabled : flag === "invitationAcceptanceEnabled" ? invite : false]));
      payload.reviewerAccountsOnly = !enabled;
    } else if (path === "/bff/csrf") payload = { requestToken: "t".repeat(43) };
    else if (path === "/bff/me") { status = 401; payload = { code: "UNAUTHORIZED" }; }
    else if (path === "/bff/login") payload = { person: { displayName: "آزمون" } };
    else if (path === "/bff/register" && !/^[A-Za-z0-9_.-]{3,32}$/.test(body.username ?? "")) {
      status = 400; payload = { code: "VALIDATION_FAILED" };
    } else if (path === "/bff/register") {
      status = 202;
      // Zero is a fixture-only cooldown so resend can be checked without a one-minute wait.
      payload = { status: "AwaitingVerification", expiresAt: new Date(Date.now() + 60_000).toISOString(), resendAfterSeconds: 0 };
    } else if (path === "/bff/register/verify") payload = { status: "Ready" };
    else if (path === "/bff/register/resend") { status = 202; payload = { status: "Accepted", resendAfterSeconds: 60 }; }
    else { status = 404; payload = { code: "NOT_FOUND" }; }
    const override = await handler?.({ path, body, calls, page });
    if (override?.abort) { await route.abort(); return; }
    if (override) { status = override.status ?? status; payload = override.payload ?? payload; }
    await route.fulfill({ status, contentType: "application/json", body: JSON.stringify(payload) });
  });
  await page.goto(origin + (invite ? `/#invite=${token}` : "/"), { waitUntil: "networkidle" });
  async function start() {
    if (!mobile) {
      const username = page.locator("#registration-username");
      if (await username.inputValue() === "") await username.fill("araz.user-1");
    }
    await page.locator("#registration-display-name").fill("آزمون آراز");
    await page.locator("#registration-mobile").fill(mobile ? "+989121234567" : "fixture@example.test");
    await page.locator("#registration-password").fill(password);
    await page.locator("#registration-submit").click();
  }
  async function verify() {
    await page.locator("#registration-code").fill("۱۲۳۴۵۶");
    await page.locator("#registration-verify").click();
  }
  async function close() { assert.deepEqual(errors, []); await context.close(); passed += 1; }
  return { context, page, calls, start, verify, close };
}

try {
  browser = await chromium.launch({ headless: true,
    ...(process.env.SMARTCORE_BROWSER_EXECUTABLE ? { executablePath: process.env.SMARTCORE_BROWSER_EXECUTABLE } : {}) });

  // Email + username, explicit login, invitation remains in memory without browser storage.
  {
    const f = await fixture({ invite: true });
    await f.page.locator("#registration-username").fill("araz.user-1");
    await f.start();
    await f.page.locator("#registration-verification-form").waitFor({ state: "visible" });
    const start = f.calls.find(call => call.path === "/bff/register").body;
    assert.equal(start.email, "fixture@example.test");
    assert.equal(start.username, "araz.user-1");
    assert.equal(Object.hasOwn(start, "mobile"), false);
    assert.match(start.flowId, /^[A-Za-z0-9_-]{43}$/);
    assert.equal(await f.page.locator("#registration-password").inputValue(), "");
    await f.verify();
    await f.page.locator("#registration-panel").waitFor({ state: "hidden" });
    assert.equal(f.calls.some(call => call.path === "/bff/login"), false);
    assert.equal(f.calls.find(call => call.path === "/bff/register/verify").body.code, "123456");
    assert.equal(await f.page.locator("#mobile").inputValue(), "fixture@example.test");
    assert.equal(await f.page.locator("#registration-code").inputValue(), "");
    await f.page.locator("#password").fill(password);
    await f.page.locator("#login-button").click();
    await f.page.locator("#dashboard").waitFor({ state: "visible" });
    await f.page.locator("#invitation-disclosure-consent").check();
    assert.equal(await f.page.locator("#accept-invitation-button").isEnabled(), true);
    assert.deepEqual(await f.page.evaluate(() => [location.hash, localStorage.length, sessionStorage.length]), ["", 0, 0]);
    await f.close();
  }

  // Standalone mobile registration; username is required, validation matches BFF limits.
  {
    const f = await fixture({ mobile: true });
    assert.equal(await f.page.locator("#registration-panel").isVisible(), true);
    assert.equal(await f.page.locator("#registration-password").getAttribute("minlength"), "15");
    assert.equal(await f.page.locator("#registration-display-name").getAttribute("maxlength"), "100");
    // A blank username must be stopped in the browser: the BFF contract rejects such a request.
    await f.start();
    assert.equal(await f.page.locator("#registration-username").evaluate(input => input.validity.valueMissing), true);
    assert.equal(f.calls.some(call => call.path === "/bff/register"), false);
    await f.page.locator("#registration-username").fill("araz.user-2");
    await f.start();
    await f.page.locator("#registration-verification-form").waitFor({ state: "visible" });
    const start = f.calls.find(call => call.path === "/bff/register").body;
    assert.equal(start.mobile, "+989121234567");
    assert.equal(start.username, "araz.user-2");
    assert.equal(Object.hasOwn(start, "email"), false);
    await f.close();
  }

  // Existing-account outcome leads to explicit login, without claiming password replacement.
  {
    const f = await fixture({ handler: ({ path }) => path === "/bff/register/verify"
      ? { payload: { status: "SignInRequired" } } : undefined });
    await f.start(); await f.verify();
    await f.page.locator("#registration-panel").waitFor({ state: "hidden" });
    assert.match(await f.page.locator("#status").textContent(), /رمز فعلی/);
    assert.equal(f.calls.some(call => call.path === "/bff/login"), false);
    await f.close();
  }

  // Setup transition and ExistingWinner completion follow their distinct endpoints.
  {
    const f = await fixture({ handler: ({ path }) => {
      if (path === "/bff/register/verify") return { payload: { status: "SetupRequired" } };
      if (path === "/bff/register/setup") return { status: 202, payload: { status: "AwaitingSetup", expiresAt: new Date(Date.now() + 60_000).toISOString() } };
      if (path === "/bff/register/complete") return { status: 200, payload: { status: "Ready", credentialOutcome: "ExistingWinner" } };
    } });
    await f.start(); await f.verify();
    await f.page.getByRole("button", { name: "درخواست کد تنظیم رمز", exact: true }).waitFor();
    await f.page.locator("#registration-verify").click();
    await f.page.locator("#registration-new-password").waitFor({ state: "visible" });
    await f.page.locator("#registration-new-password").fill(password);
    await f.verify();
    await f.page.locator("#registration-panel").waitFor({ state: "hidden" });
    assert.equal(f.calls.find(call => call.path === "/bff/register/complete").body.newPassword, password);
    assert.match(await f.page.locator("#status").textContent(), /رمز فعلی/);
    assert.equal(await f.page.locator("#registration-new-password").inputValue(), "");
    await f.close();
  }

  // Pending remains unauthenticated; a later Ready response completes without auto login.
  {
    let verifyCount = 0;
    const f = await fixture({ handler: ({ path }) => path === "/bff/register/verify"
      ? { payload: { status: ++verifyCount === 1 ? "PendingCredential" : "Ready" } } : undefined });
    await f.start(); await f.verify();
    await f.page.waitForFunction(() => document.querySelector("#registration-status").textContent.includes("هنوز امکان ورود ندارد"));
    assert.equal(await f.page.locator("#dashboard").isVisible(), false);
    await f.page.locator("#registration-panel").waitFor({ state: "hidden" });
    assert.equal(f.calls.some(call => call.path === "/bff/login"), false);
    await f.close();
  }

  // Resend preserves the correlation flow and enforces returned cooldown.
  {
    const f = await fixture();
    await f.start();
    await f.page.locator("#registration-resend").click();
    await f.page.waitForFunction(() => document.querySelector("#registration-resend").disabled);
    assert.equal(f.calls.find(call => call.path === "/bff/register/resend").body.flowId,
      f.calls.find(call => call.path === "/bff/register").body.flowId);
    await f.page.locator("#registration-restart").click();
    await f.page.locator("#registration-form").waitFor({ state: "visible" });
    assert.equal(await f.page.locator("#registration-password").inputValue(), "");
    await f.close();
  }

  // A lost start response retries with the same flow unless the user changes the input.
  {
    let starts = 0;
    const f = await fixture({ handler: ({ path }) => path === "/bff/register" && ++starts === 1 ? { abort: true } : undefined });
    await f.start();
    await f.page.waitForFunction(() => document.querySelector("#registration-status").textContent.length > 0);
    await f.page.locator("#registration-submit").click();
    await f.page.locator("#registration-verification-form").waitFor({ state: "visible" });
    const requests = f.calls.filter(call => call.path === "/bff/register");
    assert.equal(requests[0].body.flowId, requests[1].body.flowId);
    await f.close();
  }

  // Server rate limits disable retry, and an expired proof requires a fresh flow.
  {
    let starts = 0;
    const f = await fixture({ handler: ({ path }) => {
      if (path !== "/bff/register") return;
      if (++starts === 1) return { status: 429, payload: { code: "RATE_LIMITED", retryAfterSeconds: 1 } };
      return { status: 202, payload: { status: "AwaitingVerification", expiresAt: new Date(Date.now() + 1200).toISOString(), resendAfterSeconds: 0 } };
    } });
    await f.start();
    await f.page.waitForFunction(() => document.querySelector("#registration-status").textContent.includes("تعداد درخواست"));
    assert.equal(await f.page.locator("#registration-submit").isDisabled(), true);
    await f.page.waitForFunction(() => !document.querySelector("#registration-submit").disabled);
    await f.page.locator("#registration-submit").click();
    await f.page.locator("#registration-verification-form").waitFor({ state: "visible" });
    await f.page.waitForFunction(() => document.querySelector("#registration-timing").textContent.includes("مهلت"));
    assert.equal(await f.page.locator("#registration-verify").isDisabled(), true);
    assert.equal(await f.page.locator("#registration-resend").isDisabled(), true);
    assert.equal(f.calls.some(call => call.path === "/bff/register/verify"), false);
    await f.page.locator("#registration-restart").click();
    await f.page.locator("#registration-form").waitFor({ state: "visible" });
    const requests = f.calls.filter(call => call.path === "/bff/register");
    assert.equal(requests[0].body.flowId, requests[1].body.flowId);
    await f.close();
  }

  // Disabled feature hides registration even with a valid invitation token.
  {
    const f = await fixture({ enabled: false, invite: true });
    assert.equal(await f.page.locator("#registration-panel").isVisible(), false);
    assert.equal(f.calls.some(call => call.path === "/bff/register"), false);
    await f.close();
  }
  {
    const owned = { id: "owned-shop", organizationId: "owner-organization", displayName: "Owned shop",
      status: "Active", defaultLocale: "fa", capabilities: ["COMMERCE"] };
    const member = { id: "member-shop", displayName: "Member shop",
      status: "Active", defaultLocale: "fa", capabilities: ["COMMERCE"] };
    const f = await fixture({ handler({ path, body }) {
      if (path === "/bff/preview-capabilities") {
        const enabledFlags = ["businessReadEnabled", "businessCustomerAdminEnabled", "purchaseDocumentsEnabled"];
        const disabledFlags = ["reviewerAccountsOnly", "registrationEnabled", "recoveryEnabled",
          "invitationAcceptanceEnabled", "invitationIssuanceEnabled", "introducerReviewEnabled",
          "inventoryWriteEnabled", "tradingEnabled", "businessCapabilityConfigurationEnabled",
          "businessCreationEnabled", "commerceCatalogEnabled"];
        return { payload: Object.fromEntries([
          ...enabledFlags.map((name) => [name, true]), ...disabledFlags.map((name) => [name, false]),
        ]) };
      }
      if (path === "/bff/me") return { status: 200, payload: { person: { displayName: "Fixture" } } };
      if (path === "/bff/business/capability-options")
        return { status: 200, payload: { capabilities: [{ key: "COMMERCE", dependencies: [] }] } };
      if (path === "/bff/business/list") return { status: 200, payload: { businesses: [owned, member] } };
      if (path === "/bff/business/read")
        return { status: 200, payload: { business: body.businessId === owned.id ? owned : member } };
    } });
    const ownedButton = f.page.locator('#business-list button[data-business-id="owned-shop"]');
    await ownedButton.waitFor({ state: "visible" }).catch(async (error) => {
      throw new Error(`${error.message}\nCalls: ${JSON.stringify(f.calls)}\n${await f.page.locator("body").innerText()}`);
    });
    await ownedButton.click();
    await f.page.locator("#customer-admin-panel").waitFor({ state: "visible" });
    await f.page.locator("#purchase-document-panel").waitFor({ state: "visible" });
    await f.page.locator('#business-list button[data-business-id="member-shop"]').click();
    await f.page.waitForFunction(() => document.querySelector("#detail-id")?.textContent === "member-shop");
    assert.equal(await f.page.locator("#customer-admin-panel").isVisible(), false);
    assert.equal(await f.page.locator("#purchase-document-panel").isVisible(), false);
    await f.close();
  }
  console.log(`PASS ${passed} isolated Araz UI scenarios (mocked BFF; no backend acceptance).`);
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
