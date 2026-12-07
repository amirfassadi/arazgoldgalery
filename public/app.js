const statusElement = document.querySelector("#status");
const loginPanel = document.querySelector("#login-panel");
const dashboard = document.querySelector("#dashboard");
const loginForm = document.querySelector("#login-form");
const registrationPanel = document.querySelector("#registration-panel");
const registrationForm = document.querySelector("#registration-form");
const registrationVerificationForm = document.querySelector("#registration-verification-form");
const registrationStatus = document.querySelector("#registration-status");
const invitationDisclosureConsent = document.querySelector("#invitation-disclosure-consent");
const invitationPreviewUnavailable = document.querySelector("#invitation-preview-unavailable");
const previewDashboardNote = document.querySelector("#preview-dashboard-note");
const businessList = document.querySelector("#business-list");
const emptyBusinesses = document.querySelector("#empty-businesses");
const detailFields = document.querySelector("#detail-fields");
const detailCapabilities = document.querySelector("#detail-capabilities");
const capabilityConfigurationPanel = document.querySelector("#capability-configuration-panel");
const businessConfigurationCapabilities = document.querySelector("#business-configuration-capabilities");
const saveCapabilitiesButton = document.querySelector("#save-capabilities-button");
const commerceCatalogPanel = document.querySelector("#commerce-catalog-panel");
const purchaseReferencePanel = document.querySelector("#purchase-reference-panel");
const manualRatePanel = document.querySelector("#manual-rate-panel");
const commerceCatalogForm = document.querySelector("#commerce-catalog-form");
const purchaseReferenceForm = document.querySelector("#purchase-reference-form");
const purchaseReferenceStatus = document.querySelector("#purchase-reference-status");
const purchaseReferenceHistory = document.querySelector("#purchase-reference-history");
const catalogItemType = document.querySelector("#catalog-item-type");
const catalogUnit = document.querySelector("#catalog-unit");
const catalogQuantityStep = document.querySelector("#catalog-quantity-step");
const catalogGoldFields = document.querySelector("#catalog-gold-fields");
const catalogKaratLabel = document.querySelector("#catalog-karat-label");
const catalogFinenessFields = document.querySelector("#catalog-fineness-fields");
const catalogFineness = document.querySelector("#catalog-fineness");
const catalogBanknoteFields = document.querySelector("#catalog-banknote-fields");
const catalogItems = document.querySelector("#catalog-items");
const catalogStatus = document.querySelector("#catalog-status");
const manualRateForm = document.querySelector("#manual-rate-form");
const manualRateStatus = document.querySelector("#manual-rate-status");
const manualRateCurrent = document.querySelector("#manual-rate-current");
const manualRateHistory = document.querySelector("#manual-rate-history");
const businessCreationPanel = document.querySelector("#business-creation-panel");
const businessCreationForm = document.querySelector("#business-creation-form");
const businessCreationCapabilities = document.querySelector("#business-creation-capabilities");
const invitationPanel = document.querySelector("#invitation-panel");
const acceptInvitationButton = document.querySelector("#accept-invitation-button");
const relationshipStatusPanel = document.querySelector("#relationship-status-panel");
const relationshipStatusText = document.querySelector("#relationship-status-text");
const refreshRelationshipStatusButton = document.querySelector("#refresh-relationship-status-button");
const invitationManagementPanel = document.querySelector("#invitation-management-panel");
const invitationForm = document.querySelector("#invitation-form");
const issueInvitationButton = document.querySelector("#issue-invitation-button");
const issuedInvitation = document.querySelector("#issued-invitation");
const invitationLink = document.querySelector("#invitation-link");
const revokeInvitationButton = document.querySelector("#revoke-invitation-button");
const pendingIntroductions = document.querySelector("#pending-introductions");
const refreshIntroductionsButton = document.querySelector("#refresh-introductions-button");
let requestToken;
let csrfInFlight;
let currentBusinessId;
let currentBusinessCapabilities = [];
let pendingCapabilityRequest;
let invitationToken;
let acceptedBusinessId;
let issuedInvitationId;
let issuedInvitationBusinessId;
let registrationFlowId;
let authenticated = false;
let previewCapabilities;
let capabilityDefinitions = [];
let pendingBusinessCreate;
let pendingCatalogCreate;
let pendingPurchaseReference;
let pendingManualRate;

function message(text, kind = "info") {
  statusElement.textContent = text;
  statusElement.dataset.kind = kind;
  statusElement.hidden = !text;
}

function messageFor(code) {
  if (code === "REAUTHENTICATION_REQUIRED") return "نشست شما پایان یافته است؛ دوباره وارد شوید.";
  if (code === "NOT_FOUND") return "این فروشگاه برای حساب شما مجاز نیست.";
  if (code === "UNAUTHORIZED") return "ورود ممکن نشد. رمز را بررسی کنید؛ حساب pending یا در حال آماده‌سازی هنوز آماده ورود نیست.";
  if (code === "BFF_BUSY") return "سرویس مشغول است؛ کمی بعد دوباره تلاش کنید.";
  if (code === "BFF_UNAVAILABLE" || code === "BUSINESS_UNAVAILABLE") return "سرویس موقتاً در دسترس نیست.";
  if (code === "ORIGIN_REJECTED" || code === "CSRF_REJECTED") return "درخواست امن نبود؛ صفحه را تازه‌سازی کنید.";
  if (code === "BUSINESS_CREATION_NOT_ALLOWED") return "طبق وضعیت فعلی Identity، مجاز به ایجاد کسب‌وکار نیستید.";
  if (code === "IDEMPOTENCY_CONFLICT") return "درخواست قبلی با این کلید متفاوت است؛ دوباره با ورودی تازه تلاش کنید.";
  if (code === "ITEM_CODE_CONFLICT") return "این کد کالا قبلاً در همین کسب‌وکار ثبت شده است.";
  if (code === "REFERENCE_CODE_CONFLICT") return "این کد قطعه یا محموله قبلاً در همین کسب‌وکار ثبت شده است.";
  if (code === "SUPERSEDED_ITEM_NOT_FOUND") return "کد کالای قبلی در همین کسب‌وکار پیدا نشد.";
  if (code === "INVALID_SUPERSEDING_ITEM") return "کالای قبلی باید از همان نوع کالا باشد.";
  if (code === "INVALID_TRADING_ITEM_DETAILS") return "برچسب عیار یا خلوص دقیق معتبر نیست.";
  if (code === "INVALID_MANUAL_RATE" || code === "INVALID_RATE_AMOUNT" || code === "INVALID_RATE_BASIS")
    return "نرخ یا مبنای واحد معتبر نیست؛ نرخ باید ریالی و مضرب ۱۰ باشد.";
  if (code === "INVALID_RATE_VALIDITY") return "زمان پایان اعتبار باید آینده و صریح باشد.";
  if (code === "ITEM_NOT_FOUND" || code === "ITEM_NOT_AVAILABLE")
    return "کالای canonical فعال در همین کسب‌وکار پیدا نشد.";
  if (code === "INVALID_QUANTITY" || code === "INVALID_QUANTITY_STEP")
    return "مقدار باید مثبت و مطابق گام واحد کالای canonical باشد.";
  if (code === "PRICE_BASIS_MISMATCH" || code === "INVALID_PURCHASE_BASIS"
    || code === "INVALID_PURCHASE_AMOUNT" || code === "NON_WHOLE_TOMAN_AMOUNT")
    return "مبنای خرید باید صریح، ریالی و مطابق واحد مرجع باشد؛ مبلغ باید مضرب ۱۰ باشد.";
  if (code === "FORBIDDEN") return "فقط مالک فعال مجاز این کسب‌وکار می‌تواند این عملیات را انجام دهد.";
  if (code === "INVALID_INVITATION") return "دعوت معتبر نیست، منقضی شده یا پیش‌تر استفاده شده است.";
  return "درخواست انجام نشد؛ دوباره تلاش کنید.";
}

async function csrf() {
  if (!csrfInFlight) {
    csrfInFlight = (async () => {
      const response = await fetch("/bff/csrf", { credentials: "same-origin", cache: "no-store" });
      if (!response.ok) throw new Error("BFF_UNAVAILABLE");
      const result = await response.json();
      if (typeof result.requestToken !== "string" || result.requestToken.length < 32) {
        throw new Error("BFF_UNAVAILABLE");
      }
      requestToken = result.requestToken;
    })();
  }
  try {
    await csrfInFlight;
  } finally {
    csrfInFlight = undefined;
  }
}

async function loadPreviewCapabilities() {
  const response = await fetch("/bff/preview-capabilities", { credentials: "same-origin", cache: "no-store" });
  if (!response.ok) throw new Error("BFF_UNAVAILABLE");
  const result = await response.json();
  const requiredFlags = [
    "reviewerAccountsOnly", "registrationEnabled", "recoveryEnabled", "businessReadEnabled",
    "invitationAcceptanceEnabled", "invitationIssuanceEnabled", "introducerReviewEnabled",
    "inventoryWriteEnabled", "tradingEnabled", "businessCapabilityConfigurationEnabled",
    "businessCreationEnabled", "commerceCatalogEnabled",
  ];
  if (requiredFlags.some((flag) => typeof result[flag] !== "boolean")) throw new Error("BFF_UNAVAILABLE");
  previewCapabilities = result;
}

async function post(path, body, extraHeaders = {}) {
  if (!requestToken) await csrf();
  const response = await fetch(path, {
    method: "POST",
    credentials: "same-origin",
    cache: "no-store",
    headers: { "Content-Type": "application/json", "X-CSRF-Token": requestToken, ...extraHeaders },
    body: JSON.stringify(body),
  });
  if (response.status === 204) return { response, payload: null };
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(payload.code || "BFF_UNAVAILABLE"), { status: response.status });
  return { response, payload };
}

function capabilityLabel(key) {
  if (key === "SERVICE") return "خدمات (Service)";
  if (key === "COMMERCE") return "بازرگانی (Commerce)";
  return key;
}

function renderCapabilityOptions(container, selected = []) {
  container.replaceChildren();
  for (const definition of capabilityDefinitions) {
    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.value = definition.key;
    checkbox.checked = selected.includes(definition.key);
    label.append(checkbox, document.createTextNode(` ${capabilityLabel(definition.key)}`));
    container.append(label);
  }
}

function selectedCapabilityKeys(container) {
  return [...container.querySelectorAll('input[type="checkbox"]:checked')].map((checkbox) => checkbox.value);
}

function setCapabilitySelections(container, selected) {
  for (const checkbox of container.querySelectorAll('input[type="checkbox"]')) {
    checkbox.checked = selected.includes(checkbox.value);
  }
}

async function loadCapabilityDefinitions() {
  const { payload } = await post("/bff/business/capability-options", {});
  const definitions = payload.capabilities;
  if (!Array.isArray(definitions) || definitions.length === 0
    || definitions.some((entry) => !entry || typeof entry.key !== "string"
      || !/^[A-Z][A-Z0-9_]{0,63}$/.test(entry.key) || !Array.isArray(entry.dependencies)
      || entry.dependencies.some((key) => typeof key !== "string" || !/^[A-Z][A-Z0-9_]{0,63}$/.test(key)))
    || new Set(definitions.map((entry) => entry.key)).size !== definitions.length) {
    throw new Error("BUSINESS_UNAVAILABLE");
  }
  capabilityDefinitions = definitions;
  renderCapabilityOptions(businessConfigurationCapabilities);
  renderCapabilityOptions(businessCreationCapabilities);
}

function showLogin(text) {
  authenticated = false;
  updateInvitationAcceptanceAvailability();
  relationshipStatusPanel.hidden = true;
  invitationManagementPanel.hidden = true;
  capabilityConfigurationPanel.hidden = true;
  commerceCatalogPanel.hidden = true;
  purchaseReferencePanel.hidden = true;
  manualRatePanel.hidden = true;
  catalogItems.replaceChildren();
  catalogStatus.textContent = "";
  resetPurchaseReferencePanel();
  resetManualRatePanel();
  businessCreationPanel.hidden = true;
  pendingBusinessCreate = undefined;
  pendingCatalogCreate = undefined;
  acceptedBusinessId = undefined;
  issuedInvitationId = undefined;
  issuedInvitationBusinessId = undefined;
  issuedInvitation.hidden = true;
  invitationLink.value = "";
  loginPanel.hidden = false;
  dashboard.hidden = true;
  currentBusinessId = undefined;
  currentBusinessCapabilities = [];
  businessList.replaceChildren();
  detailFields.hidden = true;
  document.querySelector("#detail-placeholder").hidden = false;
  if (text) message(text);
}

function showDashboard(person) {
  authenticated = true;
  updateInvitationAcceptanceAvailability();
  loginPanel.hidden = true;
  dashboard.hidden = false;
  previewDashboardNote.hidden = !previewCapabilities.reviewerAccountsOnly;
  document.querySelector("#dashboard-title").textContent = person.displayName;
}

function updateInvitationAcceptanceAvailability() {
  acceptInvitationButton.disabled = !authenticated || !invitationToken
    || !invitationDisclosureConsent.checked;
}

function updateCatalogFields(resetDefaults = false) {
  const type = catalogItemType.value;
  const gold = type === "GOLD";
  const silver = type === "SILVER";
  const banknote = type === "FOREIGN_BANKNOTE";
  catalogGoldFields.hidden = !gold;
  catalogFinenessFields.hidden = !gold && !silver;
  catalogBanknoteFields.hidden = !banknote;
  catalogUnit.disabled = gold || silver || banknote;
  if (gold || silver) catalogUnit.value = "g";
  else if (banknote) catalogUnit.value = "banknote";
  else if (catalogUnit.value === "banknote") catalogUnit.value = "piece";
  if (resetDefaults) catalogQuantityStep.value = catalogUnit.value === "g" ? "0.001" : "1";

  const options = gold
    ? [["750", "۷۵۰"], ["999", "۹۹۹"], ["999.9", "۹۹۹٫۹"], ["1000", "۱۰۰۰"]]
    : [["800", "۸۰۰"], ["925", "۹۲۵"], ["999", "۹۹۹"], ["999.9", "۹۹۹٫۹"], ["1000", "۱۰۰۰"]];
  const previous = catalogFineness.value;
  catalogFineness.replaceChildren(...options.map(([value, label]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    return option;
  }));
  if (!resetDefaults && options.some(([value]) => value === previous)) catalogFineness.value = previous;
  else catalogFineness.value = gold && catalogKaratLabel.value === "18" ? "750"
    : gold ? "999.9" : "925";
}

catalogItemType.addEventListener("change", () => updateCatalogFields(true));
catalogKaratLabel.addEventListener("change", () => {
  catalogFineness.value = catalogKaratLabel.value === "18" ? "750" : "999.9";
});
updateCatalogFields(true);

function catalogItemText(item) {
  if (!item || typeof item.id !== "string" || typeof item.code !== "string"
    || item.details && Object.hasOwn(item.details, "purityPpm")) {
    throw new Error("BFF_UNAVAILABLE");
  }
  const typeLabel = item.itemType === "GOLD" ? "طلا"
    : item.itemType === "SILVER" ? "نقره"
      : item.itemType === "FOREIGN_BANKNOTE" ? "اسکناس ارزی" : "کالای عمومی";
  if (item.itemType === "GOLD" || item.itemType === "SILVER") {
    if (!item.details || typeof item.details.finenessPerThousand !== "string"
      || item.itemType === "GOLD" && !["18", "24"].includes(item.details.karatLabel)) {
      throw new Error("BFF_UNAVAILABLE");
    }
    const karat = item.details.karatLabel ? ` — ${item.details.karatLabel} عیار` : "";
    const predecessor = item.supersedes?.code ? ` — مرجع قبلی ${item.supersedes.code}` : "";
    return `${item.code} — ${typeLabel}${karat} — خلوص دقیق ${item.details.finenessPerThousand} در هزار — ${item.unit}${predecessor}`;
  }
  const predecessor = item.supersedes?.code ? ` — مرجع قبلی ${item.supersedes.code}` : "";
  return `${item.code} — ${typeLabel} — ${item.quantityStep} ${item.unit}${predecessor}`;
}

function renderCatalogItem(item) {
  const existing = catalogItems.querySelector(`[data-item-id="${item.id}"]`);
  const row = existing ?? document.createElement("li");
  row.dataset.itemId = item.id;
  row.replaceChildren();
  const description = document.createElement("span");
  description.textContent = catalogItemText(item);
  const readButton = document.createElement("button");
  readButton.type = "button";
  readButton.className = "secondary";
  readButton.textContent = "مشاهدهٔ دوباره";
  readButton.addEventListener("click", async () => {
    try {
      await readCatalogItem(item.id);
    } catch (error) {
      if (error.status === 401) showLogin(messageFor("REAUTHENTICATION_REQUIRED"));
      else catalogStatus.textContent = messageFor(error.message);
    }
  });
  row.append(description, readButton);
  if (!existing) catalogItems.append(row);
  catalogStatus.textContent = `کالا ${item.code} از مرجع canonical خوانده شد.`;
}

async function readCatalogItem(itemId) {
  if (!authenticated || !currentBusinessId) return;
  const { payload } = await post("/bff/business/catalog-items/read", {
    businessId: currentBusinessId,
    itemId,
  });
  renderCatalogItem(payload.item);
  return payload.item;
}

function resetPurchaseReferencePanel() {
  pendingPurchaseReference = undefined;
  purchaseReferenceForm.reset();
  updatePurchaseBasisFields();
  purchaseReferenceStatus.textContent = "";
  purchaseReferenceHistory.replaceChildren();
}

function updatePurchaseBasisFields() {
  const total = document.querySelector("#purchase-reference-basis").value === "TOTAL_AMOUNT";
  document.querySelector("#purchase-reference-total-fields").hidden = !total;
  document.querySelector("#purchase-reference-unit-fields").hidden = total;
}

function renderPurchaseReference(result) {
  const { reference, item, purchaseSnapshot } = result ?? {};
  const quantity = reference?.quantity;
  if (!reference || typeof reference.id !== "string" || typeof reference.code !== "string"
    || !["LOT", "UNIQUE_PIECE"].includes(reference.referenceType)
    || reference.canonicalItemId !== item?.id || typeof item.code !== "string"
    || quantity?.unit !== item.unit || quantity?.quantityStep !== item.quantityStep
    || purchaseSnapshot?.source !== "MANUAL"
    || purchaseSnapshot.quantity?.value !== quantity.value
    || purchaseSnapshot.quantity?.unit !== quantity.unit
    || purchaseSnapshot.quantity?.quantityStep !== quantity.quantityStep
    || !["TOTAL_AMOUNT", "UNIT_PRICE"].includes(purchaseSnapshot.inputBasis?.type)) {
    throw new Error("BFF_UNAVAILABLE");
  }
  const existing = purchaseReferenceHistory.querySelector(`[data-reference-id="${reference.id}"]`);
  const row = existing ?? document.createElement("li");
  row.dataset.referenceId = reference.id;
  row.replaceChildren();
  const basis = purchaseSnapshot.inputBasis;
  const basisText = basis.type === "TOTAL_AMOUNT"
    ? `مبنای ورودی: مبلغ کل ${basis.amountIrr} ریال`
    : `مبنای ورودی: ${basis.amountIrr} ریال بر ${basis.perUnit}`;
  const exactPrice = purchaseSnapshot.pricePerUnitExact;
  if (!exactPrice || typeof exactPrice.numeratorIrr !== "string"
    || typeof exactPrice.denominator !== "string" || typeof exactPrice.perUnit !== "string") {
    throw new Error("BFF_UNAVAILABLE");
  }
  const summary = document.createElement("span");
  summary.textContent = `${reference.referenceType === "LOT" ? "محموله" : "قطعه یکتا"} ${reference.code} — ${catalogItemText(item)} — مقدار ${quantity.value} ${quantity.unit} — ${basisText} — قیمت دقیق مرجع ${exactPrice.numeratorIrr}/${exactPrice.denominator} ریال بر ${exactPrice.perUnit} — ثبت ${new Date(result.recordedAt).toLocaleString("fa-IR")}`;
  const readButton = document.createElement("button");
  readButton.type = "button";
  readButton.className = "secondary";
  readButton.textContent = "خواندن دوباره";
  readButton.addEventListener("click", async () => {
    try {
      await readPurchaseReference(reference.id);
    } catch (error) {
      if (error.status === 401) showLogin(messageFor("REAUTHENTICATION_REQUIRED"));
      else purchaseReferenceStatus.textContent = messageFor(error.message);
    }
  });
  row.append(summary, readButton);
  if (!existing) purchaseReferenceHistory.prepend(row);
  return reference;
}

async function readPurchaseReference(referenceId) {
  if (!authenticated || !currentBusinessId) return;
  const { payload } = await post("/bff/business/purchase-references/read", {
    businessId: currentBusinessId,
    referenceId,
  });
  const reference = renderPurchaseReference(payload);
  purchaseReferenceStatus.textContent = `مرجع ${reference.code} و snapshot مبنای خرید از ذخیره‌سازی خوانده شد؛ موجودی یا پرداخت ایجاد نشده است.`;
  return payload;
}

document.querySelector("#purchase-reference-history-button").addEventListener("click", async () => {
  if (!authenticated || !currentBusinessId) return;
  purchaseReferenceStatus.textContent = "";
  try {
    const itemCode = document.querySelector("#purchase-reference-item-code").value.trim();
    const { payload } = await post("/bff/business/purchase-references/history", {
      businessId: currentBusinessId,
      itemCode,
    });
    if (!Array.isArray(payload.references)) throw new Error("BFF_UNAVAILABLE");
    purchaseReferenceHistory.replaceChildren();
    for (const reference of payload.references) renderPurchaseReference(reference);
    purchaseReferenceStatus.textContent = payload.references.length
      ? `از ذخیره‌سازی ${payload.references.length} مرجع و snapshot خرید برای ${itemCode} خوانده شد.`
      : `برای ${itemCode} مرجع خریدی ثبت نشده است.`;
  } catch (error) {
    if (error.status === 401) showLogin(messageFor("REAUTHENTICATION_REQUIRED"));
    else purchaseReferenceStatus.textContent = messageFor(error.message);
  }
});

function purchaseReferenceBody() {
  const basisType = document.querySelector("#purchase-reference-basis").value;
  const purchaseBasis = basisType === "TOTAL_AMOUNT"
    ? {
      type: "TOTAL_AMOUNT",
      currency: "IRR",
      amountIrr: document.querySelector("#purchase-reference-total").value.trim(),
    }
    : {
      type: "UNIT_PRICE",
      currency: "IRR",
      amountIrr: document.querySelector("#purchase-reference-unit-price").value.trim(),
      perUnit: document.querySelector("#purchase-reference-price-unit").value,
    };
  return {
    businessId: currentBusinessId,
    referenceType: document.querySelector("#purchase-reference-type").value,
    code: document.querySelector("#purchase-reference-code").value.trim(),
    itemCode: document.querySelector("#purchase-reference-item-code").value.trim(),
    quantity: document.querySelector("#purchase-reference-quantity").value.trim(),
    purchaseBasis,
  };
}

document.querySelector("#purchase-reference-basis").addEventListener("change", () => {
  updatePurchaseBasisFields();
});

purchaseReferenceForm.addEventListener("input", () => {
  pendingPurchaseReference = undefined;
});

purchaseReferenceForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!authenticated || !currentBusinessId || !previewCapabilities.commerceCatalogEnabled) return;
  const body = purchaseReferenceBody();
  if (!pendingPurchaseReference || JSON.stringify(pendingPurchaseReference.body) !== JSON.stringify(body)) {
    pendingPurchaseReference = { body, key: crypto.randomUUID() };
  }
  const button = document.querySelector("#purchase-reference-create-button");
  button.disabled = true;
  purchaseReferenceStatus.textContent = "";
  try {
    const { payload } = await post("/bff/business/purchase-references/create", body, {
      "Idempotency-Key": pendingPurchaseReference.key,
    });
    if (!payload.reference || typeof payload.reference.id !== "string"
      || typeof payload.replayed !== "boolean") {
      throw new Error("BFF_UNAVAILABLE");
    }
    const persisted = await readPurchaseReference(payload.reference.id);
    pendingPurchaseReference = undefined;
    purchaseReferenceStatus.textContent = payload.replayed
      ? `درخواست تکراری بود؛ مرجع ${persisted.reference.code} دوباره ایجاد نشد.`
      : `مرجع ${persisted.reference.code} و snapshot خرید از ذخیره‌سازی خوانده شد؛ هیچ موجودی یا پرداختی ساخته نشد.`;
  } catch (error) {
    if (error.status === 401) showLogin(messageFor("REAUTHENTICATION_REQUIRED"));
    else {
      if (error.status && error.status < 500) pendingPurchaseReference = undefined;
      purchaseReferenceStatus.textContent = messageFor(error.message);
    }
  } finally {
    button.disabled = false;
  }
});

commerceCatalogForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!authenticated || !currentBusinessId || !previewCapabilities.commerceCatalogEnabled) return;
  const type = catalogItemType.value;
  const item = {
    itemType: type,
    code: document.querySelector("#catalog-code").value.trim(),
    unit: catalogUnit.value,
    quantityStep: catalogQuantityStep.value.trim(),
  };
  const supersedesItemCode = document.querySelector("#catalog-supersedes-code").value.trim();
  if (supersedesItemCode) item.supersedesItemCode = supersedesItemCode;
  if (type === "GOLD") {
    item.karatLabel = catalogKaratLabel.value;
    item.finenessPerThousand = catalogFineness.value;
  } else if (type === "SILVER") item.finenessPerThousand = catalogFineness.value;
  else if (type === "FOREIGN_BANKNOTE") {
    item.currency = document.querySelector("#catalog-currency").value;
    item.denomination = document.querySelector("#catalog-denomination").value.trim();
  }
  const body = { businessId: currentBusinessId, item };
  if (!pendingCatalogCreate || JSON.stringify(pendingCatalogCreate.body) !== JSON.stringify(body)) {
    pendingCatalogCreate = { body, key: crypto.randomUUID() };
  }
  document.querySelector("#catalog-create-button").disabled = true;
  catalogStatus.textContent = "";
  try {
    const { payload } = await post("/bff/business/catalog-items/create", body, {
      "Idempotency-Key": pendingCatalogCreate.key,
    });
    if (!payload.item || typeof payload.item.id !== "string"
      || typeof payload.replayed !== "boolean"
      || Object.hasOwn(payload.item.details ?? {}, "purityPpm")) {
      throw new Error("BFF_UNAVAILABLE");
    }
    const created = await readCatalogItem(payload.item.id);
    pendingCatalogCreate = undefined;
    catalogStatus.textContent = payload.replayed
      ? `درخواست تکراری بود؛ کالای ${created.code} دوباره ایجاد نشد.`
      : `کالای ${created.code} ایجاد و از PostgreSQL خوانده شد.`;
  } catch (error) {
    if (error.status === 401) showLogin(messageFor("REAUTHENTICATION_REQUIRED"));
    else {
      if (error.status && error.status < 500) pendingCatalogCreate = undefined;
      catalogStatus.textContent = messageFor(error.message);
    }
  } finally {
    document.querySelector("#catalog-create-button").disabled = false;
  }
});

function resetManualRatePanel() {
  pendingManualRate = undefined;
  manualRateForm.reset();
  document.querySelector("#manual-rate-publish-button").disabled = true;
  manualRateStatus.textContent = "";
  manualRateCurrent.textContent = "";
  manualRateHistory.replaceChildren();
}

function manualRateBody() {
  const localValidity = document.querySelector("#manual-rate-valid-until").value;
  const validUntil = new Date(localValidity);
  if (!localValidity || !Number.isFinite(validUntil.getTime())) throw new Error("INVALID_RATE_VALIDITY");
  return {
    businessId: currentBusinessId,
    itemCode: document.querySelector("#manual-rate-item-code").value.trim(),
    side: document.querySelector("#manual-rate-side").value,
    amountIrr: document.querySelector("#manual-rate-amount").value.trim(),
    validUntil: validUntil.toISOString(),
  };
}

function manualRateSideLabel(side) {
  return side === "BUY" ? "خرید کسب‌وکار (BUY)" : "فروش کسب‌وکار (SELL)";
}

async function previewManualRate() {
  if (!authenticated || !currentBusinessId || !previewCapabilities.tradingEnabled) return;
  document.querySelector("#manual-rate-publish-button").disabled = true;
  pendingManualRate = undefined;
  manualRateStatus.textContent = "";
  try {
    const body = manualRateBody();
    const { payload } = await post("/bff/business/manual-rates/preview", body);
    const preview = payload.preview;
    if (!preview?.item || preview.item.code !== body.itemCode
      || preview.side !== body.side || preview.source !== "MANUAL"
      || preview.currency !== "IRR" || preview.perUnit !== preview.item.unit
      || !preview.calculationSnapshot?.quantity
      || typeof preview.calculationSnapshot.quantity.value !== "string"
      || typeof preview.calculationSnapshot.quantity.unit !== "string"
      || typeof preview.calculationSnapshot.display?.amountToman !== "string"
      || Object.hasOwn(preview.item.details ?? {}, "purityPpm")) {
      throw new Error("BFF_UNAVAILABLE");
    }
    const { quantity, display } = preview.calculationSnapshot;
    manualRateStatus.textContent = `پیش‌نمایش، بدون انتشار: ${catalogItemText(preview.item)} — ${manualRateSideLabel(preview.side)} — ${preview.amountIrr} ریال بر ${preview.perUnit}. مبلغ نمونه برای گام ${quantity.value} ${quantity.unit}: ${display.amountToman} تومان. اعتبار تا ${new Date(preview.validUntil).toLocaleString("fa-IR")}.`;
    pendingManualRate = { body, key: crypto.randomUUID() };
    document.querySelector("#manual-rate-publish-button").disabled = false;
  } catch (error) {
    if (error.status === 401) showLogin(messageFor("REAUTHENTICATION_REQUIRED"));
    else manualRateStatus.textContent = messageFor(error.message);
  }
}

async function publishManualRate() {
  if (!pendingManualRate || !authenticated || !currentBusinessId) return;
  try {
    const body = manualRateBody();
    if (JSON.stringify(body) !== JSON.stringify(pendingManualRate.body)) {
      pendingManualRate = undefined;
      document.querySelector("#manual-rate-publish-button").disabled = true;
      manualRateStatus.textContent = "ورودی تغییر کرده؛ پیش از انتشار دوباره پیش‌نمایش بگیرید.";
      return;
    }
    const { payload } = await post("/bff/business/manual-rates/publish", body, {
      "Idempotency-Key": pendingManualRate.key,
    });
    const rate = payload.rate;
    if (!rate || rate.item.code !== body.itemCode || rate.side !== body.side
      || rate.source !== "MANUAL" || rate.currency !== "IRR"
      || !Number.isInteger(rate.version) || typeof rate.publishedAt !== "string"
      || Object.hasOwn(rate.item.details ?? {}, "purityPpm")) {
      throw new Error("BFF_UNAVAILABLE");
    }
    manualRateStatus.textContent = payload.replayed
      ? `انتشار قبلی بازیابی شد؛ نسخه ${rate.version} تغییر نکرد.`
      : `نسخه ${rate.version} با زمان سرور ${new Date(rate.publishedAt).toLocaleString("fa-IR")} منتشر شد.`;
    pendingManualRate = undefined;
    document.querySelector("#manual-rate-publish-button").disabled = true;
    await readCurrentManualRate();
    await readManualRateHistory();
  } catch (error) {
    if (error.status === 401) showLogin(messageFor("REAUTHENTICATION_REQUIRED"));
    else {
      if (error.status && error.status < 500) {
        pendingManualRate = undefined;
        document.querySelector("#manual-rate-publish-button").disabled = true;
      }
      manualRateStatus.textContent = messageFor(error.message);
    }
  }
}

async function readCurrentManualRate() {
  if (!authenticated || !currentBusinessId) return;
  try {
    const body = {
      businessId: currentBusinessId,
      itemCode: document.querySelector("#manual-rate-item-code").value.trim(),
      side: document.querySelector("#manual-rate-side").value,
    };
    const { payload } = await post("/bff/business/manual-rates/current", body);
    if (!payload.item || payload.item.code !== body.itemCode) throw new Error("BFF_UNAVAILABLE");
    if (!payload.rate) {
      manualRateCurrent.textContent = "برای این کالا و جهت نرخ معتبر فعلی وجود ندارد؛ نسخهٔ منقضی یا غیرفعال نمایش داده نمی‌شود.";
      return;
    }
    const rate = payload.rate;
    if (!rate.isValid || !rate.isCurrent || rate.source !== "MANUAL") throw new Error("BFF_UNAVAILABLE");
    manualRateCurrent.textContent = `${catalogItemText(payload.item)} — ${manualRateSideLabel(rate.side)} — ${rate.amountIrr} ریال بر ${rate.perUnit} — نسخه ${rate.version} — معتبر تا ${new Date(rate.validUntil).toLocaleString("fa-IR")}.`;
  } catch (error) {
    if (error.status === 401) showLogin(messageFor("REAUTHENTICATION_REQUIRED"));
    else manualRateCurrent.textContent = messageFor(error.message);
  }
}

async function readManualRateHistory() {
  if (!authenticated || !currentBusinessId) return;
  try {
    const body = {
      businessId: currentBusinessId,
      itemCode: document.querySelector("#manual-rate-item-code").value.trim(),
    };
    const { payload } = await post("/bff/business/manual-rates/history", body);
    if (!payload.item || payload.item.code !== body.itemCode || !Array.isArray(payload.rates)) {
      throw new Error("BFF_UNAVAILABLE");
    }
    manualRateHistory.replaceChildren(...payload.rates.map((rate) => {
      const row = document.createElement("li");
      row.textContent = `${manualRateSideLabel(rate.side)} — نسخه ${rate.version} — ${rate.amountIrr} ریال بر ${rate.perUnit} — ${rate.isValid ? "معتبر" : "منقضی/غیرفعال/جایگزین‌شده"} — ${new Date(rate.publishedAt).toLocaleString("fa-IR")}`;
      return row;
    }));
    if (payload.rates.length === 0) manualRateCurrent.textContent = "هنوز نسخه‌ای برای این کالا ثبت نشده است.";
  } catch (error) {
    if (error.status === 401) showLogin(messageFor("REAUTHENTICATION_REQUIRED"));
    else manualRateStatus.textContent = messageFor(error.message);
  }
}

document.querySelector("#manual-rate-preview-button").addEventListener("click", previewManualRate);
document.querySelector("#manual-rate-publish-button").addEventListener("click", publishManualRate);
document.querySelector("#manual-rate-current-button").addEventListener("click", readCurrentManualRate);
document.querySelector("#manual-rate-history-button").addEventListener("click", readManualRateHistory);
manualRateForm.addEventListener("input", () => {
  pendingManualRate = undefined;
  document.querySelector("#manual-rate-publish-button").disabled = true;
});

function createRegistrationFlowId() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function captureInvitation() {
  const fragment = new URLSearchParams(location.hash.slice(1));
  const candidate = fragment.get("invite");
  if (candidate === null) return;
  history.replaceState(null, "", location.pathname + location.search);
  invitationPanel.hidden = false;
  if (!/^[A-Za-z0-9_-]{43}$/.test(candidate)) {
    message(messageFor("INVALID_INVITATION"), "error");
    return;
  }
  invitationToken = candidate;
}

invitationDisclosureConsent.addEventListener("change", updateInvitationAcceptanceAvailability);

registrationForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = document.querySelector("#registration-submit");
  button.disabled = true;
  registrationStatus.textContent = "";
  try {
    registrationFlowId = createRegistrationFlowId();
    const body = {
      flowId: registrationFlowId,
      mobile: document.querySelector("#registration-mobile").value.trim(),
      password: document.querySelector("#registration-password").value,
      displayName: document.querySelector("#registration-display-name").value.trim(),
    };
    const { response } = await post("/bff/register", body);
    if (response.status !== 202) throw new Error("BFF_UNAVAILABLE");
    registrationForm.hidden = true;
    registrationVerificationForm.hidden = false;
    registrationStatus.textContent = "کد تأیید را وارد کنید؛ پس از تکمیل، جداگانه وارد همین حساب شوید.";
  } catch (error) {
    if (error.status === 401) showLogin(messageFor("REAUTHENTICATION_REQUIRED"));
    else registrationStatus.textContent = messageFor(error.message);
  } finally {
    button.disabled = false;
  }
});

registrationVerificationForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = document.querySelector("#registration-verify");
  button.disabled = true;
  try {
    const code = document.querySelector("#registration-code").value.trim();
    let result;
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const { payload } = await post("/bff/register/verify", {
        flowId: registrationFlowId,
        code,
      });
      if (payload.status === "Ready") {
        result = payload;
        break;
      }
      if (payload.status !== "PendingCredential") throw new Error("BFF_UNAVAILABLE");
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    if (!result) {
      registrationStatus.textContent = "ثبت‌نام هنوز در حال آماده‌سازی است؛ کد را دوباره تأیید کنید.";
      return;
    }
    const mobile = document.querySelector("#registration-mobile").value.trim();
    document.querySelector("#mobile").value = mobile;
    document.querySelector("#registration-password").value = "";
    document.querySelector("#registration-code").value = "";
    registrationFlowId = undefined;
    registrationVerificationForm.hidden = true;
    registrationPanel.hidden = true;
    loginPanel.hidden = false;
    registrationStatus.textContent = "";
    message("ثبت‌نام تکمیل شد؛ برای پذیرش دعوت وارد حساب خود شوید.", "success");
  } catch (error) {
    if (error.status === 401) showLogin(messageFor("REAUTHENTICATION_REQUIRED"));
    else registrationStatus.textContent = messageFor(error.message);
  } finally {
    button.disabled = false;
  }
});

acceptInvitationButton.addEventListener("click", async () => {
  if (!authenticated || !invitationToken) return;
  acceptInvitationButton.disabled = true;
  acceptInvitationButton.textContent = "در حال بررسی دعوت…";
  try {
    const { payload } = await post("/bff/business/invitations/accept", { token: invitationToken });
    if (typeof payload.businessId !== "string"
      || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(payload.businessId)) {
      throw new Error("BUSINESS_UNAVAILABLE");
    }
    acceptedBusinessId = payload.businessId;
    relationshipStatusPanel.hidden = false;
    relationshipStatusText.textContent = "پذیرش ثبت شد؛ در حال دریافت وضعیت رابطه…";
    invitationToken = undefined;
    invitationPanel.hidden = true;
    await refreshRelationshipStatus();
  } catch (error) {
    if (error.status === 401) showLogin(messageFor("REAUTHENTICATION_REQUIRED"));
    else message(messageFor(error.message), "error");
  } finally {
    acceptInvitationButton.textContent = "پذیرش دعوت";
    acceptInvitationButton.disabled = !authenticated || !invitationToken;
  }
});

function relationshipStatusLabel(status) {
  if (status === "PendingApproval") return "در انتظار تأیید معرف؛ تا آن زمان دسترسی معامله فعال نیست.";
  if (status === "Active") return "معرف شما را تأیید کرده است.";
  if (status === "Rejected") return "معرف درخواست را رد کرده است.";
  if (status === "Suspended") return "رابطه کسب‌وکار شما تعلیق شده است.";
  throw new Error("BUSINESS_UNAVAILABLE");
}

async function refreshRelationshipStatus() {
  if (!authenticated || !acceptedBusinessId) return;
  refreshRelationshipStatusButton.disabled = true;
  try {
    const { payload } = await post("/bff/business/customers/relationship-status", {
      businessId: acceptedBusinessId,
    });
    relationshipStatusText.textContent = relationshipStatusLabel(payload.status);
    relationshipStatusPanel.hidden = false;
  } catch (error) {
    if (error.status === 401) showLogin(messageFor("REAUTHENTICATION_REQUIRED"));
    else message(messageFor(error.message), "error");
  } finally {
    refreshRelationshipStatusButton.disabled = false;
  }
}

refreshRelationshipStatusButton.addEventListener("click", refreshRelationshipStatus);

function renderIntroductions(customers, canManageInvitationPermissions) {
  pendingIntroductions.replaceChildren();
  for (const customer of customers) {
    const item = document.createElement("li");
    const label = document.createElement("span");
    const mobile = customer.verifiedMobile
      ? `موبایل تأییدشده: ${customer.verifiedMobile}`
      : "موبایل تأییدشده در دسترس نیست";
    const status = customer.relationshipStatus === "PendingApproval"
      ? "در انتظار تصمیم معرف"
      : "عضویت فعال";
    label.textContent = `${customer.displayName} — ${mobile} — ${status}`;
    const actions = document.createElement("div");
    actions.className = "decision-actions";
    for (const [decision, title] of customer.relationshipStatus === "PendingApproval"
      ? [["approval", "تأیید"], ["rejection", "رد"]] : []) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "secondary";
      button.textContent = title;
      button.addEventListener("click", async () => {
        button.disabled = true;
        try {
          await post(`/bff/business/customers/introducer-${decision}`, {
            businessId: currentBusinessId,
            customerPersonId: customer.personId,
          });
          message(decision === "approval" ? "معرفی مشتری تأیید شد." : "معرفی مشتری رد شد.", "success");
          await loadPendingIntroductions();
        } catch (error) {
          if (error.status === 401) showLogin(messageFor("REAUTHENTICATION_REQUIRED"));
          else message(messageFor(error.message), "error");
        } finally {
          button.disabled = false;
        }
      });
      actions.append(button);
    }
    if (customer.relationshipStatus === "Active" && canManageInvitationPermissions) {
      const permissionButton = document.createElement("button");
      permissionButton.type = "button";
      permissionButton.className = "secondary";
      permissionButton.textContent = customer.invitationPermissionEnabled
        ? "لغو مجوز دعوت"
        : "اعطای مجوز دعوت";
      permissionButton.addEventListener("click", async () => {
        permissionButton.disabled = true;
        try {
          await post("/bff/business/customer-invitation-permission", {
            businessId: currentBusinessId,
            customerPersonId: customer.personId,
            enabled: !customer.invitationPermissionEnabled,
          });
          message(customer.invitationPermissionEnabled
            ? "مجوز دعوت مشتری لغو شد."
            : "مجوز دعوت برای مشتری فعال شد.", "success");
          await loadPendingIntroductions();
        } catch (error) {
          if (error.status === 401) showLogin(messageFor("REAUTHENTICATION_REQUIRED"));
          else message(messageFor(error.message), "error");
        } finally {
          permissionButton.disabled = false;
        }
      });
      actions.append(permissionButton);
    }
    item.append(label, actions);
    pendingIntroductions.append(item);
  }
}

async function loadPendingIntroductions() {
  if (!authenticated || !currentBusinessId) return;
  refreshIntroductionsButton.disabled = true;
  try {
    const { payload } = await post("/bff/business/customers/introductions", {
      businessId: currentBusinessId,
    });
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (!Array.isArray(payload.customerPersonIds) || payload.customerPersonIds.length > 100
      || !Array.isArray(payload.customers) || payload.customers.length !== payload.customerPersonIds.length
      || typeof payload.canManageInvitationPermissions !== "boolean"
      || payload.customerPersonIds.some((id) => typeof id !== "string" || !uuidPattern.test(id))
      || payload.customers.some((customer) => !customer || !uuidPattern.test(customer.personId)
        || typeof customer.displayName !== "string" || customer.displayName.length < 1
        || customer.displayName.length > 120
        || typeof customer.invitationPermissionEnabled !== "boolean"
        || customer.verifiedMobile !== null
          && (typeof customer.verifiedMobile !== "string"
            || !/^\+989[0-9]{9}$/.test(customer.verifiedMobile))
        || !["PendingApproval", "Active"].includes(customer.relationshipStatus))
      || payload.customers.some((customer) => !payload.customerPersonIds.includes(customer.personId))) {
      throw new Error("BUSINESS_UNAVAILABLE");
    }
    renderIntroductions(payload.customers, payload.canManageInvitationPermissions);
  } catch (error) {
    pendingIntroductions.replaceChildren();
    if (error.status === 401) showLogin(messageFor("REAUTHENTICATION_REQUIRED"));
    else if (error.status !== 404) message(messageFor(error.message), "error");
  } finally {
    refreshIntroductionsButton.disabled = false;
  }
}

refreshIntroductionsButton.addEventListener("click", loadPendingIntroductions);

invitationForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!authenticated || !currentBusinessId) return;
  issueInvitationButton.disabled = true;
  issuedInvitationId = undefined;
  issuedInvitationBusinessId = undefined;
  issuedInvitation.hidden = true;
  invitationLink.value = "";
  try {
    const proofMethod = document.querySelector("#invitation-proof-method").value;
    const request = {
      businessId: currentBusinessId,
      purpose: document.querySelector("#invitation-purpose").value,
      recipientProofMethod: proofMethod,
      recipientContact: document.querySelector("#invitation-contact").value.trim(),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    };
    const { payload } = await post("/bff/business/invitations/issue", request);
    if (typeof payload.invitationId !== "string" || typeof payload.token !== "string"
      || !/^[A-Za-z0-9_-]{43}$/.test(payload.token)) {
      throw new Error("BUSINESS_UNAVAILABLE");
    }
    issuedInvitationId = payload.invitationId;
    issuedInvitationBusinessId = currentBusinessId;
    invitationLink.value = `${location.origin}${location.pathname}${location.search}#invite=${payload.token}`;
    issuedInvitation.hidden = false;
    message("دعوت یک‌بارمصرف صادر شد؛ پیام ارسال نشده است. پیوند فقط اکنون نمایش داده می‌شود.", "success");
  } catch (error) {
    if (error.status === 401) showLogin(messageFor("REAUTHENTICATION_REQUIRED"));
    else message(messageFor(error.message), "error");
  } finally {
    issueInvitationButton.disabled = false;
  }
});

revokeInvitationButton.addEventListener("click", async () => {
  if (!authenticated || !issuedInvitationBusinessId || !issuedInvitationId) return;
  revokeInvitationButton.disabled = true;
  try {
    await post("/bff/business/invitations/revoke", {
      businessId: issuedInvitationBusinessId,
      invitationId: issuedInvitationId,
    });
    issuedInvitationId = undefined;
    issuedInvitationBusinessId = undefined;
    issuedInvitation.hidden = true;
    invitationLink.value = "";
    message("دعوت باطل شد.", "success");
  } catch (error) {
    if (error.status === 401) showLogin(messageFor("REAUTHENTICATION_REQUIRED"));
    else message(messageFor(error.message), "error");
  } finally {
    revokeInvitationButton.disabled = false;
  }
});

async function readBusiness(businessId) {
  try {
    const { payload } = await post("/bff/business/read", { businessId });
    const business = payload.business;
    if (!Array.isArray(business.capabilities)
      || business.capabilities.some((key) => typeof key !== "string" || !/^[A-Z][A-Z0-9_]{0,63}$/.test(key))) {
      throw new Error("BUSINESS_UNAVAILABLE");
    }
    if (issuedInvitationBusinessId && issuedInvitationBusinessId !== business.id) {
      issuedInvitationId = undefined;
      issuedInvitationBusinessId = undefined;
      issuedInvitation.hidden = true;
      invitationLink.value = "";
    }
    currentBusinessId = business.id;
    currentBusinessCapabilities = [...business.capabilities];
    commerceCatalogPanel.hidden = !previewCapabilities.commerceCatalogEnabled
      || !currentBusinessCapabilities.includes("COMMERCE");
    purchaseReferencePanel.hidden = commerceCatalogPanel.hidden;
    manualRatePanel.hidden = !previewCapabilities.tradingEnabled
      || !currentBusinessCapabilities.includes("COMMERCE");
    resetManualRatePanel();
    resetPurchaseReferencePanel();
    catalogItems.replaceChildren();
    catalogStatus.textContent = "";
    document.querySelector("#detail-name").textContent = business.displayName;
    document.querySelector("#detail-status").textContent = business.status === "Active" ? "فعال" : business.status;
    document.querySelector("#detail-locale").textContent = business.defaultLocale;
    detailCapabilities.textContent = currentBusinessCapabilities.length
      ? currentBusinessCapabilities.map((key) => key === "SERVICE" ? "خدمات (Service)"
        : key === "COMMERCE" ? "بازرگانی (Commerce)" : key).join("، ")
      : "هیچ قابلیتی فعال نیست";
    document.querySelector("#detail-id").textContent = business.id;
    document.querySelector("#detail-placeholder").hidden = true;
    detailFields.hidden = false;
    capabilityConfigurationPanel.hidden = !previewCapabilities.businessCapabilityConfigurationEnabled
      || !business.organizationId
      || currentBusinessCapabilities.some((key) => !capabilityDefinitions.some((entry) => entry.key === key));
    setCapabilitySelections(businessConfigurationCapabilities, currentBusinessCapabilities);
    invitationManagementPanel.hidden = false;
    for (const button of businessList.querySelectorAll("button")) {
      button.setAttribute("aria-current", button.dataset.businessId === currentBusinessId ? "true" : "false");
    }
    message("");
    await loadPendingIntroductions();
  } catch (error) {
    if (error.status === 401) showLogin(messageFor("REAUTHENTICATION_REQUIRED"));
    else message(messageFor(error.message), "error");
  }
}

async function loadBusinesses() {
  if (!previewCapabilities.businessReadEnabled) return;
  businessCreationPanel.hidden = !previewCapabilities.businessCreationEnabled;
  const { payload } = await post("/bff/business/list", {});
  businessList.replaceChildren();
  const businesses = payload.businesses;
  emptyBusinesses.hidden = businesses.length !== 0;
  for (const business of businesses) {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.businessId = business.id;
    button.textContent = business.displayName;
    button.addEventListener("click", () => readBusiness(business.id));
    item.append(button);
    businessList.append(item);
  }
  if (businesses.length === 1) await readBusiness(businesses[0].id);
  else {
    currentBusinessId = undefined;
    invitationManagementPanel.hidden = true;
    capabilityConfigurationPanel.hidden = true;
    commerceCatalogPanel.hidden = true;
    purchaseReferencePanel.hidden = true;
    resetPurchaseReferencePanel();
    catalogItems.replaceChildren();
    catalogStatus.textContent = "";
    detailFields.hidden = true;
    document.querySelector("#detail-placeholder").hidden = false;
  }
}

saveCapabilitiesButton.addEventListener("click", async () => {
  if (!authenticated || !currentBusinessId || !previewCapabilities.businessCapabilityConfigurationEnabled) return;
  saveCapabilitiesButton.disabled = true;
  const capabilities = selectedCapabilityKeys(businessConfigurationCapabilities);
  const requestBody = { businessId: currentBusinessId, capabilities };
  const requestFingerprint = JSON.stringify(requestBody);
  if (!pendingCapabilityRequest || pendingCapabilityRequest.fingerprint !== requestFingerprint) {
    pendingCapabilityRequest = {
      fingerprint: requestFingerprint,
      key: crypto.randomUUID(),
    };
  }
  try {
    const { payload } = await post("/bff/business/capabilities", requestBody, {
      "Idempotency-Key": pendingCapabilityRequest.key,
    });
    if (payload.businessId !== currentBusinessId || !Array.isArray(payload.capabilities)
      || payload.capabilities.some((key) => !["SERVICE", "COMMERCE"].includes(key))) {
      throw new Error("BUSINESS_UNAVAILABLE");
    }
    currentBusinessCapabilities = [...payload.capabilities];
    pendingCapabilityRequest = undefined;
    setCapabilitySelections(businessConfigurationCapabilities, currentBusinessCapabilities);
    detailCapabilities.textContent = currentBusinessCapabilities.length
      ? currentBusinessCapabilities.map(capabilityLabel).join("، ")
      : "هیچ قابلیتی فعال نیست";
    commerceCatalogPanel.hidden = !previewCapabilities.commerceCatalogEnabled
      || !currentBusinessCapabilities.includes("COMMERCE");
    purchaseReferencePanel.hidden = commerceCatalogPanel.hidden;
    manualRatePanel.hidden = !previewCapabilities.tradingEnabled
      || !currentBusinessCapabilities.includes("COMMERCE");
    resetManualRatePanel();
    message("قابلیت‌های کسب‌وکار به‌روزرسانی شد.", "success");
  } catch (error) {
    if (error.status === 401) showLogin(messageFor("REAUTHENTICATION_REQUIRED"));
    else message(messageFor(error.message), "error");
  } finally {
    saveCapabilitiesButton.disabled = false;
  }
});

businessCreationForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!authenticated || !previewCapabilities.businessCreationEnabled) return;
  const body = {
    displayName: document.querySelector("#business-creation-name").value,
    capabilities: selectedCapabilityKeys(businessCreationCapabilities),
  };
  if (body.capabilities.length === 0) {
    message("برای ایجاد کسب‌وکار دست‌کم یک قابلیت انتخاب کنید.", "error");
    return;
  }
  if (!pendingBusinessCreate || JSON.stringify(pendingBusinessCreate.body) !== JSON.stringify(body)) {
    pendingBusinessCreate = { body, key: crypto.randomUUID() };
  }
  for (const control of businessCreationForm.querySelectorAll("input, button, select, textarea")) {
    control.disabled = true;
  }
  try {
    const { payload } = await post("/bff/business/create", body, {
      "Idempotency-Key": pendingBusinessCreate.key,
    });
    if (typeof payload.businessId !== "string"
      || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(payload.businessId)
      || typeof payload.replayed !== "boolean") {
      throw new Error("BUSINESS_UNAVAILABLE");
    }
    pendingBusinessCreate = undefined;
    await loadBusinesses();
    await readBusiness(payload.businessId);
    document.querySelector("#business-creation-name").value = "";
    message(payload.replayed ? "کسب‌وکار قبلاً ایجاد شده و دوباره ثبت نشد." : "کسب‌وکار ایجاد شد.", "success");
  } catch (error) {
    if (error.status === 401) showLogin(messageFor("REAUTHENTICATION_REQUIRED"));
    else {
      if (error.status && error.status < 500) pendingBusinessCreate = undefined;
      message(messageFor(error.message), "error");
    }
  } finally {
    for (const control of businessCreationForm.querySelectorAll("input, button, select, textarea")) {
      control.disabled = false;
    }
  }
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = document.querySelector("#login-button");
  button.disabled = true;
  try {
    const contact = document.querySelector("#mobile").value.trim();
    const password = document.querySelector("#password").value;
    const credentials = contact.includes("@") ? { email: contact, password } : { mobile: contact, password };
    const { payload } = await post("/bff/login", credentials);
    requestToken = undefined;
    await csrf();
    showDashboard(payload.person);
    if (previewCapabilities.businessReadEnabled) {
      await loadCapabilityDefinitions();
      await loadBusinesses();
    }
    else if (previewCapabilities.reviewerAccountsOnly) message("ورود بازبین مجاز انجام شد؛ قابلیت‌های کسب‌وکار در این پیکربندی فعال نیستند.");
    document.querySelector("#password").value = "";
    if (emptyBusinesses.hidden === false) message("ورود انجام شد؛ هنوز فروشگاه مجازی برای این حساب ثبت نشده است.");
  } catch (error) {
    if (error.status === 401 && error.message === "REAUTHENTICATION_REQUIRED") {
      showLogin(messageFor("REAUTHENTICATION_REQUIRED"));
    } else if (error.status === 401) message(messageFor("UNAUTHORIZED"), "error");
    else if (error.status === 409) message("نشست دیگری فعال است؛ صفحه را تازه‌سازی کنید.", "error");
    else message(messageFor(error.message), "error");
  } finally {
    button.disabled = false;
  }
});

document.querySelector("#logout-button").addEventListener("click", async () => {
  try {
    await post("/bff/logout", {});
    requestToken = undefined;
    acceptedBusinessId = undefined;
    relationshipStatusPanel.hidden = true;
    invitationManagementPanel.hidden = true;
    issuedInvitationId = undefined;
    issuedInvitationBusinessId = undefined;
    showLogin("با موفقیت خارج شدید.");
    await csrf();
  } catch (error) {
    if (error.status === 401) {
      requestToken = undefined;
      showLogin(messageFor("REAUTHENTICATION_REQUIRED"));
    } else message(messageFor(error.message), "error");
  }
});

async function initialize() {
  captureInvitation();
  try {
    await loadPreviewCapabilities();
    if (previewCapabilities.registrationEnabled && invitationToken) registrationPanel.hidden = false;
    if (invitationToken && !previewCapabilities.invitationAcceptanceEnabled) {
      invitationPreviewUnavailable.hidden = false;
      document.querySelector(".consent-label").hidden = true;
      acceptInvitationButton.hidden = true;
    }
    if (!previewCapabilities.businessReadEnabled) document.querySelector(".store-layout").hidden = true;
    await csrf();
    const { payload } = await post("/bff/me", {});
    showDashboard(payload.person);
    if (previewCapabilities.businessReadEnabled) {
      await loadCapabilityDefinitions();
      await loadBusinesses();
    }
    else if (previewCapabilities.reviewerAccountsOnly) message("ورود بازبین مجاز انجام شد؛ قابلیت‌های کسب‌وکار در این پیکربندی فعال نیستند.");
  } catch (error) {
    requestToken = undefined;
    if (error.status === 401) showLogin(messageFor("REAUTHENTICATION_REQUIRED"));
    else showLogin(messageFor(error.message));
  }
}

void initialize();
