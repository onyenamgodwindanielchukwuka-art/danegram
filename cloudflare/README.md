# DANEGRAM Cloudflare foundation

This folder is the isolated Cloudflare backend foundation for DANEGRAM. It is deliberately separate from the current Pages production deployment.

## Current state

- Worker name: `danegram-api-staging`
- Runtime: Cloudflare Workers (TypeScript)
- Database: Cloudflare D1 `danegram-staging` (isolated; created 2026-12-18)
- Applied schema: `0001_foundation.sql` and `0002_payment_intents.sql`
- Verified tables: users, profiles, sessions, email challenges, posts, media, follows, blocks, reports, audit log, wallet accounts/ledger, payment intents
- Health endpoint: `GET /health`
- No production domain, Pages project, existing D1 database, or live app is modified by these files.

## Architecture direction

- **Workers**: authenticated API boundary; clients never query D1 directly.
- **D1**: relational application data and durable ledgers.
- **R2**: private media objects; serve through authorized Worker URLs or short-lived signed access.
- **Durable Objects**: chat/presence coordination and WebSocket sessions when the messaging stage is implemented.
- **KV**: cache and short-lived non-authoritative data only.
- **Turnstile**: bot/risk friction at signup and sensitive public endpoints.
- **Expo**: native Android/iOS client, sharing the same API contract.

Do not treat KV as a database or wallet ledger. Do not expose D1 bindings or R2 credentials to browsers.

## Local setup

1. Install Node.js 22 or newer.
2. From this directory run `npm install`.
3. The isolated D1 database `danegram-staging` has already been created. Its UUID is configured in `worker/wrangler.jsonc`.
4. From `worker/`, run `npm run d1:local` to apply the migrations to local D1.
5. Run `npm install`, then `npm run check` and `npm run dev`; test `GET /health`.

The initial schema has been applied to the isolated staging D1 database and its table list verified. Worker deployment and remote routing are intentionally not enabled yet; the API still needs automated tests, a reviewed auth design and an isolated Worker deployment.

## Security and rollout rules

- Production `main` and `https://danegram.pages.dev` remain untouched.
- Never commit secrets, passwords, OTPs, private keys, payment keys, or database exports.
- Authentication must be verified server-side. A client-supplied user ID is never identity.
- Email verification requires a real outbound email provider; no OTP is sent by this foundation yet.
- Phone/SMS verification requires a provider and is not assumed to be free.
- Payment/payout endpoints remain disabled until provider webhooks, idempotency, ledger reconciliation, and authorization are implemented and tested.
- The wallet ledger is append-only; corrections are represented by reversal entries.
- Existing Supabase schema, functions, data, media and financial history must be exported and reconciled before any cutover.

## Feature sequence

1. Foundation, staging D1 and security tests.
2. Identity/profile/follow/feed APIs.
3. Posts, comments, stories and media upload.
4. Messaging, delivery/read state, replies and deletion.
5. Calls, notifications and native Expo integrations.
6. Communities, creator tools, marketplace, booking and wallet.
7. Full reconciliation, security testing and explicit production cutover approval.
