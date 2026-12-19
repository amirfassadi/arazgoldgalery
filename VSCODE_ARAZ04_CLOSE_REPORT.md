# ARAZ04 Close Report

## Implemented

- `/owner` registers a customer-published `UNIQUE_PIECE` purchase reference through `POST /bff/business/purchase-references/create`.
- The purchase-reference request uses the exact BrowserGuard create shape and an `Idempotency-Key`.
- The catalog item is checked before piece registration and created only when the catalog read reports it is missing.
- SELL preview, publish, and current requests use `itemCode` and keep both `Idempotency-Key` and `X-CSRF-Token`.
- Piece success output is limited to the server response and `/pieces/{businessId}/{pieceCode}`.
- No backend changes were made.

## Validation

- `npm run typecheck`: passed.
- `npm run build`: passed.

## Runtime status

Runtime/auth/session execution remains blocked by Freebuff-owned Identity, Business, and HTTPS prerequisites. No runtime session was fabricated or bypassed.
