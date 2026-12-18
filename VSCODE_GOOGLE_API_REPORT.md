# ARAZ04-VSCODE-GOOGLE-API-08 report

## Delivered

- Replaced the prior generic public-piece presentation with an adapted Google `ProductDetailView`-style detail layout in [app/components/GooglePublicPieceDetail.tsx](app/components/GooglePublicPieceDetail.tsx).
- Reused the Google source `TopBar` adaptation already present in [app/components/GoogleTopBar.tsx](app/components/GoogleTopBar.tsx), plus adapted Google `ProductDetailView`, `RateStatusBanner`, and `ProductImage` structure/design. The source mock calculator and browser `Date.now`/prototype TTL are not reused.
- The canonical route [app/pieces/[businessId]/[code]/page.tsx](app/pieces/[businessId]/[code]/page.tsx) loads the fixture route and renders server DTO fields. It has loading, error/unavailable, and loaded states.
- Public fetch [app/lib/publicPrice.ts](app/lib/publicPrice.ts) uses same-origin `/bff/...`, an 8-second abort bound, cancellation guards, and runtime validation for fields rendered.
- [next.config.ts](next.config.ts) contains a fixed same-origin `/bff/public/pieces/:businessId/:code` rewrite to server-only `ARAZ_BFF_ORIGIN`; no production host or secret is committed. [.env.example](.env.example) documents the variable.
- Google source assets are under [public/google-assets](public/google-assets). The necklace photograph is presentation art, not live inventory or catalog evidence.

## Source-component mapping

- `ProductDetailView.tsx` -> adapted server-data detail layout and purchase/price module.
- `RateStatusBanner.tsx` -> adapted VALID/unavailable status banner.
- `ProductImage.tsx` -> presentation photograph/fallback concept; Next route currently uses a fixed public asset with honest mock-art labeling.
- `TopBar.tsx` -> existing GoogleTopBar adaptation; current primary/management labels are explicitly demo/sample.
- `StorefrontView.tsx` -> navigation continues to the existing `/preview` route; no invented live catalog/list endpoint.

## API/mock boundary

- Live read: `/bff/public/pieces/{businessId}/{code}` through the Next same-origin rewrite.
- Server-owned: status, exact amount, currency/unit, `updatedAt`, `validUntil`.
- Browser: no prototype price calculation, decimal calculator, browser Date.now TTL, or fallback mock/zero price.
- The Google photograph and `/preview` are presentation/demo surfaces, not live inventory.

## Validation

- `npm run typecheck`: PASS.
- `npm run build`: PASS (`next build --webpack`); `/pieces/[businessId]/[code]` is dynamic.
- `git diff --check`: PASS.

## Runtime coordination needed

Runtime services are owned by Freebuff; VS Code did not start or mutate services/DB. Freebuff should launch a separate integrated Next origin, not 5180 (which preserves the original Vite mock preview), and provide the BFF origin:

```powershell
$env:ARAZ_BFF_ORIGIN='http://<bff-host>:<bff-port>'
npm run dev -- --hostname 127.0.0.1 --port <separate-next-port>
```

For the fixture route:

`http://127.0.0.1:<separate-next-port>/pieces/4b10b45f-34d8-42be-8fbb-c7d7858472ac/GOLD-001`

Browser PASS can only be claimed after Freebuff provides the integrated origin and captures same-origin `/bff/public/pieces/...` evidence. The original source preview remains unchanged at `http://127.0.0.1:5180/`.

## Branch/status

- Branch/worktree: `feat/araz-04-google-ui-integration`.
- Existing dirty `next-env.d.ts` was preserved and will not be staged or modified for this integration.
- Commit/push proceeds on the same branch only; no merge, deploy, force-push, or unrelated branch edit.
