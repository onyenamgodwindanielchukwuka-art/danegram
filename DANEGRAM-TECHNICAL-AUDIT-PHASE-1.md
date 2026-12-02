# DANEGRAM Technical Audit — Phase 1

Audit date: 2026-12-02
Audit branch: audit/free-infrastructure-plan
Production baseline: main @ deaf1611c55205227e7aac6557c8fef39babd30e

## Scope and safety

Read-only inspection of the production HTML, repository tree, Supabase project metadata, public table inventory, migrations, Edge Functions, and Supabase advisor findings. No production source, schema, data, payment records, secrets, or storage objects were modified.

## Confirmed application baseline

- Repository: onyenamgodwindanielchukwuka-art/danegram
- Default branch: main
- Production source entry: index.html (about 586 KB; about 5,651 lines)
- UI inventory in index.html: approximately 301 button elements, 12 forms, 37 inline onclick attributes, 3 script tags and 36 style blocks.
- The page directly initializes Supabase project ref sleyfngpotttsfzwlikq.
- The page references storage buckets danegram-media and danegram-marketplace.
- The page invokes these Edge Functions: danegram-turn-credentials, danegram-send-push, danegram-delete-chat-media, danegram-payout-admin-v2, danegram-payment-init, danegram-member-withdrawal, danegram-marketplace-payment-init, danegram-marketplace-seller-onboard, danegram-booking-payment-init, danegram-story-media-access, danegram-payout-admin.
- The repository is a static HTML/PWA-oriented application with numerous historical HTML backups at its root, plus Supabase migrations and a small number of function source folders. It does not currently present as a conventional package.json-based React/Vite application.

## Supabase project identity and plan

- Correct production project ref: sleyfngpotttsfzwlikq (DANEGRAM, eu-west-1).
- Project status reported by Supabase management API: ACTIVE_HEALTHY.
- Organization plan reported by management API: Free.
- Do not confuse this project with other project refs previously mentioned in conversation.
- The user's earlier screenshot showed a cached egress quota restriction. The management API status alone does not disprove that service-level restriction. No evidence from the queried edge logs identified quota events in the sampled query.

## Database inventory

The public schema contains the main platform domains: profiles, posts, comments, post_reactions, follows, conversations, conversation_members, messages, notifications, follow_requests, stories, story_views, blocks/reports, wallets, wallet_transactions, creator_earnings, monetization_accounts, payment_methods, withdrawal_requests, payout_records, referral_rewards, platform_revenue, supported_currencies, currency_exchange_rates, payment_orders, payment_events, pricing products/prices, subscriptions, social groups, verification applications, private details, languages, country/state/city data, company wallets/transactions/withdrawals, calls/signals/voicemails, marketplace listings/orders/payments, booking services/bookings, push subscriptions, hidden-message/call records and wallet transfers.

RLS was enabled on all public tables returned by the table inventory call.

Notable table row counts at audit time:
- cities: 235,753
- iso_cities_import: 237,176
- states_provinces: 5,004
- iso_subdivisions_import: 5,046
- messages: 107
- notifications: 167
- danegram_calls: 95
- danegram_call_signals: 836
- payment_orders: 20
- profiles: 9
- posts: 16

Approximate largest table sizes from PostgreSQL total relation size:
- cities: 47 MB
- iso_cities_import: 21 MB
- danegram_call_signals: 1.0 MB
- states_provinces: 872 KB
- iso_subdivisions_import: 488 KB

These figures show that the currently listed public relational data is not dominated by social media media files. They do not measure storage bucket bytes, cached egress, or CDN traffic. Do not delete or move geography/import tables without a specific data-retention and query-dependency review.

## Migrations and functions

The migration history includes messaging deletion/replies, push subscriptions, booking foundations, marketplace payment finalization, Blue verification pricing, wallet transfers, FX sync, Paystack wallet funding and offline message idempotency.

The Edge Function inventory includes active functions for media access, Paystack webhook, payment initiation, push, exchange-rate updates, marketplace payment/onboarding, story cleanup, chat-media deletion, member withdrawals, TURN credentials, post/story media access, payout administration and booking payments. Several function names have JWT verification disabled; some are public webhook/scheduled/credential endpoints by design, but each must be individually reviewed to confirm its own authentication/signature/secret checks. Do not change JWT settings blindly.

## Supabase advisor findings

The Supabase project checks completed and reported these warning categories:
1. Leaked Password Protection is disabled.
2. Auth RLS initialization plan warning affects 70 policies: auth/current-setting expressions may be re-evaluated per row. Supabase recommends wrapping stable auth calls as (select auth.uid()) etc. Any policy rewrite must preserve exact access semantics and be tested.
3. 47 SECURITY DEFINER functions are executable by authenticated users. This is a review warning, not proof each function is vulnerable. Review function purpose, search_path, authorization checks and grants one by one. Do not blanket-revoke; legitimate RPCs may need authenticated execution.
4. One duplicate index exists on danegram_company_wallets.
5. posts has multiple permissive SELECT policies for authenticated users; inspect combined policy semantics before consolidation.

## Immediate recommendations

Priority A — preserve and document:
- Take a restorable database backup and export schema/migration history.
- Preserve current main branch and production deploy.
- Keep all current payment, wallet, creator earnings, verification and company treasury records intact.
- Never move production auth or database just to chase a free-tier architecture.

Priority B — reduce media bandwidth:
- Inventory storage buckets, object counts, object sizes, MIME types, visibility and policies.
- Identify largest/repeated media downloads and use thumbnails, responsive derivatives, pagination and browser caching for public media.
- Evaluate R2 for new media first, then staged object copy and URL migration with checksum verification and rollback. R2 does not automatically remove an existing Supabase restriction.

Priority C — reliability and performance:
- Audit the 301 visible buttons and 12 forms against actual handlers and expected outcomes.
- Inspect feed, stories, messaging, notification and call request patterns; remove duplicate refreshes and long blocking waits.
- Review the 70 RLS policy warnings in grouped, tested migrations.
- Run real two-device call tests, media playback tests and auth flows after backend service access is restored.

Priority D — future architecture:
- Keep PostgreSQL as the system of record for now. Cloudflare D1 is SQLite and is not a drop-in replacement for Postgres/RLS/SQL functions.
- Use Cloudflare Pages/Workers/R2 selectively; verify free-plan quotas and product limits before production routing.
- Introduce TypeScript/component architecture incrementally; do not replace the working production app in one risky rewrite.

## Explicit non-actions

No production database changes, storage moves, authentication changes, payment changes, Edge Function deployments, source edits to main, or Cloudflare deployment were performed during this audit.

## Audit branch

This report is committed to audit/free-infrastructure-plan only. It does not change the production main branch or production deployment.
