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


## Frontend dependency inventory (root index.html)

Inventory source: `index.html` on `migration/neon-backend-staging`, inspected 2026-12-02. Counts below are direct textual call-site counts in that file, not unique backend endpoints or total production usage.

### Browser Supabase client
- Supabase JS v2 is loaded from jsDelivr with an unpkg fallback.
- The browser creates a Supabase client using the project URL and a publishable key.
- The application exposes the client through an internal window getter for other modules.

### Direct PostgREST tables/views
The following names were found in `supabaseClient.from(...)` calls:

| Table or view | Call sites |
|---|---:|
| profiles | 23 |
| conversation_members | 11 |
| posts | 10 |
| follow_requests | 7 |
| danegram_calls | 7 |
| messages | 8 |
| follows | 5 |
| notifications | 5 |
| post_reactions | 5 |
| comments | 6 |
| comment_reactions | 5 |
| conversations | 5 |
| story_reactions | 5 |
| dg_marketplace_listings | 3 |
| dg_bookings | 3 |
| social_group_members | 3 |
| danegram_call_signals | 3 |
| stories | 3 |
| dg_booking_services | 2 |
| social_groups | 2 |
| danegram_voicemails | 2 |
| wallet_balance_summary | 1 |
| wallet_transactions | 1 |
| payment_methods | 1 |
| withdrawal_requests | 1 |
| creator_earnings | 1 |
| dg_marketplace_orders | 1 |
| social_groups_with_counts | 1 |
| social_group_join_requests | 1 |
| content_reports | 1 |
| story_views | 2 |
| danegram_push_subscriptions | 1 |
| danegram_verification_applications | 1 |
| user_subscriptions | 1 |

### RPC functions
Direct `supabaseClient.rpc(...)` call sites:

- `danegram_update_call_status` (7)
- `danegram_mark_conversation_delivered` (2)
- `danegram_mark_conversation_read` (2)
- `danegram_expire_unanswered_call`
- `danegram_hide_message_for_self`
- `danegram_delete_voicemail_for_self`
- `danegram_mark_voicemail_listened`
- `danegram_get_company_treasury`
- `danegram_request_company_withdrawal`
- `danegram_get_follow_summary`
- `danegram_create_direct_conversation`
- `danegram_get_follow_members`
- `danegram_marketplace_create_order`
- `danegram_marketplace_transition_order`
- `danegram_request_group_membership`

### Edge Function invocations
Direct `supabaseClient.functions.invoke(...)` call sites:

- `danegram-payout-admin-v2` (6)
- `danegram-marketplace-seller-onboard` (3)
- `danegram-payout-admin` (2)
- `danegram-delete-chat-media` (2)
- `danegram-turn-credentials`
- `danegram-send-push`
- `danegram-payment-init`
- `danegram-member-withdrawal`
- `danegram-marketplace-payment-init`
- `danegram-booking-payment-init`
- `danegram-story-media-access`

These function names are a frontend inventory only. The repository currently contains one checked-in function directory, `supabase/functions/danegram-delete-chat-media/index.ts`; the other invoked functions may be deployed remotely and must be exported/reviewed separately before migration.

### Storage
- Buckets referenced directly in the frontend: `danegram-media`, `danegram-marketplace`.
- Operations include uploads and signed URL creation; a separate storage access function is also invoked.
- Existing Supabase bucket metadata is not a substitute for transferring the actual media objects.

### Realtime channels
Channel-name prefixes found in the frontend:
- `danegram-call-state-`
- `danegram-call-signals-`
- `danegram-incoming-calls-`
- `danegram-inbox-`
- `danegram-chat-`
- `danegram-notifications-`
- `danegram-commerce-community-`
- `danegram-feed-`

These must be mapped to replacement event topics and authorization rules. Realtime publication/table subscriptions also need to be inventoried from the source database configuration.

## Repository migration assets observed

- `supabase/migrations/202611260001_message_deletion.sql`
- `supabase/migrations/202611260002_chat_deletion_fk_indexes.sql`
- `supabase/migrations/202611270001_message_replies.sql`
- `supabase/functions/danegram-delete-chat-media/index.ts`

Only three SQL migration files are present in the repository directory inspected. They are not a complete replacement for the full production schema archive. Review and port these migrations deliberately after the base schema is restored in an isolated test branch.

## Updated implementation priority

1. Export the full production schema and data securely; do not rely on the three repository migrations as a full schema.
2. Obtain a complete inventory of remotely deployed Supabase Edge Functions, secrets, Auth settings, Realtime publications, Storage policies and bucket objects.
3. Design the replacement auth/API contract before changing frontend calls.
4. Implement a compatibility API surface for table queries, RPC operations, media, and events, then migrate feature groups incrementally.
5. Keep financial RPCs and payout functions isolated for separate review and end-to-end verification.
