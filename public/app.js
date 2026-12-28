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
let currentBusinessIsOwner = false;
let currentBusinessCapabilities = [];
let pendingCapabilityRequest;
let invitationToken;
let acceptedBusinessId;
let issuedInvitationId;
let issuedInvitationBusinessId;
let registrationFlowId;
let registrationStage = "Start";
let registrationContact = "";
let registrationExpiresAt = 0;
let registrationResendAt = 0;
let registrationRetryAt = 0;
let registrationBusy = false;
let registrationCompleting = false;
let registrationDismissed = false;
let registrationGeneration = 0;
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
  if (code === "VALIDATION_FAILED") return "اطلاعات ثبت‌نام معتبر نیست؛ نام، راه تماس و رمز عبور را بررسی کنید.";
  if (code === "VERIFICATION_FAILED") return "کد تأیید معتبر نیست یا اعتبار آن پایان یافته است.";
  if (code === "REGISTRATION_FLOW_EXPIRED") return "مهلت ثبت‌نام پایان یافته است؛ دوباره شروع کنید.";
  if (code === "USERNAME_UNAVAILABLE") return "این نام کاربری در دسترس نیست؛ نام دیگری انتخاب کنید.";
  if (code === "RATE_LIMITED") return "تعداد درخواست‌ها زیاد است؛ پس از پایان زمان انتظار دوباره تلاش کنید.";
  if (code === "SESSION_ALREADY_ACTIVE") return "حسابی در این مرورگر وارد شده است؛ صفحه را تازه‌سازی کنید.";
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
  if (code === "FORBIDDEN" || code === "OWNER_NOT_AUTHORIZED" || code === "MANAGER_ONLY")
    return "فقط مالک یا مدیر مجاز این کسب‌وکار می‌تواند این عملیات را انجام دهد.";
  if (code === "DOCUMENT_NOT_FOUND") return "سند خرید در همین کسب‌وکار پیدا نشد.";
  if (code === "REFERENCE_NOT_FOUND") return "کد قطعه یا محموله در همین کسب‌وکار پیدا نشد.";
  if (code === "REFERENCE_QUANTITY_MISMATCH")
    return "مقدار سند با مقدار ثبت‌شدهٔ قطعه یا محموله یکسان نیست.";
  if (code === "ITEM_REFERENCE_MISMATCH")
    return "مرجع کالا، نوع یا مقدار با کالای canonical همین کسب‌وکار نمی‌خواند.";
  if (code === "INVALID_CURRENCY_AMOUNT" || code === "UNSUPPORTED_SETTLEMENT_CURRENCY")
    return "مبلغ باید عدد صحیح ریالی یا تومانی باشد؛ مبلغ تومانی باید مضرب ۱۰ باشد.";
  if (code === "INVALID_TRADE_ACCESS_STATE") return "وضعیت درخواست‌شده برای دسترسی معامله معتبر نیست.";
  if (code === "AUTHORIZATION_UNAVAILABLE") return "سرویس مجوز در دسترس نیست؛ وضعیت تغییر نکرد.";
  if (code === "INVALID_REQUEST") return "ورودی معتبر نیست؛ فیلدها را بررسی کنید.";
  if (code === "INVALID_INVITATION") return "دعوت معتبر نیست، منقضی شده یا پیش‌تر استفاده شده است.";
  if (code === "SELLER_REQUIRED") return "برای سند خرید، فروشنده را وارد کنید.";
  if (code === "ACTUAL_WEIGHT_REQUIRED") return "برای کالای طلا یا نقره، وزن واقعی را وارد کنید.";
  if (code === "ACTUAL_WEIGHT_MISMATCH" || code === "ACTUAL_WEIGHT_NOT_APPLICABLE")
    return "وزن واقعی با نوع و مقدار کالا نمی‌خواند.";
  if (code === "INVALID_SELLER") return "اطلاعات فروشنده معتبر نیست.";
  if (code === "SELLER_ID_REQUIRED") return "شناسه و نام فروشنده را وارد کنید.";
  if (code === "PURCHASE_DOCUMENT_ALREADY_RECEIVED")
    return "برای این سند قبلاً دریافت فیزیکی ثبت شده است.";
  if (code === "PURCHASE_RECEIPT_MISMATCH") return "مقدار دریافت با مقدار سند خرید یکسان نیست.";
  if (code === "ALLOCATION_REQUIRED") return "پرداخت خروجی باید دست‌کم یک تخصیص به تعهد سند خرید داشته باشد.";
  if (code === "ALLOCATION_EXCEEDS_PAYMENT") return "جمع تخصیص‌ها از مبلغ پرداخت بیشتر است.";
  if (code === "ALLOCATION_EXCEEDS_OBLIGATION") return "مبلغ تخصیص از ماندهٔ تعهد بیشتر است.";
  if (code === "ALLOCATION_MISMATCH") return "طرف‌حساب یا جهت تخصیص با تعهد نمی‌خواند.";
  if (code === "PURCHASE_PAYMENT_SOURCE_MISMATCH")
    return "تخصیص پرداخت به تعهد همین سند خرید متصل نیست.";
  if (code === "PURCHASE_PAYMENT_PARTY_MISMATCH")
    return "فروشندهٔ پرداخت با فروشندهٔ سند خرید یکسان نیست.";
  if (code === "PAYMENT_ALREADY_RECORDED") return "این پرداخت قبلاً ثبت شده است.";
  if (code === "PAYMENT_ALREADY_DECIDED") return "برای این پرداخت قبلاً تصمیم ثبت شده است.";
  if (code === "OBLIGATION_ALREADY_RECORDED") return "برای این سند قبلاً تعهد مالی ثبت شده است.";
  if (code === "OBLIGATION_OVER_CORRECTION" || code === "OBLIGATION_ALREADY_SETTLED")
    return "تعهد تسویه شده یا مبلغ اصلاح بیش از ماندهٔ آن است.";
  if (code === "INVALID_AMOUNT" || code === "INVALID_PARTY" || code === "INVALID_REASON"
    || code === "INVALID_SOURCE" || code === "INVALID_CURRENCY" || code === "INVALID_DATE"
    || code === "INVALID_PARTY_ID" || code === "INVALID_LIMIT" || code === "NON_WHOLE_TOMAN_AMOUNT")
    return "ورودی مالی معتبر نیست؛ مبلغ، طرف‌حساب، ارز و دلیل را بررسی کنید.";
  if (code === "FINANCE_UNAVAILABLE") return "سرویس مالی موقتاً در دسترس نیست.";
  if (code === "INVENTORY_UNAVAILABLE") return "سرویس موجودی موقتاً در دسترس نیست.";
  if (code === "COMMERCE_UNAVAILABLE") return "سرویس بازرگانی موقتاً در دسترس نیست.";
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
  for (const flag of ["purchaseDocumentsEnabled", "purchaseReceiptsEnabled", "financePaymentsEnabled", "counterpartyBalanceEnabled"]) {
    if (typeof result[flag] === "boolean") requiredFlags.push(flag);
  }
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
  if (!response.ok) throw Object.assign(new Error(payload.code || "BFF_UNAVAILABLE"), {
    status: response.status,
    retryAfterSeconds: payload.retryAfterSeconds ?? Number(response.headers.get("Retry-After")),
  });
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
  resetManagementPanels();
  updateInvitationAcceptanceAvailability();
  relationshipStatusPanel.hidden = true;
  invitationManagementPanel.hidden = true;
  capabilityConfigurationPanel.hidden = true;
  commerceCatalogPanel.hidden = true;
  purchaseReferencePanel.hidden = true;
  currentBusinessIsOwner = false;
  customerAdminPanel.hidden = true;
  purchaseDocumentPanel.hidden = true;
  financePanel.hidden = true;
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
  renderRegistration();
}

function showDashboard(person) {
  authenticated = true;
  resetRegistration();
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
  if (registrationBusy || Date.now() < registrationRetryAt || !registrationForm.reportValidity()) return;
  registrationBusy = true;
  registrationStatus.textContent = "";
  const generation = registrationGeneration;
  renderRegistration();
  try {
    registrationFlowId ??= createRegistrationFlowId();
    const contact = document.querySelector("#registration-mobile").value.trim();
    const username = document.querySelector("#registration-username").value.trim();
    const body = {
      flowId: registrationFlowId,
      ...(contact.includes("@") ? { email: contact } : { mobile: contact }),
      ...(username ? { username } : {}),
      password: document.querySelector("#registration-password").value,
      displayName: document.querySelector("#registration-display-name").value.trim(),
    };
    const { response, payload } = await post("/bff/register", body);
    if (generation !== registrationGeneration) return;
    if (response.status !== 202 || payload.status !== "AwaitingVerification") throw new Error("BFF_UNAVAILABLE");
    setRegistrationExpiry(payload.expiresAt);
    registrationContact = contact;
    registrationResendAt = Date.now() + registrationDelay(payload.resendAfterSeconds) * 1000;
    registrationStage = "AwaitingVerification";
    registrationForm.reset();
    registrationStatus.textContent = "کد تأیید را وارد کنید؛ پس از تکمیل، جداگانه وارد همین حساب شوید.";
  } catch (error) {
    if (generation === registrationGeneration) registrationFailure(error);
  } finally {
    if (generation === registrationGeneration) { registrationBusy = false; renderRegistration(); }
  }
});

registrationVerificationForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (registrationBusy || Date.now() < registrationRetryAt || Date.now() >= registrationExpiresAt
    || !registrationFlowId || !registrationVerificationForm.reportValidity()) return;
  registrationBusy = true;
  const generation = registrationGeneration;
  registrationStatus.textContent = "";
  renderRegistration();
  try {
    const code = document.querySelector("#registration-code").value.trim()
      .replace(/[۰-۹٠-٩]/g, digit => String(digit.charCodeAt(0) - (digit >= "۰" ? 1776 : 1632)));
    if (registrationStage === "SetupRequired") {
      const { response, payload } = await post("/bff/register/setup", { flowId: registrationFlowId, code });
      if (generation !== registrationGeneration) return;
      if (response.status !== 202 || payload.status !== "AwaitingSetup") throw new Error("BFF_UNAVAILABLE");
      setRegistrationExpiry(payload.expiresAt);
      registrationStage = "AwaitingSetup";
      registrationCompleting = true;
      document.querySelector("#registration-code").value = "";
      registrationStatus.textContent = "کد تازهٔ تنظیم رمز و رمز عبور جدید را وارد کنید.";
      return;
    }
    const path = registrationCompleting ? "/bff/register/complete" : "/bff/register/verify";
    const proof = { flowId: registrationFlowId, code,
      ...(registrationCompleting ? { newPassword: document.querySelector("#registration-new-password").value } : {}) };
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const { payload } = await post(path, proof);
      if (generation !== registrationGeneration) return;
      if (payload.status === "Ready" || !registrationCompleting && payload.status === "SignInRequired") {
        finishRegistration(payload.credentialOutcome === "ExistingWinner", payload.status === "SignInRequired");
        return;
      }
      if (!registrationCompleting && payload.status === "SetupRequired") {
        registrationStage = "SetupRequired";
        registrationStatus.textContent = "تنظیم رمز لازم است؛ با همین کد تأیید، درخواست کد تنظیم رمز را ارسال کنید.";
        return;
      }
      if (payload.status !== "PendingCredential") throw new Error("BFF_UNAVAILABLE");
      registrationStage = "PendingCredential";
      registrationStatus.textContent = "حساب در حال آماده‌سازی است؛ هنوز امکان ورود ندارد.";
      if (attempt === 9 || Date.now() >= registrationExpiresAt) break;
      await new Promise((resolve) => setTimeout(resolve, 1000));
      if (generation !== registrationGeneration) return;
    }
    registrationStatus.textContent = "حساب همچنان در حال آماده‌سازی است؛ کمی بعد وضعیت را دوباره بررسی کنید.";
  } catch (error) {
    if (generation === registrationGeneration) registrationFailure(error);
  } finally {
    if (generation === registrationGeneration) { registrationBusy = false; renderRegistration(); }
  }
});

function registrationDelay(value) {
  if (!Number.isFinite(value) || value < 0) throw new Error("BFF_UNAVAILABLE");
  return value;
}

function setRegistrationExpiry(value) {
  const expiry = Date.parse(value);
  if (!Number.isFinite(expiry) || expiry <= Date.now()) throw new Error("BFF_UNAVAILABLE");
  registrationExpiresAt = expiry;
}

function registrationFailure(error) {
  const delay = Number(error.retryAfterSeconds);
  if (Number.isFinite(delay) && delay > 0) registrationRetryAt = Date.now() + delay * 1000;
  if (error.message === "REGISTRATION_FLOW_EXPIRED") registrationExpiresAt = Date.now();
  registrationStatus.textContent = messageFor(error.message);
}

function resetRegistration() {
  registrationGeneration += 1;
  registrationFlowId = undefined;
  registrationContact = "";
  registrationStage = "Start";
  registrationExpiresAt = registrationResendAt = registrationRetryAt = 0;
  registrationBusy = registrationCompleting = registrationDismissed = false;
  registrationForm.reset();
  registrationVerificationForm.reset();
  registrationStatus.textContent = "";
  renderRegistration();
}

function finishRegistration(existingWinner, signInRequired) {
  const contact = registrationContact;
  resetRegistration();
  registrationDismissed = true;
  renderRegistration();
  document.querySelector("#mobile").value = contact;
  loginPanel.hidden = false;
  message(existingWinner || signInRequired
    ? "با رمز فعلی حساب وارد شوید؛ این فرایند تغییر رمز عبور قبلی را تأیید نمی‌کند."
    : invitationToken ? "ثبت‌نام تکمیل شد؛ برای پذیرش دعوت وارد حساب خود شوید."
      : "ثبت‌نام تکمیل شد؛ اکنون با ایمیل یا موبایل و رمز عبور خود وارد شوید.", "success");
}

function renderRegistration() {
  registrationPanel.hidden = !previewCapabilities?.registrationEnabled || authenticated || registrationDismissed;
  const start = registrationStage === "Start";
  const expired = !start && registrationExpiresAt > 0 && Date.now() >= registrationExpiresAt;
  const retry = Math.max(0, Math.ceil((registrationRetryAt - Date.now()) / 1000));
  const resend = Math.max(0, Math.ceil((registrationResendAt - Date.now()) / 1000));
  const blocked = registrationBusy || retry > 0;
  registrationPanel.setAttribute("aria-busy", String(registrationBusy));
  registrationForm.hidden = !start;
  registrationVerificationForm.hidden = start;
  for (const control of registrationForm.querySelectorAll("input, button")) control.disabled = blocked;
  for (const control of registrationVerificationForm.querySelectorAll("input, button")) control.disabled = blocked || expired;
  document.querySelector("#registration-setup-password").hidden = !registrationCompleting;
  const nextPassword = document.querySelector("#registration-new-password");
  nextPassword.required = registrationCompleting;
  nextPassword.disabled = !registrationCompleting || blocked || expired;
  document.querySelector("#registration-code-label").textContent = registrationStage === "SetupRequired"
    ? "کد تأیید اولیه" : registrationCompleting ? "کد تنظیم رمز" : "کد تأیید";
  document.querySelector("#registration-verify").textContent = registrationBusy ? "در حال بررسی…"
    : registrationStage === "SetupRequired" ? "درخواست کد تنظیم رمز"
      : registrationCompleting ? "تکمیل تنظیم رمز" : registrationStage === "PendingCredential"
        ? "بررسی دوبارهٔ وضعیت" : "تأیید کد و تکمیل ثبت‌نام";
  const resendButton = document.querySelector("#registration-resend");
  resendButton.hidden = registrationStage !== "AwaitingVerification";
  resendButton.disabled = blocked || expired || resend > 0;
  resendButton.textContent = resend > 0 ? `ارسال دوباره پس از ${resend} ثانیه` : "ارسال دوبارهٔ کد";
  const restart = document.querySelector("#registration-restart");
  restart.hidden = start && !registrationFlowId;
  restart.disabled = blocked;
  document.querySelector("#registration-timing").textContent = retry > 0 ? `تا تلاش دوباره ${retry} ثانیه صبر کنید.`
    : expired ? "مهلت این مرحله پایان یافته است؛ ثبت‌نام را دوباره شروع کنید." : "";
}

registrationForm.addEventListener("input", () => {
  if (!registrationBusy && registrationStage === "Start") registrationFlowId = undefined;
});
document.querySelector("#registration-restart").addEventListener("click", () => {
  if (!registrationBusy && Date.now() >= registrationRetryAt) resetRegistration();
});
document.querySelector("#registration-resend").addEventListener("click", async () => {
  if (registrationBusy || registrationStage !== "AwaitingVerification" || !registrationFlowId
    || Date.now() < Math.max(registrationResendAt, registrationRetryAt) || Date.now() >= registrationExpiresAt) return;
  registrationBusy = true;
  const generation = registrationGeneration;
  renderRegistration();
  try {
    const { response, payload } = await post("/bff/register/resend", { flowId: registrationFlowId });
    if (generation !== registrationGeneration) return;
    if (response.status !== 202 || payload.status !== "Accepted") throw new Error("BFF_UNAVAILABLE");
    registrationResendAt = Date.now() + registrationDelay(payload.resendAfterSeconds) * 1000;
    document.querySelector("#registration-code").value = "";
    registrationStatus.textContent = "درخواست ارسال دوباره ثبت شد؛ کد تازه را وارد کنید.";
  } catch (error) {
    if (generation === registrationGeneration) registrationFailure(error);
  } finally {
    if (generation === registrationGeneration) { registrationBusy = false; renderRegistration(); }
  }
});
setInterval(() => { if (!registrationPanel.hidden) renderRegistration(); }, 1000);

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
    // The server includes organizationId only for an active owner of this Business.
    currentBusinessIsOwner = Boolean(business.organizationId);
    commerceCatalogPanel.hidden = !previewCapabilities.commerceCatalogEnabled
      || !currentBusinessCapabilities.includes("COMMERCE");
    purchaseReferencePanel.hidden = commerceCatalogPanel.hidden;
    updateManagementPanelVisibility();
    resetManagementPanels();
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
    currentBusinessIsOwner = false;
    resetManagementPanels();
    invitationManagementPanel.hidden = true;
    capabilityConfigurationPanel.hidden = true;
    commerceCatalogPanel.hidden = true;
    purchaseReferencePanel.hidden = true;
    customerAdminPanel.hidden = true;
    purchaseDocumentPanel.hidden = true;
    financePanel.hidden = true;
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
    updateManagementPanelVisibility();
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

const customerAdminPanel = document.querySelector("#customer-admin-panel");
const customersState = document.querySelector("#customers-state");
const customerList = document.querySelector("#customer-list");
const customerDetail = document.querySelector("#customer-detail");
const customerDetailFields = document.querySelector("#customer-detail-fields");
const customerDetailState = document.querySelector("#customer-detail-state");
const customerIntroducerHistory = document.querySelector("#customer-introducer-history");
const customerAccessHistory = document.querySelector("#customer-access-history");
const tradeAccessForm = document.querySelector("#trade-access-form");
const tradeAccessStatus = document.querySelector("#trade-access-status");
const purchaseDocumentPanel = document.querySelector("#purchase-document-panel");
const purchaseDocumentForm = document.querySelector("#purchase-document-form");
const purchaseDocumentStatus = document.querySelector("#purchase-document-status");
const purchaseDocumentListState = document.querySelector("#purchase-document-list-state");
const purchaseDocumentList = document.querySelector("#purchase-document-list");
const purchaseDocumentDetail = document.querySelector("#purchase-document-detail");
const purchaseDocumentDetailFields = document.querySelector("#purchase-document-detail-fields");
const purchaseReceiptCreateButton = document.querySelector("#purchase-receipt-create-button");
const purchaseReceiptStatus = document.querySelector("#purchase-receipt-status");
const financePanel = document.querySelector("#finance-panel");
const financePartyType = document.querySelector("#finance-party-type");
const financePartyId = document.querySelector("#finance-party-id");
const financePartyName = document.querySelector("#finance-party-name");
const financeCurrency = document.querySelector("#finance-currency");
const financeDocumentId = document.querySelector("#finance-document-id");
const financeObligationAmount = document.querySelector("#finance-obligation-amount");
const financeObligationReason = document.querySelector("#finance-obligation-reason");
const financeObligationId = document.querySelector("#finance-obligation-id");
const financePaymentDirection = document.querySelector("#finance-payment-direction");
const financePaymentAmount = document.querySelector("#finance-payment-amount");
const financeAllocationAmount = document.querySelector("#finance-allocation-amount");
const financeReceiptReference = document.querySelector("#finance-receipt-reference");
const financePaymentReason = document.querySelector("#finance-payment-reason");
const financePaymentId = document.querySelector("#finance-payment-id");
const financeDecisionReason = document.querySelector("#finance-decision-reason");
const financeBalanceStatus = document.querySelector("#finance-balance-status");
const financeBalanceValue = document.querySelector("#finance-balance-value");
const financeLedger = document.querySelector("#finance-ledger");
const financeObligationStatus = document.querySelector("#finance-obligation-status");
const financeObligations = document.querySelector("#finance-obligations");
const financePaymentStatus = document.querySelector("#finance-payment-status");
const financePayments = document.querySelector("#finance-payments");
const financeDecisionStatus = document.querySelector("#finance-decision-status");
let selectedCustomerId;
let pendingTradeAccess;
let pendingPurchaseDocument;
let lastPurchaseDocument;

// Logout must not leave customer or purchase-document data in the DOM.
function resetManagementPanels() {
  customerList.replaceChildren();
  sectionText(customersState, "");
  customerDetail.hidden = true;
  customerDetailFields.hidden = true;
  for (const value of customerDetailFields.querySelectorAll("dd")) value.textContent = "";
  customerIntroducerHistory.replaceChildren();
  customerAccessHistory.replaceChildren();
  sectionText(customerDetailState, "");
  tradeAccessForm.hidden = true;
  tradeAccessForm.reset();
  sectionText(tradeAccessStatus, "");
  selectedCustomerId = undefined;
  pendingTradeAccess = undefined;
  purchaseDocumentList.replaceChildren();
  sectionText(purchaseDocumentListState, "");
  purchaseDocumentDetail.hidden = true;
  purchaseDocumentDetailFields.hidden = true;
  for (const value of purchaseDocumentDetailFields.querySelectorAll("dd")) value.textContent = "";
  purchaseDocumentForm.reset();
  sectionText(purchaseDocumentStatus, "");
  sectionText(purchaseReceiptStatus, "");
  pendingPurchaseDocument = undefined;
  lastPurchaseDocument = undefined;
  for (const element of [financeLedger, financeObligations, financePayments]) element.replaceChildren();
  for (const element of [financeBalanceStatus, financeObligationStatus, financePaymentStatus, financeDecisionStatus]) sectionText(element, "");
  financeBalanceValue.textContent = "";
}

const momentFormat = new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short" });

function sectionText(element, text, kind = "info") {
  element.textContent = text;
  element.dataset.kind = kind;
  element.hidden = !text;
}

function formatNumber(value) {
  try {
    return BigInt(value).toLocaleString("fa-IR");
  } catch {
    return "—";
  }
}

function formatMoment(value) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "—" : momentFormat.format(parsed);
}

function relationshipLabel(status) {
  return {
    PendingApproval: "در انتظار تأیید معرف",
    Active: "فعال",
    Rejected: "ردشده",
    Suspended: "معلق",
  }[status] ?? "نامشخص";
}

function accessLabel(state) {
  return state === "SUSPENDED" ? "معلق" : "برقرار";
}

function unitLabel(unit) {
  return { g: "گرم", piece: "عدد", banknote: "اسکناس" }[unit] ?? unit ?? "";
}

function managementError(error, element) {
  if (error.status === 401) {
    showLogin(messageFor("REAUTHENTICATION_REQUIRED"));
    return;
  }
  sectionText(element, messageFor(error.message), error.status === 403 ? "warning" : "error");
}

function updateManagementPanelVisibility() {
  customerAdminPanel.hidden = !currentBusinessIsOwner || !previewCapabilities.businessCustomerAdminEnabled;
  purchaseDocumentPanel.hidden = !currentBusinessIsOwner || !previewCapabilities.purchaseDocumentsEnabled;
  financePanel.hidden = !currentBusinessIsOwner
    || (!previewCapabilities.financePaymentsEnabled && !previewCapabilities.counterpartyBalanceEnabled);
}

function managementBusiness(element) {
  if (!authenticated || !currentBusinessId || !currentBusinessIsOwner) {
    sectionText(element, "برای این بخش یک فروشگاه مجاز را انتخاب کنید.");
    return false;
  }
  return true;
}

async function loadCustomers() {
  if (!managementBusiness(customersState)) return;
  sectionText(customersState, "در حال خواندن فهرست مشتریان…");
  customerList.replaceChildren();
  try {
    const { payload } = await post("/bff/business/customers/list", { businessId: currentBusinessId });
    if (!Array.isArray(payload.customers)) throw new Error("BFF_UNAVAILABLE");
    if (!payload.customers.length) {
      sectionText(customersState, "هنوز مشتری‌ای در این کسب‌وکار ثبت نشده است.");
      return;
    }
    sectionText(customersState, `${payload.customers.length} مشتری از سرویس خوانده شد.`);
    for (const customer of payload.customers) {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = `${customer.displayName ?? "مشتری بدون نام نمایشی"} — ${relationshipLabel(customer.relationshipStatus)} — دسترسی معامله: ${accessLabel(customer.tradeAccess.state)}`;
      button.addEventListener("click", () => openCustomer(customer.personId));
      item.append(button);
      customerList.append(item);
    }
  } catch (error) {
    managementError(error, customersState);
  }
}

function renderHistory(list, entries, render) {
  list.replaceChildren();
  for (const entry of entries) {
    const item = document.createElement("li");
    item.append(render(entry));
    list.append(item);
  }
}

async function openCustomer(personId) {
  if (!managementBusiness(customerDetailState)) return;
  selectedCustomerId = personId;
  customerDetail.hidden = false;
  customerDetailFields.hidden = true;
  tradeAccessForm.hidden = true;
  tradeAccessStatus.hidden = true;
  customerIntroducerHistory.replaceChildren();
  customerAccessHistory.replaceChildren();
  sectionText(customerDetailState, "در حال خواندن جزئیات مشتری…");
  try {
    const { payload } = await post("/bff/business/customers/detail", {
      businessId: currentBusinessId,
      personId,
    });
    const customer = payload.customer;
    if (!customer || typeof customer.personId !== "string") throw new Error("BFF_UNAVAILABLE");
    document.querySelector("#customer-detail-name").textContent = customer.displayName ?? "ثبت نشده";
    document.querySelector("#customer-detail-status").textContent = relationshipLabel(customer.relationshipStatus);
    document.querySelector("#customer-detail-trade-access").textContent =
      `${accessLabel(customer.tradeAccess.state)}${customer.tradeAccess.changedAt
        ? ` — آخرین تغییر: ${formatMoment(customer.tradeAccess.changedAt)}` : ""}`;
    document.querySelector("#customer-detail-introducer").textContent =
      customer.introducer?.displayName ?? (customer.introducerPersonId ? "معرف ثبت‌شده" : "ثبت نشده");
    document.querySelector("#customer-detail-id").textContent = customer.personId;
    renderHistory(customerIntroducerHistory, payload.introducerHistory ?? [], (entry) => {
      const block = document.createElement("div");
      const kind = document.createElement("span");
      kind.className = "history-kind";
      kind.textContent = entry.eventType === "APPROVED" ? "تأیید معرف" : "رد معرف";
      const who = document.createElement("span");
      who.textContent = ` — ${entry.actorDisplayName ?? "تصمیم‌گیرندهٔ ثبت‌شده"}`;
      const when = document.createElement("time");
      when.dateTime = entry.occurredAt;
      when.textContent = ` — ${formatMoment(entry.occurredAt)}`;
      block.append(kind, who, when);
      return block;
    });
    renderHistory(customerAccessHistory, payload.tradeAccessHistory ?? [], (entry) => {
      const block = document.createElement("div");
      const kind = document.createElement("span");
      kind.className = "history-kind";
      kind.textContent = entry.eventType === "SUSPEND" ? "تعلیق دسترسی" : "بازگرداندن دسترسی";
      const reason = document.createElement("span");
      reason.textContent = ` — ${entry.reasonText} (${entry.reasonCode})`;
      const who = document.createElement("span");
      who.textContent = ` — ${entry.actorDisplayName ?? "actor ثبت‌شده"}`;
      const when = document.createElement("time");
      when.dateTime = entry.occurredAt;
      when.textContent = ` — ${formatMoment(entry.occurredAt)}`;
      block.append(kind, reason, who, when);
      return block;
    });
    sectionText(customerDetailState, "");
    customerDetailFields.hidden = false;
    tradeAccessForm.hidden = false;
    pendingTradeAccess = undefined;
  } catch (error) {
    managementError(error, customerDetailState);
  }
}

tradeAccessForm.addEventListener("input", () => {
  pendingTradeAccess = undefined;
});

tradeAccessForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!managementBusiness(tradeAccessStatus) || !selectedCustomerId) return;
  if (!previewCapabilities.businessCustomerAdminEnabled) {
    sectionText(tradeAccessStatus, messageFor("BFF_UNAVAILABLE"), "error");
    return;
  }
  const body = {
    businessId: currentBusinessId,
    personId: selectedCustomerId,
    action: document.querySelector("#trade-access-action").value,
    reasonCode: document.querySelector("#trade-access-reason-code").value,
    reasonText: document.querySelector("#trade-access-reason-text").value.trim(),
  };
  if (body.reasonText.length < 8) {
    sectionText(tradeAccessStatus, "توضیح دلیل باید حداقل ۸ نویسه باشد.", "error");
    return;
  }
  if (!pendingTradeAccess || JSON.stringify(pendingTradeAccess.body) !== JSON.stringify(body)) {
    pendingTradeAccess = { body, requestId: crypto.randomUUID() };
  }
  const button = document.querySelector("#trade-access-submit");
  button.disabled = true;
  sectionText(tradeAccessStatus, "در حال ثبت تصمیم…");
  try {
    const { payload } = await post("/bff/business/customers/trade-access", {
      ...body,
      requestId: pendingTradeAccess.requestId,
    });
    if (!payload.customer || typeof payload.changed !== "boolean" || typeof payload.replayed !== "boolean") {
      throw new Error("BFF_UNAVAILABLE");
    }
    pendingTradeAccess = undefined;
    sectionText(tradeAccessStatus, payload.replayed
      ? "درخواست تکراری بود؛ رخداد تازه‌ای ثبت نشد."
      : payload.changed
        ? `دسترسی معامله اکنون ${accessLabel(payload.customer.tradeAccess.state)} است.`
        : "وضعیت دسترسی معامله تغییری نکرد.", "success");
    await openCustomer(selectedCustomerId);
    await loadCustomers();
  } catch (error) {
    if (error.status && error.status < 500) pendingTradeAccess = undefined;
    managementError(error, tradeAccessStatus);
  } finally {
    button.disabled = false;
  }
});

function purchaseDocumentBody() {
  const referenceType = document.querySelector("#purchase-document-reference-type").value;
  const referenceCode = document.querySelector("#purchase-document-reference-code").value.trim();
  const quantity = document.querySelector("#purchase-document-quantity").value.trim();
  const amount = document.querySelector("#purchase-document-amount").value.trim();
  const documentType = document.querySelector("#purchase-document-type").value;
  const sellerType = document.querySelector("#purchase-document-seller-type").value;
  const sellerId = document.querySelector("#purchase-document-seller-id").value.trim();
  const sellerName = document.querySelector("#purchase-document-seller-name").value.trim();
  const actualWeightInput = document.querySelector("#purchase-document-actual-weight").value.trim();
  if (referenceType && !referenceCode) throw new Error("INVALID_REQUEST");
  if (!/^[0-9]+(\.[0-9]{1,6})?$/.test(quantity)) throw new Error("INVALID_QUANTITY");
  if (!/^[1-9][0-9]{0,17}$/.test(amount)) throw new Error("INVALID_CURRENCY_AMOUNT");
  const hasSeller = sellerId.length > 0 || sellerName.length > 0;
  let seller = null;
  if (documentType === "PURCHASE" && !hasSeller) throw new Error("SELLER_REQUIRED");
  if (hasSeller) {
    if (!/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/.test(sellerId)
      || sellerName.length < 2) throw new Error("SELLER_ID_REQUIRED");
    seller = { type: sellerType, id: sellerId.toLowerCase(), displayName: sellerName };
  }
  let actualWeight = null;
  if (actualWeightInput.length > 0) {
    if (!/^[0-9]+(?:\.[0-9]{1,6})?$/.test(actualWeightInput) || /^0+(?:\.0+)?$/.test(actualWeightInput)) throw new Error("INVALID_QUANTITY");
    actualWeight = actualWeightInput;
  }
  return {
    businessId: currentBusinessId,
    documentType,
    documentReference: document.querySelector("#purchase-document-reference").value.trim(),
    sourceOrigin: document.querySelector("#purchase-document-source").value.trim(),
    purchaseDate: document.querySelector("#purchase-document-date").value,
    itemCode: document.querySelector("#purchase-document-item-code").value.trim(),
    referenceType: referenceType || null,
    referenceCode: referenceType ? referenceCode : null,
    quantity,
    basis: { type: document.querySelector("#purchase-document-basis").value, amount },
    currency: document.querySelector("#purchase-document-currency").value,
    owner: { type: "BUSINESS", id: currentBusinessId },
    seller,
    actualWeight,
  };
}

purchaseDocumentForm.addEventListener("input", () => {
  pendingPurchaseDocument = undefined;
});

purchaseDocumentForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!managementBusiness(purchaseDocumentStatus)) return;
  if (!previewCapabilities.purchaseDocumentsEnabled) {
    sectionText(purchaseDocumentStatus, messageFor("BFF_UNAVAILABLE"), "error");
    return;
  }
  let body;
  try {
    body = purchaseDocumentBody();
  } catch (error) {
    sectionText(purchaseDocumentStatus, messageFor(error.message), "error");
    return;
  }
  if (!pendingPurchaseDocument || JSON.stringify(pendingPurchaseDocument.body) !== JSON.stringify(body)) {
    pendingPurchaseDocument = { body, key: crypto.randomUUID() };
  }
  const button = document.querySelector("#purchase-document-create");
  button.disabled = true;
  sectionText(purchaseDocumentStatus, "در حال ثبت سند خرید…");
  try {
    const { payload } = await post("/bff/business/purchase-documents/create", body, {
      "Idempotency-Key": pendingPurchaseDocument.key,
    });
    if (!payload.document || typeof payload.document.documentId !== "string"
      || typeof payload.replayed !== "boolean") {
      throw new Error("BFF_UNAVAILABLE");
    }
    pendingPurchaseDocument = undefined;
    const documentId = payload.document.documentId;
    financeDocumentId.value = documentId;
    const persisted = await readPurchaseDocument(documentId);
    sectionText(purchaseDocumentStatus, payload.replayed
      ? `درخواست تکراری بود؛ سند ${persisted.documentReference} دوباره ساخته نشد.`
      : `سند ${persisted.documentReference} ثبت و از سرویس خوانده شد؛ پرداخت یا موجودی ایجاد نشد.`, "success");
    purchaseDocumentForm.reset();
    await loadPurchaseDocuments();
  } catch (error) {
    if (error.status && error.status < 500) pendingPurchaseDocument = undefined;
    managementError(error, purchaseDocumentStatus);
  } finally {
    button.disabled = false;
  }
});

async function readPurchaseDocument(documentId) {
  const { payload } = await post("/bff/business/purchase-documents/read", {
    businessId: currentBusinessId,
    documentId,
  });
  if (!payload.document || payload.document.documentId !== documentId) throw new Error("BFF_UNAVAILABLE");
  renderPurchaseDocumentDetail(payload.document);
  return payload.document;
}

function renderPurchaseDocumentDetail(document_) {
  const item = document_.item ?? {};
  const itemCode = item.itemCode ?? item.code ?? "—";
  document.querySelector("#purchase-document-detail-reference").textContent = document_.documentReference;
  document.querySelector("#purchase-document-detail-item").textContent =
    `${itemCode}${item.unit ? ` — واحد ${unitLabel(item.unit)}` : ""}${document_.karatLabel ? ` — عیار ${document_.karatLabel}` : ""}`;
  document.querySelector("#purchase-document-detail-quantity").textContent =
    `${document_.quantity?.value ?? "—"} ${unitLabel(document_.quantity?.unit)}`;
  document.querySelector("#purchase-document-detail-link").textContent = document_.reference
    ? `${document_.reference.referenceType === "LOT" ? "محموله" : "قطعهٔ یکتا"} ${document_.reference.code}`
    : "سند مستقل (بدون اتصال به قطعه یا محموله)";
  const totalAmountIrr = document_.cost?.totalAmountIrr ?? document_.totalAmountIrr;
  const unitPriceNumerator = document_.cost?.unitPrice?.numeratorIrr ?? document_.unitPriceNumeratorIrr;
  const unitPriceDenominator = document_.cost?.unitPrice?.denominatorIrr ?? document_.unitPriceDenominatorIrr;
  document.querySelector("#purchase-document-detail-total").textContent =
    totalAmountIrr == null ? "—"
      : `${formatNumber(totalAmountIrr)} ریال (${formatNumber(BigInt(totalAmountIrr) / 10n)} تومان نمایشی)`;
  document.querySelector("#purchase-document-detail-unit").textContent =
    unitPriceNumerator == null || unitPriceDenominator == null ? "—"
      : `${formatNumber(unitPriceNumerator)} / ${formatNumber(unitPriceDenominator)} ریال به ازای هر ${unitLabel(document_.quantity?.unit)}`;
  document.querySelector("#purchase-document-detail-created").textContent = formatMoment(document_.createdAt);
  document.querySelector("#purchase-document-detail-id").textContent = document_.documentId;
  document.querySelector("#purchase-document-detail-seller").textContent = document_.seller
    ? `${document_.seller.type === "COMPANY" ? "شرکت" : "شخص"} — ${document_.seller.displayName} (${document_.seller.id})`
    : "ندارد";
  document.querySelector("#purchase-document-detail-weight").textContent = document_.actualWeight?.value
    ?? document_.actualWeight ?? "—";
  document.querySelector("#purchase-document-detail-item-id").textContent = item.id ?? item.itemId ?? "—";
  lastPurchaseDocument = document_;
  financeDocumentId.value = document_.documentId;
  sectionText(purchaseReceiptStatus, "");
  purchaseReceiptCreateButton.hidden = !previewCapabilities.purchaseReceiptsEnabled;
  purchaseDocumentDetail.hidden = false;
  purchaseDocumentDetailFields.hidden = false;
}

async function loadPurchaseDocuments() {
  if (!managementBusiness(purchaseDocumentListState)) return;
  sectionText(purchaseDocumentListState, "در حال خواندن اسناد خرید…");
  purchaseDocumentList.replaceChildren();
  try {
    const { payload } = await post("/bff/business/purchase-documents/list", { businessId: currentBusinessId });
    if (!Array.isArray(payload.documents)) throw new Error("BFF_UNAVAILABLE");
    if (!payload.documents.length) {
      sectionText(purchaseDocumentListState, "هنوز سند خریدی در این کسب‌وکار ثبت نشده است.");
      return;
    }
    sectionText(purchaseDocumentListState, `${payload.documents.length} سند خرید از سرویس خوانده شد.`);
    for (const document_ of payload.documents) {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      const listTotalIrr = document_.cost?.totalAmountIrr ?? document_.totalAmountIrr;
      button.textContent = `${document_.documentReference} — ${document_.item?.itemCode ?? document_.item?.code ?? "کالا"} — ${document_.quantity?.value ?? ""} ${unitLabel(document_.quantity?.unit)} — ${listTotalIrr == null ? "—" : `${formatNumber(listTotalIrr)} ریال`}`;
      button.addEventListener("click", async () => {
        try {
          await readPurchaseDocument(document_.documentId);
        } catch (error) {
          managementError(error, purchaseDocumentListState);
        }
      });
      item.append(button);
      purchaseDocumentList.append(item);
    }
  } catch (error) {
    managementError(error, purchaseDocumentListState);
  }
}

function financeParty() {
  const partyType = financePartyType.value;
  const partyId = financePartyId.value.trim();
  const displayName = financePartyName.value.trim();
  if (!/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/.test(partyId))
    throw new Error("INVALID_PARTY_ID");
  if (displayName.length < 1 || displayName.length > 200) throw new Error("INVALID_PARTY");
  return { partyType, partyId: partyId.toLowerCase(), party: { type: partyType, id: partyId.toLowerCase(), displayName } };
}

function financeId(value) {
  const trimmed = value.trim();
  if (!/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/.test(trimmed))
    throw new Error("INVALID_REQUEST");
  return trimmed.toLowerCase();
}

function positiveAmount(value) {
  const trimmed = value.trim();
  if (!/^[1-9][0-9]{0,18}$/.test(trimmed)) throw new Error("INVALID_AMOUNT");
  return trimmed;
}

purchaseReceiptCreateButton.addEventListener("click", async () => {
  if (!managementBusiness(purchaseReceiptStatus)) return;
  const document_ = lastPurchaseDocument;
  const itemId = document_?.item?.id ?? document_?.item?.itemId;
  if (!document_ || !itemId) {
    sectionText(purchaseReceiptStatus, "ابتدا یک سند خرید را از فهرست بخوانید.", "error");
    return;
  }
  const quantity = document_.quantity?.value ?? document_.quantity;
  const actualWeight = document_.actualWeight?.value ?? document_.actualWeight ?? null;
  const body = {
    businessId: currentBusinessId,
    itemId,
    purchaseDocument: {
      documentId: document_.documentId,
      documentType: document_.documentType,
      seller: document_.seller ?? null,
      quantity: String(quantity),
      actualWeight: actualWeight === null ? null : String(actualWeight),
    },
    quantity: String(quantity),
    reason: "دریافت فیزیکی از سند خرید",
  };
  purchaseReceiptCreateButton.disabled = true;
  sectionText(purchaseReceiptStatus, "در حال ثبت دریافت فیزیکی…");
  try {
    const { payload } = await post("/bff/inventory/purchase-receipts/create", body, {
      "Idempotency-Key": crypto.randomUUID(),
    });
    const receipt = payload.result?.receipt;
    sectionText(purchaseReceiptStatus, receipt
      ? `دریافت فیزیکی برای سند ${document_.documentReference} ثبت شد؛ موجودی به‌روزرسانی شد و پرداخت یا تعهد مالی ایجاد نشد.`
      : "دریافت فیزیکی ثبت شد.", "success");
  } catch (error) {
    managementError(error, purchaseReceiptStatus);
  } finally {
    purchaseReceiptCreateButton.disabled = false;
  }
});

document.querySelector("#finance-balance-button").addEventListener("click", async () => {
  if (!managementBusiness(financeBalanceStatus)) return;
  try {
    const { partyType, partyId } = financeParty();
    const { payload } = await post("/bff/finance/balances/read", {
      businessId: currentBusinessId, partyType, partyId, currency: financeCurrency.value,
    });
    const result = payload.result;
    financeBalanceValue.textContent = `مانده (${result.currency}): ${result.balance} — ریال دقیق: ${result.balanceIrr}`;
    sectionText(financeBalanceStatus, result.settled ? "مانده تسویه شده است." : result.payable
      ? "کسب‌وکار به این طرف‌حساب بدهکار است." : "این طرف‌حساب به کسب‌وکار بدهکار است.", "success");
  } catch (error) {
    financeBalanceValue.textContent = "";
    managementError(error, financeBalanceStatus);
  }
});

document.querySelector("#finance-ledger-button").addEventListener("click", async () => {
  if (!managementBusiness(financeBalanceStatus)) return;
  financeLedger.replaceChildren();
  try {
    const { partyType, partyId } = financeParty();
    const { payload } = await post("/bff/finance/ledger/list", {
      businessId: currentBusinessId, partyType, partyId, limit: 100,
    });
    const entries = Array.isArray(payload.result) ? payload.result : [];
    sectionText(financeBalanceStatus, entries.length ? `${entries.length} سطر گردش خوانده شد.` : "گردشی برای این طرف‌حساب نیست.");
    for (const entry of entries) {
      const item = document.createElement("li");
      item.textContent = `${entry.entryKind ?? ""} — ${formatNumber(entry.deltaIrr)} ریال — ${formatMoment(entry.recordedAt ?? entry.createdAt)}`;
      financeLedger.append(item);
    }
  } catch (error) {
    managementError(error, financeBalanceStatus);
  }
});

document.querySelector("#finance-obligation-create-button").addEventListener("click", async () => {
  if (!managementBusiness(financeObligationStatus)) return;
  try {
    const { party } = financeParty();
    const documentId = financeId(financeDocumentId.value);
    const amount = positiveAmount(financeObligationAmount.value);
    const reason = financeObligationReason.value.trim();
    const { payload } = await post("/bff/finance/obligations/create", {
      businessId: currentBusinessId,
      source: { type: "PURCHASE_DOCUMENT", id: documentId },
      obligationKind: "PURCHASE",
      party,
      currency: financeCurrency.value,
      amount,
      reason,
    }, { "Idempotency-Key": crypto.randomUUID() });
    const obligationId = payload.result?.obligation?.obligationId;
    if (typeof obligationId === "string") {
      financeObligationId.value = obligationId;
      financeAllocationAmount.value = amount;
    }
    sectionText(financeObligationStatus, payload.result?.replayed
      ? "این تعهد قبلاً ثبت شده بود؛ همان تعهد بازیابی شد."
      : "تعهد خرید ثبت شد؛ اکنون می‌توانید پرداخت را به آن تخصیص دهید.", "success");
  } catch (error) {
    managementError(error, financeObligationStatus);
  }
});

document.querySelector("#finance-obligations-list-button").addEventListener("click", async () => {
  if (!managementBusiness(financeObligationStatus)) return;
  financeObligations.replaceChildren();
  try {
    const { partyType, partyId } = financeParty();
    const { payload } = await post("/bff/finance/obligations/list", {
      businessId: currentBusinessId, partyType, partyId,
    });
    const obligations = Array.isArray(payload.result) ? payload.result : [];
    sectionText(financeObligationStatus, obligations.length ? `${obligations.length} تعهد خوانده شد.` : "تعهدی برای این طرف‌حساب نیست.");
    for (const obligation of obligations) {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = `${obligation.obligationKind} — ${obligation.direction} — مانده ${formatNumber(obligation.remainingIrr ?? obligation.amountIrr)} ریال — ${obligation.obligationId}`;
      button.addEventListener("click", () => {
        financeObligationId.value = obligation.obligationId;
        if (obligation.remainingIrr) {
          const remaining = String(obligation.remainingIrr);
          financeAllocationAmount.value = financeCurrency.value === "TOMAN" && remaining.endsWith("0")
            ? remaining.slice(0, -1) : remaining;
        }
      });
      item.append(button);
      financeObligations.append(item);
    }
  } catch (error) {
    managementError(error, financeObligationStatus);
  }
});

document.querySelector("#finance-payment-create-button").addEventListener("click", async () => {
  if (!managementBusiness(financePaymentStatus)) return;
  try {
    const { party } = financeParty();
    const direction = financePaymentDirection.value;
    const amount = positiveAmount(financePaymentAmount.value);
    const obligationId = financeObligationId.value.trim();
    const allocations = obligationId
      ? [{ obligationId: financeId(obligationId), amount: positiveAmount(financeAllocationAmount.value || financePaymentAmount.value) }]
      : [];
    const body = {
      businessId: currentBusinessId,
      source: { type: direction === "OUTGOING" ? "PURCHASE_PAYMENT" : "SALE_RECEIPT", id: crypto.randomUUID() },
      direction,
      purchaseDocumentId: direction === "OUTGOING" ? financeId(financeDocumentId.value) : null,
      party,
      currency: financeCurrency.value,
      amount,
      allocations,
      receiptReference: financeReceiptReference.value.trim() || null,
      reason: financePaymentReason.value.trim(),
    };
    const { payload } = await post("/bff/finance/payments/create", body, { "Idempotency-Key": crypto.randomUUID() });
    const payment = payload.result?.payment;
    if (payment?.paymentId) financePaymentId.value = payment.paymentId;
    sectionText(financePaymentStatus, payment
      ? `پرداخت ${payment.paymentId} با وضعیت ${payment.status} ثبت شد؛ پیش از تأیید مدیر در دفتر اثر ندارد.`
      : "پرداخت ثبت شد.", "success");
  } catch (error) {
    managementError(error, financePaymentStatus);
  }
});

document.querySelector("#finance-payments-list-button").addEventListener("click", async () => {
  if (!managementBusiness(financePaymentStatus)) return;
  financePayments.replaceChildren();
  try {
    const { partyType, partyId } = financeParty();
    const { payload } = await post("/bff/finance/payments/list", {
      businessId: currentBusinessId, partyType, partyId,
    });
    const payments = Array.isArray(payload.result) ? payload.result : [];
    sectionText(financePaymentStatus, payments.length ? `${payments.length} پرداخت خوانده شد.` : "پرداختی برای این طرف‌حساب نیست.");
    for (const payment of payments) {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = `${payment.direction} — ${payment.status} — ${formatNumber(payment.amountIrr)} ریال — تخصیص‌شده ${formatNumber(payment.allocatedIrr)} — ${payment.paymentId}`;
      button.addEventListener("click", () => {
        financePaymentId.value = payment.paymentId;
      });
      item.append(button);
      financePayments.append(item);
    }
  } catch (error) {
    managementError(error, financePaymentStatus);
  }
});

document.querySelector("#finance-payment-confirm-button").addEventListener("click", async () => {
  if (!managementBusiness(financeDecisionStatus)) return;
  try {
    const paymentId = financeId(financePaymentId.value);
    const reason = financeDecisionReason.value.trim();
    const body = { businessId: currentBusinessId, paymentId };
    if (reason) body.reason = reason;
    const { payload } = await post("/bff/finance/payments/confirm", body, { "Idempotency-Key": crypto.randomUUID() });
    const payment = payload.result?.payment;
    sectionText(financeDecisionStatus, payment
      ? `پرداخت ${payment.paymentId} با وضعیت ${payment.status} تأیید شد و دفتر به‌روزرسانی شد.`
      : "پرداخت تأیید شد.", "success");
  } catch (error) {
    managementError(error, financeDecisionStatus);
  }
});

document.querySelector("#finance-payment-reject-button").addEventListener("click", async () => {
  if (!managementBusiness(financeDecisionStatus)) return;
  try {
    const paymentId = financeId(financePaymentId.value);
    const reason = financeDecisionReason.value.trim();
    if (reason.length < 1) throw new Error("INVALID_REASON");
    const { payload } = await post("/bff/finance/payments/reject", {
      businessId: currentBusinessId, paymentId, reason,
    }, { "Idempotency-Key": crypto.randomUUID() });
    const payment = payload.result?.payment;
    sectionText(financeDecisionStatus, payment
      ? `پرداخت ${payment.paymentId} با وضعیت ${payment.status} رد شد و هیچ اثر دفتری ثبت نشد.`
      : "پرداخت رد شد.", "success");
  } catch (error) {
    managementError(error, financeDecisionStatus);
  }
});

document.querySelector("#load-customers-button").addEventListener("click", () => {
  loadCustomers();
});
document.querySelector("#load-purchase-documents-button").addEventListener("click", () => {
  loadPurchaseDocuments();
});

function applyRoute() {
  const route = (location.hash || "#/").replace(/^#\/?/, "");
  const active = route === "customer" ? "customer" : route === "admin" ? "admin" : "public";
  document.body.dataset.view = active;
  for (const link of document.querySelectorAll("[data-nav]")) {
    if (link.dataset.nav === active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  const target = active === "customer"
    ? (!relationshipStatusPanel.hidden ? relationshipStatusPanel : dashboard)
    : active === "admin" ? dashboard : document.querySelector(".intro");
  if (target && !target.hidden) target.scrollIntoView({ behavior: "smooth", block: "start" });
}

window.addEventListener("hashchange", applyRoute);
applyRoute();

async function initialize() {
  captureInvitation();
  try {
    await loadPreviewCapabilities();
    renderRegistration();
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
