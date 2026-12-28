const statusElement = document.querySelector("#status");
const loginPanel = document.querySelector("#login-panel");
const dashboard = document.querySelector("#dashboard");
const loginForm = document.querySelector("#login-form");
const registrationPanel = document.querySelector("#registration-panel");
const registrationForm = document.querySelector("#registration-form");
const registrationVerificationForm = document.querySelector("#registration-verification-form");
const registrationStatus = document.querySelector("#registration-status");
const invitationDisclosureConsent = document.querySelector("#invitation-disclosure-consent");
const businessList = document.querySelector("#business-list");
const emptyBusinesses = document.querySelector("#empty-businesses");
const detailFields = document.querySelector("#detail-fields");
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
let currentBusinessId;
let invitationToken;
let acceptedBusinessId;
let issuedInvitationId;
let issuedInvitationBusinessId;
let registrationFlowId;
let authenticated = false;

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
  if (code === "INVALID_INVITATION") return "دعوت معتبر نیست، منقضی شده یا پیش‌تر استفاده شده است.";
  return "درخواست انجام نشد؛ دوباره تلاش کنید.";
}

async function csrf() {
  const response = await fetch("/bff/csrf", { credentials: "same-origin", cache: "no-store" });
  if (!response.ok) throw new Error("BFF_UNAVAILABLE");
  const result = await response.json();
  if (typeof result.requestToken !== "string" || result.requestToken.length < 32) {
    throw new Error("BFF_UNAVAILABLE");
  }
  requestToken = result.requestToken;
}

async function post(path, body) {
  if (!requestToken) await csrf();
  const response = await fetch(path, {
    method: "POST",
    credentials: "same-origin",
    cache: "no-store",
    headers: { "Content-Type": "application/json", "X-CSRF-Token": requestToken },
    body: JSON.stringify(body),
  });
  if (response.status === 204) return { response, payload: null };
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(payload.code || "BFF_UNAVAILABLE"), { status: response.status });
  return { response, payload };
}

function showLogin(text) {
  authenticated = false;
  updateInvitationAcceptanceAvailability();
  relationshipStatusPanel.hidden = true;
  invitationManagementPanel.hidden = true;
  acceptedBusinessId = undefined;
  issuedInvitationId = undefined;
  issuedInvitationBusinessId = undefined;
  issuedInvitation.hidden = true;
  invitationLink.value = "";
  loginPanel.hidden = false;
  dashboard.hidden = true;
  currentBusinessId = undefined;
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
  document.querySelector("#dashboard-title").textContent = person.displayName;
}

function updateInvitationAcceptanceAvailability() {
  acceptInvitationButton.disabled = !authenticated || !invitationToken
    || !invitationDisclosureConsent.checked;
}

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
  registrationPanel.hidden = false;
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
    if (issuedInvitationBusinessId && issuedInvitationBusinessId !== business.id) {
      issuedInvitationId = undefined;
      issuedInvitationBusinessId = undefined;
      issuedInvitation.hidden = true;
      invitationLink.value = "";
    }
    currentBusinessId = business.id;
    document.querySelector("#detail-name").textContent = business.displayName;
    document.querySelector("#detail-status").textContent = business.status === "Active" ? "فعال" : business.status;
    document.querySelector("#detail-locale").textContent = business.defaultLocale;
    document.querySelector("#detail-id").textContent = business.id;
    document.querySelector("#detail-placeholder").hidden = true;
    detailFields.hidden = false;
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
    detailFields.hidden = true;
    document.querySelector("#detail-placeholder").hidden = false;
  }
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = document.querySelector("#login-button");
  button.disabled = true;
  try {
    const mobile = document.querySelector("#mobile").value.trim();
    const password = document.querySelector("#password").value;
    const { payload } = await post("/bff/login", { mobile, password });
    requestToken = undefined;
    await csrf();
    showDashboard(payload.person);
    await loadBusinesses();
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
    await csrf();
    const { payload } = await post("/bff/me", {});
    showDashboard(payload.person);
    await loadBusinesses();
  } catch (error) {
    requestToken = undefined;
    if (error.status === 401) showLogin(messageFor("REAUTHENTICATION_REQUIRED"));
    else showLogin(messageFor(error.message));
  }
}

void initialize();
