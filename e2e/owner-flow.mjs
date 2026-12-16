import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const input = JSON.parse(readFileSync(0, "utf8"));
const origin = input.origin ?? process.env.ARAZ_E2E_ORIGIN ?? "https://localhost:7443";
const browser = await chromium.launch({
  headless: true,
  ...(process.env.SMARTCORE_BROWSER_EXECUTABLE
    ? { executablePath: process.env.SMARTCORE_BROWSER_EXECUTABLE }
    : {}),
  args: ["--ignore-certificate-errors"],
});

try {
  const context = await browser.newContext({
    ignoreHTTPSErrors: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
    locale: "fa-IR",
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.name));
  await page.goto(origin, { waitUntil: "networkidle" });
  assert.equal(
    await page.locator("html").getAttribute("dir"),
    "rtl",
    JSON.stringify({
      pageUrl: page.url(),
      title: await page.title(),
      html: (await page.locator("html").innerHTML().catch(() => "")).slice(0, 1500),
    }),
  );
  assert.equal(
    await page.locator("#login-panel").isVisible(),
    true,
    JSON.stringify({
      pageUrl: page.url(),
      title: await page.title(),
      body: (await page.locator("body").innerText().catch(() => "")).slice(0, 1000),
      html: (await page.locator("html").innerHTML().catch(() => "")).slice(0, 1500),
    }),
  );
  const previewCapabilitiesResponse = await page.evaluate(async () => {
    const response = await fetch("/bff/preview-capabilities", {
      credentials: "same-origin",
      cache: "no-store",
    });
    return { status: response.status, capabilities: await response.json() };
  });
  assert.equal(previewCapabilitiesResponse.status, 200);
  const reviewerAccountsOnly = previewCapabilitiesResponse.capabilities.reviewerAccountsOnly;
  assert.equal(typeof reviewerAccountsOnly, "boolean");
  assert.equal(await page.locator("#preview-limits").isVisible(), reviewerAccountsOnly);
  if (reviewerAccountsOnly) {
    assert.match(await page.locator("#preview-limits").innerText(), /داده‌ها آزمایشی هستند/);
    assert.match(await page.locator("#preview-limits").innerText(), /عملیات مالی.*غیرفعال‌اند/);
    assert.match(await page.locator("#preview-limits").innerText(), /SMS واقعی ارسال نمی‌شود/);
  }

  await page.locator("#mobile").fill(input.mobile);
  await page.locator("#password").fill(input.password);
  await page.locator("#login-button").click();
  await page.locator("#dashboard").waitFor({ state: "visible", timeout: 15_000 });
  await page.locator("#business-list").getByRole("button", { name: input.businessName }).waitFor({ state: "visible" });
  await page.waitForFunction(
    (businessName) => document.querySelector("#detail-name")?.textContent === businessName,
    input.businessName,
  );
  assert.equal(await page.locator("#detail-name").textContent(), input.businessName);
  assert.equal(await page.locator("#business-list button").count(), 1);
  assert.equal(await page.locator("#business-list button").getAttribute("data-business-id"), input.businessId);
  assert.equal(await page.locator("#capability-configuration-panel").isVisible(), true);

  const initialBusiness = await page.evaluate(async (businessId) => {
    const csrf = await fetch("/bff/csrf", { credentials: "same-origin", cache: "no-store" });
    const token = (await csrf.json()).requestToken;
    const response = await fetch("/bff/business/read", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": token },
      body: JSON.stringify({ businessId }),
    });
    return { status: response.status, payload: await response.json() };
  }, input.businessId);
  assert.equal(initialBusiness.status, 200);
  assert.ok(Array.isArray(initialBusiness.payload.business.capabilities));
  let initialCapabilities = [...initialBusiness.payload.business.capabilities];
  if (!initialCapabilities.includes("COMMERCE")) {
    const catalogCapabilities = [...initialCapabilities, "COMMERCE"];
    for (const checkbox of await page.locator("#business-configuration-capabilities input[type=checkbox]").all()) {
      await checkbox.uncheck();
    }
    for (const capability of catalogCapabilities) {
      await page.locator(`#business-configuration-capabilities input[value="${capability}"]`).check();
    }
    const configureRequest = page.waitForRequest(
      (request) => request.url().endsWith("/bff/business/capabilities"),
    );
    const configureResponse = page.waitForResponse(
      (response) => response.url().endsWith("/bff/business/capabilities"),
    );
    await page.locator("#save-capabilities-button").click();
    const [, response] = await Promise.all([configureRequest, configureResponse]);
    const payload = await response.json();
    assert.equal(response.status(), 200);
    assert.deepEqual(payload.capabilities, [...catalogCapabilities].sort());
    initialCapabilities = catalogCapabilities;
    await page.evaluate(() => {
      const status = document.querySelector("#status");
      status.textContent = "";
      status.hidden = true;
    });
    await page.locator("#commerce-catalog-panel").waitFor({ state: "visible" });
  }
  assert.ok(initialCapabilities.includes("COMMERCE"));
  assert.equal(await page.locator("#commerce-catalog-panel").isVisible(), true);
  const catalogSuffix = Date.now().toString(36);
  const createCatalogGold = async (karat, fineness, supersedesItemCode = null) => {
    await page.locator("#catalog-item-type").selectOption("GOLD");
    await page.locator("#catalog-karat-label").selectOption(karat);
    await page.locator("#catalog-fineness").selectOption(fineness);
    const code = supersedesItemCode
      ? `E2E-GOLD-REPLACEMENT-${catalogSuffix}`
      : `E2E-GOLD-${karat}-${catalogSuffix}`;
    await page.locator("#catalog-code").fill(code);
    await page.locator("#catalog-supersedes-code").fill(supersedesItemCode ?? "");
    assert.equal(await page.locator("#catalog-fineness").inputValue(), fineness);
    const requestWait = page.waitForRequest((request) => request.url().endsWith("/bff/business/catalog-items/create"));
    const responseWait = page.waitForResponse((response) =>
      response.url().endsWith("/bff/business/catalog-items/create"));
    await page.locator("#catalog-create-button").click();
    const [request, response] = await Promise.all([requestWait, responseWait]);
    const body = JSON.parse(request.postData() ?? "null");
    const requestHeaders = await request.allHeaders();
    const payload = await response.json();
    assert.equal(response.status(), 201);
    assert.deepEqual(Object.keys(body).sort(), ["businessId", "item"]);
    const expectedItemFields = [
      "code", "finenessPerThousand", "itemType", "karatLabel", "quantityStep", "unit",
      ...(supersedesItemCode ? ["supersedesItemCode"] : []),
    ].sort();
    assert.deepEqual(Object.keys(body.item).sort(), expectedItemFields);
    assert.equal(body.businessId, input.businessId);
    assert.equal(body.item.karatLabel, karat);
    assert.equal(body.item.finenessPerThousand, fineness);
    assert.equal("purityPpm" in body.item, false);
    assert.match(requestHeaders["idempotency-key"] ?? "", /^[0-9a-f-]{36}$/i);
    assert.equal(payload.replayed, false);
    assert.equal(payload.item.details.karatLabel, karat);
    assert.equal(payload.item.details.finenessPerThousand, fineness);
    assert.equal("purityPpm" in payload.item.details, false);
    if (supersedesItemCode) {
      assert.equal(payload.item.supersedes.code, supersedesItemCode);
    }
    await page.waitForFunction(
      ({ code, fineness, karat }) => {
        const row = [...document.querySelectorAll("#catalog-items li")]
          .find((element) => element.innerText.includes(code));
        const text = row?.innerText ?? "";
        return text.includes(code) && text.includes(`${karat} عیار`)
          && text.includes(`خلوص دقیق ${fineness} در هزار`);
      },
      { code, fineness, karat },
    );
    const itemText = await page.locator(`#catalog-items li[data-item-id="${payload.item.id}"]`).innerText();
    assert.match(itemText, new RegExp(`${karat} عیار`));
    assert.match(itemText, new RegExp(`خلوص دقیق ${fineness.replace(".", "\\.")} در هزار`));
    assert.doesNotMatch(itemText, /purityPpm|PPM/i);
    const replay = await page.evaluate(async ({ businessId, item, idempotencyKey }) => {
      const csrf = await fetch("/bff/csrf", { credentials: "same-origin", cache: "no-store" });
      const token = (await csrf.json()).requestToken;
      const response = await fetch("/bff/business/catalog-items/create", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": token,
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({ businessId, item }),
      });
      return { status: response.status, payload: await response.json() };
    }, { businessId: input.businessId, item: body.item, idempotencyKey: requestHeaders["idempotency-key"] });
    assert.equal(replay.status, 200);
    assert.equal(replay.payload.replayed, true);
    assert.equal(replay.payload.item.id, payload.item.id);
    const conflict = await page.evaluate(async ({ businessId, item, idempotencyKey }) => {
      const csrf = await fetch("/bff/csrf", { credentials: "same-origin", cache: "no-store" });
      const token = (await csrf.json()).requestToken;
      item.finenessPerThousand = item.finenessPerThousand === "750" ? "999" : "750";
      const response = await fetch("/bff/business/catalog-items/create", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": token,
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({ businessId, item }),
      });
      return { status: response.status, payload: await response.json() };
    }, { businessId: input.businessId, item: body.item, idempotencyKey: requestHeaders["idempotency-key"] });
    assert.equal(conflict.status, 409);
    assert.equal(conflict.payload.code, "IDEMPOTENCY_CONFLICT");
    return {
      itemId: payload.item.id,
      code,
      karatLabel: karat,
      finenessPerThousand: fineness,
      idempotencyKey: requestHeaders["idempotency-key"],
      ...(supersedesItemCode ? { supersedesItemId: payload.item.supersedes.itemId } : {}),
    };
  };
  const gold18 = await createCatalogGold("18", "750");
  const gold24 = await createCatalogGold("24", "999.9");
  for (const item of [gold18, gold24]) {
    const row = page.locator(`#catalog-items li[data-item-id="${item.itemId}"]`);
    await row.getByRole("button", { name: "مشاهدهٔ دوباره" }).click();
    await page.waitForFunction((code) =>
      document.querySelector("#catalog-status")?.textContent?.includes(code), item.code);
  }

  assert.equal(await page.locator("#manual-rate-panel").isVisible(), true);
  const validUntilLocal = await page.evaluate(() => {
    const value = new Date(Date.now() + 60 * 60 * 1000);
    const pad = (part) => String(part).padStart(2, "0");
    return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`
      + `T${pad(value.getHours())}:${pad(value.getMinutes())}`;
  });
  const manualRates = [];
  const publishManualRate = async (side, amountIrr, amountToman, expectedVersion) => {
    await page.locator("#manual-rate-item-code").fill(gold18.code);
    await page.locator("#manual-rate-side").selectOption(side);
    await page.locator("#manual-rate-amount").fill(amountIrr);
    await page.locator("#manual-rate-valid-until").fill(validUntilLocal);
    const previewResponseWait = page.waitForResponse((response) =>
      response.url().endsWith("/bff/business/manual-rates/preview"));
    await page.locator("#manual-rate-preview-button").click();
    const previewResponse = await previewResponseWait;
    assert.equal(previewResponse.status(), 200);
    const { preview } = await previewResponse.json();
    assert.equal(preview.item.id, gold18.itemId);
    assert.equal(preview.item.details.finenessPerThousand, "750");
    assert.equal(preview.item.details.purityPpm, undefined);
    assert.equal(preview.side, side);
    assert.equal(preview.source, "MANUAL");
    assert.equal(preview.perUnit, "g");
    assert.equal(preview.calculationSnapshot.quantity.unit, "g");
    assert.equal(preview.calculationSnapshot.quantity.value, "0.001");
    assert.equal(preview.calculationSnapshot.display.amountToman, amountToman);
    assert.equal("quantity" in preview, false);
    assert.equal("displayToman" in preview, false);
    const previewText = await page.locator("#manual-rate-status").innerText();
    assert.match(previewText, /پیش‌نمایش، بدون انتشار/);
    assert.ok(previewText.includes(`${amountToman} تومان`));

    const publishRequestWait = page.waitForRequest((request) =>
      request.url().endsWith("/bff/business/manual-rates/publish"));
    const publishResponseWait = page.waitForResponse((response) =>
      response.url().endsWith("/bff/business/manual-rates/publish"));
    await page.locator("#manual-rate-publish-button").click();
    const [publishRequest, publishResponse] = await Promise.all([
      publishRequestWait,
      publishResponseWait,
    ]);
    assert.equal(publishResponse.status(), 201);
    const result = await publishResponse.json();
    assert.equal(result.replayed, false);
    assert.equal(result.rate.item.id, gold18.itemId);
    assert.equal(result.rate.side, side);
    assert.equal(result.rate.version, expectedVersion);
    assert.equal(result.rate.amountIrr, amountIrr);
    assert.equal(result.rate.source, "MANUAL");
    assert.equal(result.rate.currency, "IRR");
    assert.equal(result.rate.perUnit, "g");
    assert.equal(result.rate.calculationSnapshot.display.amountToman, amountToman);
    assert.equal(typeof result.rate.publishedAt, "string");
    const idempotencyKey = (await publishRequest.allHeaders())["idempotency-key"];
    assert.match(idempotencyKey ?? "", /^[A-Za-z0-9._~-]{16,128}$/);
    manualRates.push({
      itemId: gold18.itemId,
      side,
      version: expectedVersion,
      amountIrr,
      amountToman,
      idempotencyKey,
      publishedAt: result.rate.publishedAt,
      validUntil: result.rate.validUntil,
    });
    await page.waitForFunction(
      ({ count, version, amountIrr }) => document.querySelectorAll("#manual-rate-history li").length === count
        && document.querySelector("#manual-rate-current")?.textContent?.includes(`نسخه ${version}`)
        && document.querySelector("#manual-rate-current")?.textContent?.includes(`${amountIrr} ریال`),
      { count: manualRates.length, version: expectedVersion, amountIrr },
    );
  };
  await publishManualRate("BUY", "90000000", "9000", 1);
  await publishManualRate("SELL", "95000000", "9500", 1);
  await publishManualRate("BUY", "91000000", "9100", 2);
  await publishManualRate("SELL", "96000000", "9600", 2);
  assert.equal(await page.locator("#manual-rate-history li").count(), 4);
  const rateHistoryText = await page.locator("#manual-rate-history").innerText();
  for (const rate of manualRates) {
    assert.ok(rateHistoryText.includes(rate.amountIrr));
    assert.match(rateHistoryText, new RegExp(`نسخه ${rate.version}`));
  }

  assert.equal(await page.locator("#purchase-reference-panel").isVisible(), true);
  const purchaseReferenceSuffix = Date.now().toString(36);
  const purchaseReferences = [];
  const createPurchaseReference = async ({
    referenceType, suffix, quantity, basisType, amountIrr, perUnit = "g",
  }) => {
    const code = `E2E-${referenceType}-${suffix}-${purchaseReferenceSuffix}`;
    await page.locator("#purchase-reference-type").selectOption(referenceType);
    await page.locator("#purchase-reference-code").fill(code);
    await page.locator("#purchase-reference-item-code").fill(gold18.code);
    await page.locator("#purchase-reference-quantity").fill(quantity);
    await page.locator("#purchase-reference-basis").selectOption(basisType);
    if (basisType === "TOTAL_AMOUNT") {
      await page.locator("#purchase-reference-total").fill(amountIrr);
    } else {
      await page.locator("#purchase-reference-unit-price").fill(amountIrr);
      await page.locator("#purchase-reference-price-unit").selectOption(perUnit);
    }
    const createPath = "/bff/business/purchase-references/create";
    const readPath = "/bff/business/purchase-references/read";
    const requestWait = page.waitForRequest((request) => request.url().endsWith(createPath));
    const responseWait = page.waitForResponse((response) => response.url().endsWith(createPath));
    const readResponseWait = page.waitForResponse((response) => response.url().endsWith(readPath));
    await page.locator("#purchase-reference-create-button").click();
    const [request, response] = await Promise.all([requestWait, responseWait]);
    const requestBody = JSON.parse(request.postData() ?? "null");
    const requestHeaders = await request.allHeaders();
    const payload = await response.json();
    assert.equal(response.status(), 201, JSON.stringify({
      status: response.status(),
      payload,
      requestBody,
      idempotencyKey: requestHeaders["idempotency-key"],
    }));
    assert.deepEqual(Object.keys(requestBody).sort(), [
      "businessId", "code", "itemCode", "purchaseBasis", "quantity", "referenceType",
    ]);
    assert.equal(requestBody.businessId, input.businessId);
    assert.equal(requestBody.itemCode, gold18.code);
    assert.equal(requestBody.quantity, quantity);
    assert.equal(requestBody.referenceType, referenceType);
    assert.match(requestHeaders["idempotency-key"] ?? "", /^[A-Za-z0-9._~-]{16,128}$/);
    assert.equal(payload.replayed, false);
    assert.equal(payload.reference.code, code);
    assert.equal(payload.reference.canonicalItemId, gold18.itemId);
    assert.equal(payload.reference.quantity.value, quantity);
    assert.equal(payload.item.details.finenessPerThousand, "750");
    assert.equal(payload.item.details.purityPpm, undefined);
    assert.equal(payload.purchaseSnapshot.source, "MANUAL");
    assert.equal(payload.purchaseSnapshot.inputBasis.type, basisType);
    assert.equal(payload.purchaseSnapshot.inputBasis.amountIrr, amountIrr);
    assert.equal(payload.purchaseSnapshot.quantity.value, quantity);
    assert.equal(payload.purchaseSnapshot.quantity.unit, "g");
    assert.equal(payload.purchaseSnapshot.totalPurchaseAmount.currency, "IRR");
    const readResponse = await readResponseWait;
    const readPayload = await readResponse.json();
    assert.equal(readResponse.status(), 200, JSON.stringify({
      status: readResponse.status(),
      payload: readPayload,
      referenceId: payload.reference.id,
    }));
    const row = page.locator(`#purchase-reference-history li[data-reference-id="${payload.reference.id}"]`);
    await row.waitFor({ state: "visible" });
    await row.getByRole("button", { name: "خواندن دوباره" }).click();
    await page.waitForFunction(
      (referenceCode) => document.querySelector("#purchase-reference-status")?.textContent?.includes(referenceCode),
      code,
    );
    purchaseReferences.push({
      referenceId: payload.reference.id,
      referenceType,
      code,
      itemId: gold18.itemId,
      quantity,
      unit: "g",
      quantityStep: "0.001",
      purchaseBasis: payload.purchaseSnapshot.inputBasis,
      expectedTotalAmountIrr: payload.purchaseSnapshot.totalPurchaseAmount.amountIrr,
      idempotencyKey: requestHeaders["idempotency-key"],
      recordedAt: payload.recordedAt,
    });
  };
  await createPurchaseReference({
    referenceType: "LOT",
    suffix: "TOTAL",
    quantity: "0.003",
    basisType: "TOTAL_AMOUNT",
    amountIrr: "30000",
  });
  await createPurchaseReference({
    referenceType: "LOT",
    suffix: "UNIT",
    quantity: "0.003",
    basisType: "UNIT_PRICE",
    amountIrr: "10000000",
  });
  await createPurchaseReference({
    referenceType: "UNIQUE_PIECE",
    suffix: "WEIGHTED",
    quantity: "0.002",
    basisType: "TOTAL_AMOUNT",
    amountIrr: "50000",
  });
  const purchaseHistoryWait = page.waitForResponse((response) =>
    response.url().endsWith("/bff/business/purchase-references/history"));
  await page.locator("#purchase-reference-history-button").click();
  const purchaseHistoryResponse = await purchaseHistoryWait;
  assert.equal(purchaseHistoryResponse.status(), 200);
  const purchaseHistory = await purchaseHistoryResponse.json();
  assert.equal(purchaseHistory.references.length, 3);
  assert.deepEqual(purchaseHistory.references.map(({ reference }) => reference.code).sort(),
    purchaseReferences.map(({ code }) => code).sort());
  assert.equal(await page.locator("#purchase-reference-history li").count(), 3);
  assert.equal(purchaseReferences[0].purchaseBasis.type, "TOTAL_AMOUNT");
  assert.equal(purchaseReferences[1].purchaseBasis.type, "UNIT_PRICE");

  const inventoryWrite = await page.evaluate(async ({ businessId, itemId }) => {
    const csrf = await fetch("/bff/csrf", { credentials: "same-origin", cache: "no-store" });
    const token = (await csrf.json()).requestToken;
    const post = async (path, body) => {
      const idempotencyKey = crypto.randomUUID();
      const response = await fetch(path, {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": token,
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify(body),
      });
      return { status: response.status, payload: await response.json(), idempotencyKey };
    };
    const registration = await post("/bff/inventory/items/register", {
      businessId,
      item: {
        externalItemType: "PRODUCT",
        externalItemId: itemId,
        unit: "g",
        quantityStep: "0.001",
      },
    });
    if (registration.status !== 201) return { registration };
    const inventoryItemId = registration.payload.result.item.itemId;
    const receipt = await post("/bff/inventory/events/record", {
      businessId,
      itemId: inventoryItemId,
      event: {
        kind: "PHYSICAL_RECEIPT",
        quantity: "1.000",
        reason: "TEST-ONLY K01 canonical item usage",
        reference: { type: "TEST_CATALOG_LIFECYCLE", id: crypto.randomUUID() },
        owner: { type: "BUSINESS", id: businessId },
      },
    });
    return {
      registration,
      receipt,
      inventoryItemId,
      registrationIdempotencyKey: registration.idempotencyKey,
      receiptIdempotencyKey: receipt.idempotencyKey,
    };
  }, { businessId: input.businessId, itemId: gold18.itemId });
  assert.equal(inventoryWrite.registration.status, 201);
  assert.equal(inventoryWrite.receipt.status, 200);
  assert.equal(inventoryWrite.receipt.payload.result.replayed, false);

  const replacement = await createCatalogGold("24", "999.9", gold18.code);
  assert.equal(replacement.supersedesItemId, gold18.itemId);
  await page.locator("#manual-rate-side").selectOption("BUY");
  await page.locator("#manual-rate-current-button").click();
  await page.waitForFunction(() =>
    document.querySelector("#manual-rate-current")?.textContent?.includes("نسخه 2")
      && document.querySelector("#manual-rate-current")?.textContent?.includes("91000000 ریال"));
  await page.locator("#manual-rate-history-button").click();
  await page.waitForFunction(() => document.querySelectorAll("#manual-rate-history li").length === 4);
  for (const item of [gold18, gold24, replacement]) {
    const row = page.locator(`#catalog-items li[data-item-id="${item.itemId}"]`);
    await row.getByRole("button", { name: "مشاهدهٔ دوباره" }).click();
    await page.waitForFunction((code) =>
      document.querySelector("#catalog-status")?.textContent?.includes(code), item.code);
  }
  const originalItemText = await page.locator(`#catalog-items li[data-item-id="${gold18.itemId}"]`).innerText();
  assert.match(originalItemText, /خلوص دقیق 750 در هزار/);
  assert.doesNotMatch(originalItemText, /999\.9/);
  const invalidFineness = await page.evaluate(async (businessId) => {
    const csrf = await fetch("/bff/csrf", { credentials: "same-origin", cache: "no-store" });
    const token = (await csrf.json()).requestToken;
    const response = await fetch("/bff/business/catalog-items/create", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": token, "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({
        businessId,
        item: {
          itemType: "GOLD", code: `E2E-INVALID-${Date.now().toString(36)}`, unit: "g",
          quantityStep: "0.001", karatLabel: "24", finenessPerThousand: "999.9999",
        },
      }),
    });
    return { status: response.status, payload: await response.json() };
  }, input.businessId);
  assert.equal(invalidFineness.status, 400);
  assert.equal(invalidFineness.payload.code, "VALIDATION_FAILED");
  process.stdout.write(`P01_COMMERCE_CATALOG_PROOF ${JSON.stringify({
    businessId: input.businessId,
    items: [gold18, gold24, replacement],
    manualRates,
    purchaseReferences,
    inventory: {
      itemId: gold18.itemId,
      inventoryItemId: inventoryWrite.inventoryItemId,
      replacementItemId: replacement.itemId,
      registrationIdempotencyKey: inventoryWrite.registrationIdempotencyKey,
      receiptIdempotencyKey: inventoryWrite.receiptIdempotencyKey,
    },
    exactFineness: { "18": "750", "24": "999.9" },
  })}\n`);
  const configuredCapabilities = JSON.stringify([...initialCapabilities].sort()) === JSON.stringify(["COMMERCE", "SERVICE"])
    ? ["SERVICE"]
    : ["SERVICE", "COMMERCE"];

  for (const checkbox of await page.locator("#business-configuration-capabilities input[type=checkbox]").all()) {
    await checkbox.uncheck();
  }
  for (const capability of configuredCapabilities) {
    await page.locator(`#business-configuration-capabilities input[value="${capability}"]`).check();
  }
  const uiCapabilityRequest = page.waitForRequest(
    (request) => request.url().endsWith("/bff/business/capabilities"),
  );
  const uiCapabilityResponse = page.waitForResponse(
    (response) => response.url().endsWith("/bff/business/capabilities"),
  );
  assert.equal((await page.locator("#status").innerText()).trim(), "");
  await page.locator("#save-capabilities-button").click();
  const [firstCapabilityRequest, firstCapabilityResponse] = await Promise.all([
    uiCapabilityRequest,
    uiCapabilityResponse,
  ]);
  const firstCapabilityPayload = await firstCapabilityResponse.json();
  const firstCapabilityRequestBody = JSON.parse(firstCapabilityRequest.postData() ?? "null");
  const firstCapabilityRequestId = (await firstCapabilityRequest.allHeaders())["idempotency-key"];
  assert.equal(firstCapabilityResponse.status(), 200,
    `Capability configuration failed: ${JSON.stringify({
      response: firstCapabilityPayload,
      status: await page.locator("#status").innerText(),
      requestKeys: firstCapabilityRequestBody && typeof firstCapabilityRequestBody === "object"
        ? Object.keys(firstCapabilityRequestBody).sort() : [],
      businessIdIsUuid: /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
        .test(firstCapabilityRequestBody?.businessId ?? ""),
      requestedCapabilities: firstCapabilityRequestBody?.capabilities,
      idempotencyKeyIsUuid: /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
        .test(firstCapabilityRequestId ?? ""),
    })}`);
  assert.equal(firstCapabilityPayload.businessId, input.businessId);
  await page.waitForFunction(() => document.querySelector("#status")?.textContent?.trim().length > 0);
  assert.equal(
    (await page.locator("#status").innerText()).trim(),
    "قابلیت‌های کسب‌وکار به‌روزرسانی شد.",
    "A successful capability response must be reflected in the Araz UI.",
  );
  const uiRequestId = firstCapabilityRequestId;
  assert.match(uiRequestId ?? "", /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  if (configuredCapabilities.includes("SERVICE")) {
    assert.match(await page.locator("#detail-capabilities").innerText(), /\(Service\)/);
  }
  if (configuredCapabilities.includes("COMMERCE")) {
    assert.match(await page.locator("#detail-capabilities").innerText(), /\(Commerce\)/);
  }

  const capabilityOperations = await page.evaluate(async ({
    businessId, uiRequestId, configuredCapabilities, initialCapabilities,
  }) => {
    const send = async (requestId, capabilities) => {
      const csrf = await fetch("/bff/csrf", { credentials: "same-origin", cache: "no-store" });
      const token = (await csrf.json()).requestToken;
      const response = await fetch("/bff/business/capabilities", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": token,
          "Idempotency-Key": requestId,
        },
        body: JSON.stringify({ businessId, capabilities }),
      });
      return { status: response.status, payload: await response.json() };
    };
    const replay = await send(uiRequestId, configuredCapabilities);
    const conflictCapabilities = configuredCapabilities.includes("COMMERCE") ? ["SERVICE"] : ["COMMERCE"];
    const conflict = await send(uiRequestId, conflictCapabilities);
    const noOpRequestId = crypto.randomUUID();
    const noOp = await send(noOpRequestId, configuredCapabilities);
    const concurrentRequestIds = [crypto.randomUUID(), crypto.randomUUID()];
    const concurrent = await Promise.all([
      send(concurrentRequestIds[0], ["SERVICE"]),
      send(concurrentRequestIds[1], ["COMMERCE"]),
    ]);
    const restoreRequestId = crypto.randomUUID();
    const restored = await send(restoreRequestId, initialCapabilities);
    return {
      replay,
      conflict,
      noOp,
      concurrent,
      restored,
      requestIds: [uiRequestId, noOpRequestId, ...concurrentRequestIds, restoreRequestId],
      configuredCapabilities,
      initialCapabilities,
    };
  }, { businessId: input.businessId, uiRequestId, configuredCapabilities, initialCapabilities });
  assert.deepEqual(capabilityOperations.replay, {
    status: 200,
    payload: { businessId: input.businessId, capabilities: [...configuredCapabilities].sort() },
  });
  assert.deepEqual(capabilityOperations.conflict, {
    status: 409,
    payload: { code: "IDEMPOTENCY_CONFLICT" },
  });
  assert.equal(capabilityOperations.noOp.status, 200);
  assert.equal(capabilityOperations.concurrent.every((result) => result.status === 200), true);
  assert.equal(capabilityOperations.restored.status, 200);
  assert.deepEqual(capabilityOperations.restored.payload.capabilities, [...initialCapabilities].sort());

  const capabilityDenials = await page.evaluate(async ({ businessId, otherBusinessId }) => {
    const csrf = await fetch("/bff/csrf", { credentials: "same-origin", cache: "no-store" });
    const token = (await csrf.json()).requestToken;
    const post = async (body, withCsrf = true) => {
      const headers = { "Content-Type": "application/json" };
      headers["Idempotency-Key"] = crypto.randomUUID();
      if (withCsrf) headers["X-CSRF-Token"] = token;
      const response = await fetch("/bff/business/capabilities", {
        method: "POST", credentials: "same-origin", headers, body: JSON.stringify(body),
      });
      return { status: response.status, payload: await response.json() };
    };
    return {
      unsupported: await post({ businessId, capabilities: ["TRADING"] }),
      foreignBusiness: await post({ businessId: otherBusinessId, capabilities: ["SERVICE"] }),
      missingCsrf: await post({ businessId, capabilities: ["SERVICE"] }, false),
    };
  }, { businessId: input.businessId, otherBusinessId: input.otherBusinessId });
  assert.deepEqual(capabilityDenials, {
    unsupported: { status: 400, payload: { code: "INVALID_REQUEST" } },
    foreignBusiness: { status: 404, payload: { code: "NOT_FOUND" } },
    missingCsrf: { status: 403, payload: { code: "CSRF_REJECTED" } },
  });
  await page.reload({ waitUntil: "networkidle" });
  await page.locator("#dashboard").waitFor({ state: "visible" });

  const cookie = (await context.cookies(origin)).find((item) => item.name === "__Host-smartcore-session");
  assert.ok(cookie?.httpOnly && cookie.secure && cookie.sameSite === "Lax" && cookie.path === "/");
  assert.deepEqual(await page.evaluate(() => ({
    local: localStorage.length,
    session: sessionStorage.length,
  })), { local: 0, session: 0 });

  await page.goto(`${origin}/?businessId=${input.otherBusinessId}`, { waitUntil: "networkidle" });
  await page.locator("#dashboard").waitFor({ state: "visible" });
  await page.waitForFunction(() => document.querySelectorAll("#business-list button").length === 1);
  assert.equal(await page.locator("#business-list button").count(), 1);
  assert.equal(await page.locator("#business-list button").getAttribute("data-business-id"), input.businessId);

  const tampering = await page.evaluate(async (otherBusinessId) => {
    const csrf = await fetch("/bff/csrf", { credentials: "same-origin", cache: "no-store" });
    const token = (await csrf.json()).requestToken;
    const request = (body) => fetch("/bff/business/read", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": token },
      body: JSON.stringify(body),
    });
    const unauthorized = await request({ businessId: otherBusinessId });
    const forgedRole = await request({ businessId: otherBusinessId, role: "OWNER" });
    return {
      unauthorizedStatus: unauthorized.status,
      unauthorizedCode: (await unauthorized.json()).code,
      forgedRoleStatus: forgedRole.status,
      forgedRoleCode: (await forgedRole.json()).code,
    };
  }, input.otherBusinessId);
  assert.deepEqual(tampering, {
    unauthorizedStatus: 404,
    unauthorizedCode: "NOT_FOUND",
    forgedRoleStatus: 400,
    forgedRoleCode: "VALIDATION_FAILED",
  });

  assert.equal(await page.locator("#business-creation-panel").isVisible(), true);
  const createBusinessThroughUi = async (displayName, capabilities) => {
    await page.locator("#business-creation-name").fill(displayName);
    for (const checkbox of await page.locator("#business-creation-capabilities input[type=checkbox]").all()) {
      await checkbox.uncheck();
    }
    for (const capability of capabilities) {
      await page.locator(`#business-creation-capabilities input[value="${capability}"]`).check();
    }
    const selected = await page.locator("#business-creation-capabilities input[type=checkbox]:checked")
      .evaluateAll((checkboxes) => checkboxes.map((checkbox) => checkbox.value).sort());
    assert.deepEqual(selected, [...capabilities].sort(), "The form must submit the selected shared capabilities.");
    const formValidation = await page.locator("#business-creation-form").evaluate((form) => ({
      valid: form.checkValidity(),
      invalidControls: [...form.elements]
        .filter((control) => !control.checkValidity())
        .map((control) => ({
          id: control.id,
          type: control.type,
          value: control.value,
          required: control.required,
          validationMessage: control.validationMessage,
        })),
    }));
    assert.equal(formValidation.valid, true, JSON.stringify(formValidation));
    await page.evaluate(() => {
      window.__businessCreateSubmit = undefined;
      document.querySelector("#business-creation-form").addEventListener("submit", (event) => {
        window.__businessCreateSubmit = { defaultPrevented: event.defaultPrevented };
        queueMicrotask(() => {
          window.__businessCreateSubmit.defaultPrevented = event.defaultPrevented;
        });
      }, { once: true });
    });
    const request = page.waitForRequest(
      (candidate) => candidate.url().endsWith("/bff/business/create"), { timeout: 10000 },
    );
    const response = page.waitForResponse(
      (candidate) => candidate.url().endsWith("/bff/business/create"), { timeout: 10000 },
    );
    await page.locator("#business-creation-submit").click();
    let sentRequest;
    let receivedResponse;
    try {
      [sentRequest, receivedResponse] = await Promise.all([request, response]);
    } catch (failure) {
      const state = await page.evaluate(() => ({
        panelHidden: document.querySelector("#business-creation-panel").hidden,
        selected: [...document.querySelectorAll(
          "#business-creation-capabilities input[type=checkbox]:checked",
        )].map((checkbox) => checkbox.value),
        status: document.querySelector("#status").textContent,
        submitDisabled: document.querySelector("#business-creation-submit").disabled,
        formValid: document.querySelector("#business-creation-form").checkValidity(),
        submitEvent: window.__businessCreateSubmit,
      }));
      throw new Error(`Business create form did not dispatch its request: ${JSON.stringify(state)}; ${failure}`);
    }
    const requestBody = JSON.parse(sentRequest.postData());
    assert.deepEqual(requestBody, { displayName, capabilities });
    const headers = await sentRequest.allHeaders();
    const payload = await receivedResponse.json();
    assert.equal(receivedResponse.status(), 201,
      `${JSON.stringify(payload)}; request=${JSON.stringify(requestBody)}; idempotency=${headers["idempotency-key"] ?? "missing"}`);
    assert.equal(typeof headers["idempotency-key"], "string");
    await page.getByText("کسب‌وکار ایجاد شد.", { exact: true }).waitFor();
    await page.locator(
      `#business-list button[data-business-id="${payload.businessId}"]`,
    ).waitFor({ state: "visible" });
    return { payload, requestBody, key: headers["idempotency-key"] };
  };
  const serviceCreation = await createBusinessThroughUi("TEST-ONLY product SERVICE", ["SERVICE"]);
  const retryResult = await page.evaluate(async ({ key, body }) => {
    const csrf = await fetch("/bff/csrf", { credentials: "same-origin", cache: "no-store" });
    const token = (await csrf.json()).requestToken;
    const response = await fetch("/bff/business/create", {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": token,
        "Idempotency-Key": key,
      },
      body: JSON.stringify(body),
    });
    return { status: response.status, payload: await response.json() };
  }, { key: serviceCreation.key, body: serviceCreation.requestBody });
  assert.deepEqual(retryResult, {
    status: 201,
    payload: { businessId: serviceCreation.payload.businessId, replayed: true },
  });
  const changedRequest = await page.evaluate(async ({ key, body }) => {
    const csrf = await fetch("/bff/csrf", { credentials: "same-origin", cache: "no-store" });
    const token = (await csrf.json()).requestToken;
    const response = await fetch("/bff/business/create", {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": token,
        "Idempotency-Key": key,
      },
      body: JSON.stringify({ ...body, displayName: "TEST-ONLY changed payload" }),
    });
    return { status: response.status, payload: await response.json() };
  }, { key: serviceCreation.key, body: serviceCreation.requestBody });
  assert.deepEqual(changedRequest, { status: 409, payload: { code: "IDEMPOTENCY_CONFLICT" } });

  const deniedCreateRequests = await page.evaluate(async ({ key, body }) => {
    const csrf = await fetch("/bff/csrf", { credentials: "same-origin", cache: "no-store" });
    const token = (await csrf.json()).requestToken;
    const send = async (extra, withCsrf = true) => {
      const headers = { "Content-Type": "application/json", "Idempotency-Key": key, ...extra };
      if (withCsrf) headers["X-CSRF-Token"] = token;
      const response = await fetch("/bff/business/create", {
        method: "POST",
        credentials: "same-origin",
        headers,
        body: JSON.stringify(body),
      });
      return { status: response.status, payload: await response.json() };
    };
    const rejectExtraClaim = async (field) => {
      const response = await fetch("/bff/business/create", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": token,
          "Idempotency-Key": key,
        },
        body: JSON.stringify({ ...body, [field]: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" }),
      });
      return { status: response.status, payload: await response.json() };
    };
    const invalidCapabilities = await fetch("/bff/business/create", {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": token,
        "Idempotency-Key": key,
      },
      body: JSON.stringify({ ...body, capabilities: ["TRADING"] }),
    });
    return {
      missingCsrf: await send({}, false),
      forgedPerson: await send({ "X-Person-Id": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" }),
      forgedOrganization: await send({ "X-Organization-Id": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" }),
      forgedRole: await send({ "X-Role": "OWNER" }),
      forgedBodyClaims: {
        personId: await rejectExtraClaim("personId"),
        organizationId: await rejectExtraClaim("organizationId"),
        businessId: await rejectExtraClaim("businessId"),
        role: await rejectExtraClaim("role"),
      },
      unknownCapability: { status: invalidCapabilities.status, payload: await invalidCapabilities.json() },
    };
  }, { key: serviceCreation.key, body: serviceCreation.requestBody });
  assert.deepEqual(deniedCreateRequests, {
    missingCsrf: { status: 403, payload: { code: "CSRF_REJECTED" } },
    forgedPerson: { status: 201, payload: { businessId: serviceCreation.payload.businessId, replayed: true } },
    forgedOrganization: { status: 201, payload: { businessId: serviceCreation.payload.businessId, replayed: true } },
    forgedRole: { status: 201, payload: { businessId: serviceCreation.payload.businessId, replayed: true } },
    forgedBodyClaims: {
      personId: { status: 400, payload: { code: "VALIDATION_FAILED" } },
      organizationId: { status: 400, payload: { code: "VALIDATION_FAILED" } },
      businessId: { status: 400, payload: { code: "VALIDATION_FAILED" } },
      role: { status: 400, payload: { code: "VALIDATION_FAILED" } },
    },
    unknownCapability: { status: 400, payload: { code: "INVALID_REQUEST" } },
  });

  const csrfForOrigin = await page.evaluate(async () => {
    const response = await fetch("/bff/csrf", { credentials: "same-origin", cache: "no-store" });
    return (await response.json()).requestToken;
  });
  const originRejected = await context.request.post(`${origin}/bff/business/create`, {
    data: { displayName: "TEST-ONLY wrong origin", capabilities: ["SERVICE"] },
    headers: {
      Origin: "https://evil.invalid",
      "X-CSRF-Token": csrfForOrigin,
      "Idempotency-Key": "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
    },
  });
  assert.equal(originRejected.status(), 403);
  assert.deepEqual(await originRejected.json(), { code: "ORIGIN_REJECTED" });

  const commerceCreation = await createBusinessThroughUi("TEST-ONLY product COMMERCE", ["COMMERCE"]);
  const combinedCreation = await createBusinessThroughUi(
    "TEST-ONLY product SERVICE COMMERCE",
    ["SERVICE", "COMMERCE"],
  );
  assert.equal(new Set([
    serviceCreation.payload.businessId,
    commerceCreation.payload.businessId,
    combinedCreation.payload.businessId,
  ]).size, 3);
  assert.equal(await page.locator("#business-list button").count(), 4);
  assert.equal(
    await page.locator(`#business-list button[data-business-id="${input.otherBusinessId}"]`).count(),
    0,
  );
  for (const [creation, expected] of [
    [serviceCreation, ["خدمات (Service)"]],
    [commerceCreation, ["بازرگانی (Commerce)"]],
    [combinedCreation, ["خدمات (Service)", "بازرگانی (Commerce)"]],
  ]) {
    await page.locator(
      `#business-list button[data-business-id="${creation.payload.businessId}"]`,
    ).click();
    await page.locator(
      `#business-list button[data-business-id="${creation.payload.businessId}"][aria-current="true"]`,
    ).waitFor();
    await page.waitForFunction((labels) => labels.every((label) =>
      document.querySelector("#detail-capabilities").innerText.includes(label)), expected);
    for (const capability of expected) assert.ok((await page.locator("#detail-capabilities").innerText()).includes(capability));
  }

  await page.locator("#logout-button").click();
  await page.locator("#login-panel").waitFor({ state: "visible" });
  assert.equal(await page.locator("#dashboard").isVisible(), false);
  await context.addCookies([{
    name: cookie.name,
    value: cookie.value,
    url: origin,
    httpOnly: cookie.httpOnly,
    secure: cookie.secure,
    sameSite: cookie.sameSite,
  }]);
  const replay = await page.evaluate(async () => {
    const requestToken = async () => {
      const csrf = await fetch("/bff/csrf", { credentials: "same-origin", cache: "no-store" });
      return (await csrf.json()).requestToken;
    };
    const headers = (token) => ({ "Content-Type": "application/json", "X-CSRF-Token": token });
    const staleCreate = await fetch("/bff/business/create", {
      method: "POST",
      credentials: "same-origin",
      headers: { ...headers(await requestToken()), "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({ displayName: "TEST-ONLY stale session", capabilities: ["SERVICE"] }),
    });
    const token = await requestToken();
    const response = await fetch("/bff/business/list", {
      method: "POST",
      credentials: "same-origin",
      headers: headers(token),
      body: "{}",
    });
    return {
      create: { status: staleCreate.status, code: (await staleCreate.json()).code },
      list: { status: response.status, code: (await response.json()).code },
    };
  });
  assert.deepEqual(replay, {
    create: { status: 401, code: "REAUTHENTICATION_REQUIRED" },
    list: { status: 401, code: "REAUTHENTICATION_REQUIRED" },
  });
  assert.deepEqual(errors, []);
  await context.close();
  process.stdout.write(`P01_CAPABILITY_AUDIT_PROOF ${JSON.stringify({
    businessId: input.businessId,
    requestIds: capabilityOperations.requestIds,
    configuredCapabilities: capabilityOperations.configuredCapabilities,
    initialCapabilities: capabilityOperations.initialCapabilities,
    concurrentSelections: [["SERVICE"], ["COMMERCE"]],
  })}\n`);
  process.stdout.write("ARAZ CHROMIUM PASS: Identity-eligible Business creation for SERVICE/COMMERCE/both, idempotent retry/conflict, shared capability catalog, CSRF/Origin/forged-claim rejection, tenant isolation, capability configuration, secure session, logout and stale-session rejection.\n");
  process.stdout.write(`P01_SELF_SERVICE_BUSINESSES ${JSON.stringify([
    { businessId: serviceCreation.payload.businessId, capabilities: ["SERVICE"] },
    { businessId: commerceCreation.payload.businessId, capabilities: ["COMMERCE"] },
    { businessId: combinedCreation.payload.businessId, capabilities: ["SERVICE", "COMMERCE"] },
  ])}\n`);
} finally {
  await browser.close();
}
