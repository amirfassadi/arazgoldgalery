import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright";

const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);
const fixture = JSON.parse(Buffer.concat(chunks).toString());
const browser = await chromium.launch({
  headless: true,
  ...(process.env.SMARTCORE_BROWSER_EXECUTABLE
    ? { executablePath: process.env.SMARTCORE_BROWSER_EXECUTABLE }
    : {}),
  args: ["--ignore-certificate-errors"],
});
const contexts = [];
let stage = "start";

async function newPage() {
  const context = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 } });
  contexts.push(context);
  return { context, page: await context.newPage() };
}

async function login(page, account, invitationLink) {
  await page.goto(invitationLink ?? fixture.origin, { waitUntil: "networkidle" });
  await page.locator("#mobile").fill(account.mobile);
  await page.locator("#password").fill(account.password);
  await page.locator("#login-button").click();
  await page.locator("#dashboard").waitFor({ state: "visible", timeout: 15_000 });
}

async function issue(page, contact) {
  await page.locator("#invitation-contact").fill(contact);
  await page.locator("#issue-invitation-button").click();
  await page.waitForFunction(() => {
    const field = document.querySelector("#invitation-link");
    return field && field.value.length > 0;
  }, null, { timeout: 15_000 });
  const link = await page.locator("#invitation-link").inputValue();
  assert.match(link, /#invite=[A-Za-z0-9_-]{43}$/);
  return link;
}

async function csrfPost(page, path, body) {
  return page.evaluate(async ({ path, body }) => {
    const csrfResponse = await fetch("/bff/csrf", { credentials: "same-origin", cache: "no-store" });
    const csrf = await csrfResponse.json();
    const response = await fetch(path, {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf.requestToken },
      body: JSON.stringify(body),
    });
    return { status: response.status, payload: await response.json() };
  }, { path, body });
}

async function acceptInvitation(account, link) {
  const { page } = await newPage();
  await page.goto(link, { waitUntil: "networkidle" });
  await page.locator("#invitation-panel").waitFor({ state: "visible" });
  await page.locator("#mobile").fill(account.mobile);
  await page.locator("#password").fill(account.password);
  await page.locator("#login-button").click();
  await page.locator("#dashboard").waitFor({ state: "visible", timeout: 15_000 });
  await page.locator("#invitation-disclosure-consent").check();
  await page.locator("#accept-invitation-button").click();
  return page;
}

function registrationFixture(contact) {
  const output = execFileSync(process.env.SMARTCORE_BROWSER_DOTNET, [
    process.env.SMARTCORE_BROWSER_REGISTRATION_FIXTURE,
    "--browser-registration-fixture",
  ], {
    encoding: "utf8",
    input: `${JSON.stringify({
      Connection: process.env.SMARTCORE_BROWSER_REGISTRATION_CONNECTION,
      MacKey: process.env.SMARTCORE_BROWSER_REGISTRATION_MAC_KEY,
      MaterialKey: process.env.SMARTCORE_BROWSER_REGISTRATION_MATERIAL_KEY,
      Action: "Inspect",
      Contact: contact,
    })}\n`,
    env: { ...process.env, SMARTCORE_TEST_ALLOW_RESET: "yes" },
    timeout: 30_000,
  });
  return JSON.parse(output.trim().split(/\r?\n/).pop());
}

async function registrationCode(contact) {
  let registration;
  for (let attempt = 0; attempt < 30; attempt += 1) {
    try {
      registration = registrationFixture(contact);
      if (registration.Verification) break;
    } catch (error) {
      if (attempt === 29) throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  assert(registration?.Verification, "BFF registration did not create an Identity verification session");
  const response = await fetch(
    `${process.env.SMARTCORE_BROWSER_REGISTRATION_IDENTITY_ORIGIN}/dev/inbox/${registration.Verification}`,
    { headers: { "X-Dev-Inbox-Key": process.env.SMARTCORE_BROWSER_REGISTRATION_INBOX_KEY } },
  );
  assert.equal(response.status, 200, "The isolated Identity test inbox did not return the OTP");
  return { code: (await response.json()).code, registrationFixture };
}

try {
  const { page: ownerPage } = await newPage();
  stage = "owner login";
  await login(ownerPage, fixture.owner);
  const ownerBusiness = ownerPage.locator(
    `#business-list button[data-business-id="${fixture.businessId}"]`,
  );
  await ownerBusiness.waitFor({ state: "visible" });
  await ownerBusiness.click();
  await ownerPage.locator(
    `#business-list button[data-business-id="${fixture.businessId}"][aria-current="true"]`,
  ).waitFor();

  stage = "foreign Business and forged actor rejection";
  const crossBusiness = await csrfPost(ownerPage, "/bff/business/invitations/issue", {
    businessId: fixture.otherBusinessId,
    purpose: "CUSTOMER",
    recipientProofMethod: "VerifiedMobile",
    recipientContact: fixture.invitees.approve.mobile,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  });
  assert.notEqual(crossBusiness.status, 201, "A browser-selected foreign Business must not grant issue permission");
  const malformed = await csrfPost(ownerPage, "/bff/business/invitations/issue", {
    businessId: fixture.businessId,
    purpose: "CUSTOMER",
    recipientProofMethod: "VerifiedMobile",
    recipientContact: fixture.invitees.approve.mobile,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    inviterPersonId: fixture.invitees.approve.personId,
  });
  assert.equal(malformed.status, 400, "The browser cannot submit inviter identity");

  stage = "issue and accept";
  const validLink = await issue(ownerPage, fixture.invitees.approve.mobile);
  const customerPage = await acceptInvitation(fixture.invitees.approve, validLink);
  await customerPage.locator("#relationship-status-panel").waitFor({ state: "visible" });
  await customerPage.getByText("در انتظار تأیید معرف", { exact: false }).waitFor();
  assert.equal(await customerPage.locator("#business-list button").count(), 0,
    "A pending CUSTOMER must not appear as an authorized Business membership");

  stage = "idempotent acceptance and self-approval denial";
  const acceptedToken = new URL(validLink).hash.slice("#invite=".length);
  const replay = await csrfPost(customerPage, "/bff/business/invitations/accept", { token: acceptedToken });
  assert.equal(replay.status, 200);
  assert.equal(replay.payload.idempotent, true);
  assert.equal(replay.payload.businessId, fixture.businessId);

  const selfDecision = await csrfPost(customerPage, "/bff/business/customers/introducer-approval", {
    businessId: fixture.businessId,
    customerPersonId: fixture.invitees.approve.personId,
  });
  assert.equal(selfDecision.status, 409, "A CUSTOMER cannot approve their own relationship");

  if (fixture.approvalEnabled) {
    stage = "pending introductions BFF list";
    const pending = await csrfPost(ownerPage, "/bff/business/customers/introductions", {
      businessId: fixture.businessId,
    });
    assert.equal(pending.status, 200, `Pending-introductions route returned HTTP ${pending.status}`);
    assert(pending.payload.customerPersonIds.includes(fixture.invitees.approve.personId),
      "The original introducer must see the pending customer");
    const customerSummary = pending.payload.customers.find((item) =>
      item.personId === fixture.invitees.approve.personId);
    assert.equal(customerSummary.displayName, fixture.invitees.approve.displayName);
    assert.equal(customerSummary.verifiedMobile, fixture.invitees.approve.mobile);
    assert.equal(customerSummary.relationshipStatus, "PendingApproval");
    assert.equal(customerSummary.invitationPermissionEnabled, false);

    stage = "render pending introductions";
    await ownerPage.locator("#refresh-introductions-button").click();
    const approvalRow = ownerPage.locator("#pending-introductions > li")
      .filter({ hasText: fixture.invitees.approve.displayName });
    await approvalRow.waitFor({ state: "visible" });
    const approvalText = await approvalRow.innerText();
    assert(approvalText.includes(fixture.invitees.approve.mobile),
      "The original introducer must see the verified mobile after disclosure");
    stage = "approve through Araz UI";
    await approvalRow.getByRole("button", { name: "تأیید" }).click();
    await ownerPage.getByText("معرفی مشتری تأیید شد.", { exact: true }).waitFor();
    stage = "refresh approved relationship status";
    await customerPage.locator("#refresh-relationship-status-button").click();
    await customerPage.getByText("معرف شما را تأیید کرده است", { exact: false }).waitFor();
    await ownerPage.locator("#refresh-introductions-button").click();
    const activeIntroduction = ownerPage.locator("#pending-introductions > li")
      .filter({ hasText: fixture.invitees.approve.displayName });
    await activeIntroduction.waitFor({ state: "visible" });
    assert((await activeIntroduction.innerText()).includes("عضویت فعال"));
    stage = "grant and revoke invitation permission through Araz UI";
    await activeIntroduction.getByRole("button", { name: "اعطای مجوز دعوت" }).click();
    await ownerPage.getByText("مجوز دعوت برای مشتری فعال شد.", { exact: true }).waitFor();
    const grantedIntroduction = await csrfPost(ownerPage, "/bff/business/customers/introductions", {
      businessId: fixture.businessId,
    });
    const grantedCustomer = grantedIntroduction.payload.customers.find((item) =>
      item.personId === fixture.invitees.approve.personId);
    assert.equal(grantedCustomer.invitationPermissionEnabled, true);
    await activeIntroduction.getByRole("button", { name: "لغو مجوز دعوت" }).click();
    await ownerPage.getByText("مجوز دعوت مشتری لغو شد.", { exact: true }).waitFor();
    const revokedIntroduction = await csrfPost(ownerPage, "/bff/business/customers/introductions", {
      businessId: fixture.businessId,
    });
    const revokedCustomer = revokedIntroduction.payload.customers.find((item) =>
      item.personId === fixture.invitees.approve.personId);
    assert.equal(revokedCustomer.invitationPermissionEnabled, false);
    const foreignIntroductions = await csrfPost(ownerPage, "/bff/business/customers/introductions", {
      businessId: fixture.otherBusinessId,
    });
    assert.equal(foreignIntroductions.status, 200);
    assert.deepEqual(foreignIntroductions.payload.customers, [],
      "An introducer must not read another Business's customer details");
    const customerIntroductions = await csrfPost(customerPage, "/bff/business/customers/introductions", {
      businessId: fixture.businessId,
    });
    assert.equal(customerIntroductions.status, 200);
    assert.deepEqual(customerIntroductions.payload.customers, [],
      "A customer must not read the introducer's customer details");

    stage = "issue second invitation";
    const rejectLink = await issue(ownerPage, fixture.invitees.reject.mobile);
    stage = "accept second invitation";
    const rejectedPage = await acceptInvitation(fixture.invitees.reject, rejectLink);
    await rejectedPage.locator("#relationship-status-panel").waitFor({ state: "visible" });
    stage = "verify second pending introduction";
    const rejectionPending = await csrfPost(ownerPage, "/bff/business/customers/introductions", {
      businessId: fixture.businessId,
    });
    assert.equal(rejectionPending.status, 200, `Pending-introductions route returned HTTP ${rejectionPending.status}`);
    assert(rejectionPending.payload.customerPersonIds.includes(fixture.invitees.reject.personId),
      "The second invited Person must be pending before rejection");
    stage = "render second pending introduction";
    await ownerPage.locator("#refresh-introductions-button").click();
    const rejectionRow = ownerPage.locator("#pending-introductions > li")
      .filter({ hasText: fixture.invitees.reject.mobile });
    await rejectionRow.waitFor({ state: "visible" });
    assert((await rejectionRow.innerText()).includes(fixture.invitees.reject.mobile),
      "The original introducer must see the verified mobile after disclosure");
    stage = "reject through Araz UI";
    await rejectionRow.getByRole("button", { name: "رد" }).click();
    await rejectionRow.waitFor({ state: "detached" });
    const rejectedStatus = await csrfPost(rejectedPage, "/bff/business/customers/relationship-status", {
      businessId: fixture.businessId,
    });
    assert.equal(rejectedStatus.status, 200);
    assert.equal(rejectedStatus.payload.status, "Rejected");
    stage = "refresh rejected relationship status";
    await rejectedPage.locator("#refresh-relationship-status-button").click();
    await rejectedPage.getByText("معرف درخواست را رد کرده است", { exact: false }).waitFor();
  }

  stage = "issue invitation to a new Identity registration";
  const newUserLink = await issue(ownerPage, fixture.invitees.newUser.mobile);
  const { page: newUserPage } = await newPage();
  const newUserConsole = [];
  newUserPage.on("console", (entry) => newUserConsole.push(entry.text()));
  newUserPage.on("pageerror", (error) => newUserConsole.push(error.message));
  await newUserPage.goto(newUserLink, { waitUntil: "networkidle" });
  await newUserPage.locator("#registration-form").waitFor({ state: "visible" });
  const linkToken = new URL(newUserLink).hash.slice("#invite=".length);
  await newUserPage.waitForFunction(() => location.hash === "");
  const browserExposure = await newUserPage.evaluate(() => ({
    url: location.href,
    localStorage: localStorage.length,
    sessionStorage: sessionStorage.length,
  }));
  assert(!browserExposure.url.includes(linkToken), "Invitation token remained in the browser URL");
  assert.equal(browserExposure.localStorage, 0, "Invitation token or credentials were stored in localStorage");
  assert.equal(browserExposure.sessionStorage, 0, "Invitation token or credentials were stored in sessionStorage");

  stage = "register new invitee through the Identity BFF";
  await newUserPage.locator("#registration-display-name").fill(fixture.invitees.newUser.displayName);
  await newUserPage.locator("#registration-username")
    .fill(`invitee-${fixture.invitees.newUser.mobile.slice(-9)}`);
  await newUserPage.locator("#registration-mobile").fill(fixture.invitees.newUser.mobile);
  await newUserPage.locator("#registration-password").fill(fixture.invitees.newUser.password);
  // Report only the HTTP status and safe error code, never the request or response body.
  const [started] = await Promise.all([
    newUserPage.waitForResponse((response) => new URL(response.url()).pathname === "/bff/register"),
    newUserPage.locator("#registration-submit").click(),
  ]);
  const startCode = started.status() === 202 ? "" : (await started.json().catch(() => ({}))).code;
  assert.equal(started.status(), 202, `Registration start returned HTTP ${started.status()} ${
    /^[A-Z_]{1,64}$/.test(startCode) ? startCode : "UNKNOWN"}`);
  await newUserPage.locator("#registration-verification-form").waitFor({ state: "visible" });
  const { code, registrationFixture: inspectRegistration } =
    await registrationCode(fixture.invitees.newUser.mobile);
  await newUserPage.locator("#registration-code").fill(code);
  await newUserPage.locator("#registration-verify").click();
  await newUserPage.locator("#registration-panel").waitFor({ state: "hidden", timeout: 20_000 });
  const newPerson = inspectRegistration(fixture.invitees.newUser.mobile);
  assert.match(newPerson.PersonId, /^[0-9a-f-]{36}$/i);
  assert.equal(await newUserPage.evaluate(() => location.hash), "");
  assert.equal(await newUserPage.evaluate(() => localStorage.length + sessionStorage.length), 0);

  stage = "login and accept with the registered Identity Person";
  await newUserPage.locator("#mobile").fill(fixture.invitees.newUser.mobile);
  await newUserPage.locator("#password").fill(fixture.invitees.newUser.password);
  await newUserPage.locator("#login-button").click();
  await newUserPage.locator("#dashboard").waitFor({ state: "visible", timeout: 15_000 });
  const me = await csrfPost(newUserPage, "/bff/me", {});
  assert.equal(me.status, 200);
  assert.equal(Object.hasOwn(me.payload.person, "personId"), false,
    "The browser must not receive Identity's internal Person identifier");
  await newUserPage.locator("#invitation-disclosure-consent").check();
  await newUserPage.locator("#accept-invitation-button").click();
  await newUserPage.locator("#relationship-status-panel").waitFor({ state: "visible" });
  await newUserPage.getByText("در انتظار تأیید معرف", { exact: false }).waitFor();
  const newUserToken = new URL(newUserLink).hash.slice("#invite=".length);
  const newUserReplay = await csrfPost(newUserPage, "/bff/business/invitations/accept", { token: newUserToken });
  assert.equal(newUserReplay.status, 200);
  assert.equal(newUserReplay.payload.idempotent, true);
  assert.equal(newUserReplay.payload.businessId, fixture.businessId);
  assert.equal(await newUserPage.evaluate(() => location.hash), "");
  assert.equal(await newUserPage.evaluate(() => localStorage.length + sessionStorage.length), 0);
  for (const secret of [linkToken, fixture.invitees.newUser.password, code]) {
    assert(!newUserPage.url().includes(secret), "Invitation or registration secret remained in the browser URL");
    assert(!newUserConsole.some((entry) => entry.includes(secret)), "Invitation or registration secret reached browser logs");
  }
  process.stdout.write(`ARAZ_NEW_INVITATION_ACCEPTED ${JSON.stringify({ personId: newPerson.PersonId })}\n`);

  stage = "revoke invitation after new-user registration";
  const revokedMobile = `+989${String(randomInt(1_000_000_000)).padStart(9, "0")}`;
  const revokedPassword = "private revoked invitation test password";
  const revokedLink = await issue(ownerPage, revokedMobile);
  const { page: revokedPage } = await newPage();
  const revokedConsole = [];
  revokedPage.on("console", (entry) => revokedConsole.push(entry.text()));
  revokedPage.on("pageerror", (error) => revokedConsole.push(error.message));
  await revokedPage.goto(revokedLink, { waitUntil: "networkidle" });
  await revokedPage.locator("#registration-form").waitFor({ state: "visible" });
  const revokedToken = new URL(revokedLink).hash.slice("#invite=".length);
  assert.equal(await revokedPage.evaluate(() => location.hash), "");
  await revokedPage.locator("#registration-display-name").fill("Revoked invitation fixture");
  await revokedPage.locator("#registration-username").fill(`revoked-${revokedMobile.slice(-9)}`);
  await revokedPage.locator("#registration-mobile").fill(revokedMobile);
  await revokedPage.locator("#registration-password").fill(revokedPassword);
  await revokedPage.locator("#registration-submit").click();
  await revokedPage.locator("#registration-verification-form").waitFor({ state: "visible" });
  const { code: revokedCode } = await registrationCode(revokedMobile);
  await revokedPage.locator("#registration-code").fill(revokedCode);
  await revokedPage.locator("#registration-verify").click();
  await revokedPage.locator("#registration-panel").waitFor({ state: "hidden", timeout: 20_000 });
  await ownerPage.locator("#revoke-invitation-button").click();
  await ownerPage.getByText("دعوت باطل شد", { exact: false }).waitFor();
  await revokedPage.locator("#mobile").fill(revokedMobile);
  await revokedPage.locator("#password").fill(revokedPassword);
  await revokedPage.locator("#login-button").click();
  await revokedPage.locator("#dashboard").waitFor({ state: "visible", timeout: 15_000 });
  await revokedPage.locator("#invitation-disclosure-consent").check();
  await revokedPage.locator("#accept-invitation-button").click();
  await revokedPage.getByText("دعوت معتبر نیست، منقضی شده یا پیش‌تر استفاده شده است.", { exact: true }).waitFor();
  assert.equal(await revokedPage.evaluate(() => location.hash), "");
  assert.equal(await revokedPage.evaluate(() => localStorage.length + sessionStorage.length), 0);
  for (const secret of [revokedToken, revokedPassword, revokedCode]) {
    assert(!revokedPage.url().includes(secret), "Revoked invitation or registration secret remained in the browser URL");
    assert(!revokedConsole.some((entry) => entry.includes(secret)), "Revoked invitation or registration secret reached browser logs");
  }

  stage = "invalid BFF session rejection";
  const unauthenticated = await newPage();
  await unauthenticated.page.goto(fixture.origin, { waitUntil: "networkidle" });
  const noSession = await csrfPost(unauthenticated.page, "/bff/business/invitations/accept", { token: acceptedToken });
  assert.equal(noSession.status, 401, "Invitation acceptance requires a valid BFF session");

  process.stdout.write(fixture.approvalEnabled
    ? "ARAZ INVITATION CHROMIUM PASS: owner-only issue, foreign-Business and forged-actor rejection, contact-bound acceptance, idempotent retry, pending access denial, self-approval denial, audited approval/rejection routes, relationship status refresh, revocation and invalid-session rejection.\n"
    : "ARAZ INVITATION CHROMIUM PASS: owner-only issue, foreign-Business and forged-actor rejection, contact-bound acceptance, idempotent retry, pending access denial, self-approval denial, revocation and invalid-session rejection. Approval/rejection require the isolated Growth receiver.\n");
} catch (error) {
  const detail = error?.message?.startsWith("Registration start returned HTTP ") ? ` (${error.message})` : "";
  process.stderr.write(`ARAZ INVITATION CHROMIUM FAIL at ${stage}: ${error?.name ?? "unknown error"}${detail}\n`);
  process.exitCode = 1;
} finally {
  for (const context of contexts) await context.close();
  await browser.close();
}
