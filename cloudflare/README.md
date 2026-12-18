# DANEGRAM Cloudflare foundation

This folder is the isolated Cloudflare backend foundation for DANEGRAM. It is deliberately separate from the current Pages production deployment.

## Current state

- Worker name: `danegram-api-staging`
- Runtime: Cloudflare Workers (TypeScript)
- Database: Cloudflare D1 (staging database to be provisioned)
- Migration: `worker/migrations/0001_foundation.sql`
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
3. Create an isolated D1 database named `danegram-staging` in the correct Cloudflare account.
4. Replace the placeholder `database_id` in `worker/wrangler.jsonc` with that staging database UUID.
5. From `worker/`, run `npm run d1:local` to apply the migration to local D1.
6. Run `npm run dev`; test `GET /health`.

Remote migration and Worker deployment are intentionally not run automatically. They require a staging resource and a reviewed configuration.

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
