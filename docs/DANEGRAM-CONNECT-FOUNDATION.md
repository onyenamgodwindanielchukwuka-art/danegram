# DANEGRAM Connect — Foundation Implementation Notes

Status: approved architecture; foundation branch only.
Branch: feature/danegram-connect-foundation
Base: main
Production deployment: unchanged.

## Approved behavior
- Publishing requires explicit member approval for the exact content version and every selected destination.
- Discovery is limited to public or owner-authorized identities and fields.
- Native DANEGRAM messaging remains separate. External inbox support is limited to official business APIs and approved scopes.

## Existing application preservation
- Keep the existing index.html application and its current navigation, visual system, feed, profiles, Create, Watch, messaging, communities, wallet, payments, marketplace, bookings and verification.
- Add Connect as an additive destination. Do not replace the homepage or redesign unrelated screens.
- Keep all current Supabase tables and Edge Functions intact.
- No production SQL, Edge Function deployment, storage migration, secret changes or Cloudflare deployment is part of this foundation commit.

## Proposed Connect modules
1. Connect Home — linked accounts, discover, publishing studio, business inbox connections and integration status.
2. Account Centre — official provider authorization, scopes, reconnect, revoke and disconnect.
3. Global Finder — search DANEGRAM public profiles and approved external public identities.
4. Publishing Studio — destination compatibility, per-platform preview, explicit approval, queue, result and retry.
5. Business Inbox — optional supported business channels; provider handoff for unsupported actions.
6. Global Identity Card — shareable DANEGRAM profile, QR entry point and member-selected external links.

## Provider adapter registry
- Telegram: Bot API and approved account/business workflows.
- WhatsApp: WhatsApp Business Platform only for supported business use cases.
- Signal: profile link/handoff unless an official supported integration becomes available.
- Zangi: link/handoff; investigate only through a formal enterprise agreement.
- YouTube: official Data API and authorized channel scopes.
- Instagram: supported professional-account APIs and approved scopes.
- X: official API subject to current access tier, pricing and rate limits.
- TikTok: Login Kit, Display API and Content Posting API where approved.
- Snapchat: Snap Kit Login Kit / Creative Kit supported flows.
- Facebook: Graph API for eligible Pages and approved Page workflows.

No connector may scrape private data, bypass access controls or promise unsupported personal-message access.

## Proposed additive data model (not yet migrated)
- dg_platform_integrations
- dg_connected_accounts
- dg_oauth_tokens
- dg_external_profiles
- dg_social_publish_jobs
- dg_social_publish_logs
- dg_integration_webhooks
- dg_global_search_sources
- dg_business_inbox_channels
- dg_business_inbox_events
- dg_integration_audit_logs

Final columns, foreign keys, RLS policies, indexes, retention and constraints must be validated against the live schema before writing a migration. Tokens must be encrypted/server-only and never exposed to browser code.

## Security requirements
- OAuth authorization-code flow with PKCE where supported, one-time state and strict redirect allowlists.
- Least-privilege scopes and recorded consent.
- Verify webhook signatures and deduplicate provider event IDs.
- Server-side authorization for every action; do not trust client-supplied provider identifiers.
- RLS for member-owned records and scoped business roles.
- Idempotency for publish jobs; no automatic external publishing before explicit approval.
- Disconnect stops future API calls and revokes/deletes credentials where supported.
- Provider quotas, rate limits, errors and partial success are visible to members.

## Acceptance gates
- Existing DANEGRAM features continue to work unchanged.
- A member cannot read another member's tokens or connected-account secrets.
- Private, blocked, deleted and unauthorized identities do not appear in discovery.
- Publish jobs cannot run without recorded approval for the exact content version and destinations.
- Per-destination success/failure is accurate; duplicate jobs are prevented.
- External provider outage does not disable native DANEGRAM messaging.
- No payment, wallet, revenue, creator earnings, subscription or verification records are modified.

## Implementation order
0. Reconfirm GitHub, Supabase and Cloudflare baseline and backup/rollback plan.
1. Build the Connect UI shell on this branch only.
2. Review additive database design and RLS.
3. Implement Global Identity and public/opt-in discovery.
4. Implement OAuth foundation and one provider at a time.
5. Implement approval-first publishing.
6. Add official business inbox connectors.
7. Expand providers after app review and credentials.
8. Regression test, preview deploy and verify before production rollout.

## Current verified project targets
- GitHub: onyenamgodwindanielchukwuka-art/danegram
- Production branch: main
- Supabase project ref: sleyfngpotttsfzwlikq (ACTIVE_HEALTHY)
- Production web URL: https://danegram.pages.dev

This document records the approved foundation only. It is not evidence that external providers are connected or that Connect is deployed.
