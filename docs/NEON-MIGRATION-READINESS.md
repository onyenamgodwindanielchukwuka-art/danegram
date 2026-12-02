# DANEGRAM Neon Migration Readiness

## Status

- Work branch: `migration/neon-backend-staging`
- Production branch: `main` (must remain unchanged until an explicitly approved cutover)
- Neon project: `shy-haze-06115264`
- Neon production branch: `br-falling-dew-be8uhqz7`
- Neon production database: `neondb`
- Last inspection: 2026-12-02
- Neon production currently has zero application tables.
- No database import, application cutover, or production deployment has been performed.

## Current application coupling

The current root `index.html` on the migration branch is a 585 KB single-page application. It initializes Supabase JS v2 in the browser and directly depends on Supabase services.

Observed dependencies include:

- Supabase Auth session and access-token behavior (the Supabase client is initialized with the project URL and publishable key).
- Direct PostgREST table access, including profiles, follows, follow_requests, conversation_members, danegram_calls, and danegram_call_signals.
- Supabase Storage upload and signed-URL operations for `danegram-media`.
- Supabase Edge Function invocation, including `danegram-turn-credentials`.
- Supabase Realtime channels and Postgres change subscriptions for call state and signaling.
- Supabase RPC calls, including call status and expiry operations.
- Additional table, RPC, storage, and function usage elsewhere in the file must be inventoried before implementation.

A database connection-string replacement alone is not a viable migration. These browser APIs and service contracts need compatible replacements or an explicitly chosen compatible service layer.

## Migration guardrails

1. Preserve the existing DANEGRAM interface and current production behavior while migration work is staged.
2. Do not edit or deploy `main` during preparation.
3. Do not import application data into the Neon production branch during initial testing.
4. Use an isolated Neon test branch for schema and data rehearsal.
5. Never commit database dumps, credentials, access tokens, private OAuth data, or vault secrets to Git.
6. Keep authentication and authorization server-validated. Never trust a client-supplied user ID as identity.
7. Preserve row-level access controls, private integration data, financial audit trails, immutable wallet records, and idempotent payment processing.
8. Do not remove Supabase functions, triggers, policies, or services until their replacement has been tested.
9. Storage object bytes require a separate transfer plan; PostgreSQL storage metadata alone is not the media.
10. Production cutover requires a tested rollback plan and explicit owner approval.

## Required work before cutover

### 1. Complete dependency inventory
- Search all frontend and server files for Supabase Auth, PostgREST, RPC, Storage, Realtime, Edge Functions, and environment-variable dependencies.
- Inventory every deployed Edge Function and its secrets/integrations.
- Map each database function, trigger, RLS policy, and extension to its replacement or compatibility strategy.

### 2. Decide the replacement service architecture
- Select and test the authentication provider and account/session migration strategy.
- Define a server-side API layer (for example, Cloudflare Worker) between clients and Neon.
- Define validated identity propagation and database authorization context.
- Choose a compatible realtime transport and media storage/signing service.
- Keep payment and payout operations server-side and auditable.

### 3. Rehearse database migration
- Obtain the actual custom-format PostgreSQL dump through a secure transfer method.
- Exclude or separately handle Supabase-managed schemas and secrets.
- Restore application schemas/data to an isolated Neon branch.
- Resolve PostgreSQL/Supabase-specific dependencies deliberately.
- Compare row counts, constraints, indexes, functions, triggers, policies, and financial balances against the source.
- Test authentication mapping and representative application flows.

### 4. Rehearse application migration
- Implement replacement APIs behind a staging configuration.
- Preserve existing UI markup, styles, navigation, and approved interaction patterns.
- Test registration, login, feed, profiles, follows, posts, media, messaging, realtime, calls, notifications, wallet, payments, creator earnings, and moderation.
- Run security and authorization tests, including cross-user access attempts.

### 5. Cutover
- Only after successful rehearsal: schedule a data freeze/final sync, verify parity, switch production secrets/configuration, smoke-test, and retain rollback capability.
- Obtain explicit approval before changing production routing or deploying a cutover.

## Current blocker

The file previously supplied as `danegram-backup-list.txt` is a PostgreSQL archive TOC listing, not the actual `.dump` archive. It is useful for inventory but cannot restore the database. The actual dump must be transferred securely before a restore rehearsal can happen.

## Scope of this commit

This document records readiness findings and guardrails only. It does not change application code, database contents, production settings, or deployment configuration.
