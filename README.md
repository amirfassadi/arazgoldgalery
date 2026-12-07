# Araz frontend

This repository contains only the Araz-branded web experience. Identity,
Business authorization, invitations and domain rules remain in their owning
services. The browser uses the same-origin BFF; it does not store bearer tokens
or grant authority based on a URL or client-selected role.

## Local Development

Requirements and the isolated PostgreSQL, Identity, Business and BFF setup are
owned by the shared P01 runner. Copy its non-secret example configuration and
set the local PostgreSQL 18 binary path when it cannot be discovered:

```powershell
Copy-Item ..\SmartCorePlatform\tools\p01\.env.example ..\SmartCorePlatform\tools\p01\.env.local
notepad ..\SmartCorePlatform\tools\p01\.env.local
npm ci
npm run doctor
npm run dev
npm run status
```

Open `https://localhost:7443/`. P01 generates local credentials outside this
repository and keeps Development and test databases separate. Do not copy
secrets into this repository or use a real account for acceptance.

The browser E2E origin and optional local browser executable may be copied from
`.env.example` to `.env.local`; neither setting contains authentication data.
The E2E fixture accepts account data through the P01 test harness only.

## Repeatable integration acceptance

From this repository, run:

```powershell
npm run test:integration
```

This delegates to the existing shared P01 `test-bff` runner. It uses isolated
test databases, the existing Identity and Business migrations, local BFF
hosts, HTTPS loopback and real Chromium. It exercises Araz login, server-side
Business authorization, secure session cookies and logout, as well as the
Identity login and registration flows. It does not send real SMS, change
Development data, or satisfy Identity's private-host/public-release gates.
The separate Identity B3 recovery acceptance is Linux-only because of its
private operator socket; run the shared `test-bff-recovery` command only in
that supported test environment.

The shared design snapshot is generated from
`SmartCorePlatform/packages/design/smartcore.css`:

```powershell
Set-Location ..\SmartCorePlatform
node .\tools\sync-design.mjs --araz ..\arazgoldgalery
node .\tools\sync-design.mjs --araz ..\arazgoldgalery --check
```

Do not hand-edit `public/smartcore.css`, its font files, or
`public/design-manifest.json`; brand styling belongs in `public/styles.css`.
