import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const credentialPath = process.argv[2] ?? process.env.ARAZ_PREVIEW_CREDENTIAL_FILE;
const origin = process.env.ARAZ_PREVIEW_ORIGIN ?? "https://localhost:7443";

if (!credentialPath) {
  throw new Error("Provide the private one-time reviewer credential file path.");
}

const credentials = JSON.parse(readFileSync(credentialPath, "utf8"));
assert.equal(typeof credentials.email, "string");
assert.equal(typeof credentials.password, "string");

const browser = await chromium.launch({
  headless: true,
  ...(process.env.SMARTCORE_BROWSER_EXECUTABLE
    ? { executablePath: process.env.SMARTCORE_BROWSER_EXECUTABLE }
    : {}),
  args: ["--ignore-certificate-errors"],
});

let stage = "browser startup";
const sensitiveValues = [credentials.email, credentials.password];
try {
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.name));

  stage = "loading preview UI";
  await page.goto(origin, { waitUntil: "networkidle" });
  assert.equal(await page.locator("#preview-limits").isVisible(), true);
  assert.equal(await page.locator("#login-panel").isVisible(), true);
  assert.equal(await page.locator("#registration-panel").isVisible(), false);
  assert.equal(await page.locator("#invitation-panel").isVisible(), false);

  stage = "checking preview capabilities";
  const capabilitiesResponse = await context.request.get(`${origin}/bff/preview-capabilities`);
  assert.equal(capabilitiesResponse.status(), 200);
  const capabilities = await capabilitiesResponse.json();
  assert.equal(capabilities.reviewerAccountsOnly, true);
  assert.equal(capabilities.registrationEnabled, false);
  assert.equal(capabilities.recoveryEnabled, false);
  assert.equal(capabilities.invitationAcceptanceEnabled, false);
  assert.equal(capabilities.invitationIssuanceEnabled, false);
  assert.equal(capabilities.tradingEnabled, false);

  stage = "checking disabled routes";
  for (const route of [
    "/bff/register",
    "/bff/register/verify",
    "/bff/register/resend",
    "/bff/register/setup",
    "/bff/register/complete",
    "/bff/password/change",
    "/bff/password/reset",
    "/bff/password/reset/complete",
    "/bff/recovery/enroll",
    "/bff/platform-referrals/issue",
    "/bff/trading/transactions",
  ]) {
    const response = await context.request.post(`${origin}${route}`, {
      headers: { Origin: origin },
      data: {},
    });
    assert.equal(response.status(), 404);
  }
  for (const route of ["/auth/register", "/dev/inbox", "/operator"]) {
    const response = await context.request.get(`${origin}${route}`);
    assert.equal(response.status(), 404);
  }

  stage = "logging in reviewer";
  await page.locator("#mobile").fill(credentials.email);
  await page.locator("#password").fill(credentials.password);
  await page.locator("#login-button").click();
  await page.locator("#dashboard").waitFor({ state: "visible", timeout: 15_000 });
  assert.equal(await page.locator("#preview-dashboard-note").isVisible(), true);

  stage = "checking session protections";
  const sessionCookie = (await context.cookies(origin))
    .find((cookie) => cookie.name === "__Host-smartcore-session");
  assert.ok(sessionCookie);
  sensitiveValues.push(sessionCookie.value);
  assert.equal(sessionCookie.httpOnly, true);
  assert.equal(sessionCookie.secure, true);
  assert.equal(sessionCookie.sameSite, "Lax");
  assert.equal(sessionCookie.path, "/");
  assert.equal(sessionCookie.domain, "localhost");
  assert.equal(await page.locator("#invitation-panel").isVisible(), false);
  assert.equal(await page.locator("#invitation-management-panel").isVisible(), false);
  assert.deepEqual(await page.evaluate(() => ({
    local: localStorage.length,
    session: sessionStorage.length,
  })), { local: 0, session: 0 });

  stage = "checking authenticated disabled invitation endpoint";
  const csrfForDisabledOperation = await context.request.get(`${origin}/bff/csrf`);
  assert.equal(csrfForDisabledOperation.status(), 200);
  const { requestToken: disabledOperationToken } = await csrfForDisabledOperation.json();
  sensitiveValues.push(disabledOperationToken);
  const disabledInvitation = await context.request.post(
    `${origin}/bff/business/invitations/accept`,
    {
      headers: { Origin: origin, "X-CSRF-Token": disabledOperationToken },
      data: { token: "A".repeat(43) },
    },
  );
  assert.equal(disabledInvitation.status(), 503);

  stage = "checking Origin and CSRF enforcement";
  const crossOrigin = await context.request.post(`${origin}/bff/login`, {
    headers: { Origin: "https://attacker.invalid" },
    data: { email: "not-a-reviewer@invalid.test", password: "invalid-test-value" },
  });
  assert.equal(crossOrigin.status(), 403);

  const missingCsrf = await context.request.post(`${origin}/bff/me`, {
    headers: { Origin: origin },
    data: {},
  });
  assert.equal(missingCsrf.status(), 403);

  stage = "logging out reviewer";
  await page.locator("#logout-button").click();
  await page.locator("#login-panel").waitFor({ state: "visible" });
  assert.equal(await page.locator("#dashboard").isVisible(), false);

  stage = "clearing post-logout cookies";
  await context.clearCookies();
  stage = "restoring stale session cookie";
  await context.addCookies([{
    name: sessionCookie.name,
    value: sessionCookie.value,
    url: origin,
    httpOnly: true,
    secure: true,
    sameSite: "Lax",
  }]);
  stage = "getting post-logout CSRF token";
  const csrfResponse = await context.request.get(`${origin}/bff/csrf`);
  assert.equal(csrfResponse.status(), 200);
  const { requestToken } = await csrfResponse.json();
  sensitiveValues.push(requestToken);
  stage = "replaying revoked session";
  const staleSession = await context.request.post(`${origin}/bff/me`, {
    headers: { Origin: origin, "X-CSRF-Token": requestToken },
    data: {},
  });
  assert.equal(staleSession.status(), 401);

  stage = "checking unprovisioned account rejection";
  await context.clearCookies();
  await page.locator("#mobile").fill("not-a-reviewer@invalid.test");
  await page.locator("#password").fill("invalid-test-value");
  await page.locator("#login-button").click();
  await page.locator("#login-panel").waitFor({ state: "visible" });
  assert.equal(await page.locator("#dashboard").isVisible(), false);
  assert.deepEqual(pageErrors, []);
  await context.close();
  process.stdout.write("Protected preview Chromium PASS: reviewer login/logout, stale-session rejection, secure cookie, disabled routes, Origin/CSRF enforcement, and no browser credential storage.\n");
} catch (failure) {
  const detail = sensitiveValues.reduce(
    (message, value) => message.replaceAll(value, "[redacted]"),
    String(failure?.message ?? ""),
  ).slice(0, 240);
  process.stderr.write(`Protected preview Chromium failed (${failure?.name ?? "Error"} at ${stage}): ${detail}\n`);
  process.exitCode = 1;
} finally {
  await browser.close();
}
