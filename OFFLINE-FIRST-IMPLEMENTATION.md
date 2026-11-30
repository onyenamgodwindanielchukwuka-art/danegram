# DANEGRAM Offline-First Implementation

## Safety boundary
- The service worker caches only the public application shell, explicitly listed public icons/manifest, and the two exact public Supabase-JS CDN bootstrap URLs required by the current web app.
- It never caches Supabase/API responses, authenticated messages, wallet balances, payments, private profile data, or user media.
- Financial actions, identity checks, authentication changes, message delivery, calls, and uploads require a live server connection.

## Delivery stages
1. **Web shell (this change):** service worker auto-registers independently of push support; installable web app can reopen its cached public shell offline; the current Supabase-JS CDN bootstrap URLs are cached explicitly; push notification handlers are preserved.
2. **Local data layer:** introduce a versioned IndexedDB repository with per-account isolation, explicit logout cleanup, bounded storage, and schema migrations.
3. **Read-only offline views:** persist only approved, previously fetched records for feed, profiles, groups, marketplace listings, bookings, and notifications. Mark stale data and refresh on reconnect.
4. **Messaging outbox:** persist drafts and outgoing messages with client-generated idempotency keys; show queued/sending/sent/delivered states; retry safely when online. Do not claim delivery before server acknowledgement.
5. **Native apps:** implement the equivalent repository and outbox with Expo SQLite and a connectivity monitor; share domain contracts with the web client.
6. **Verification:** test first install, airplane mode, reconnect, account switching, logout, storage eviction, duplicate retries, and multi-device consistency.

## Current scope and limitations
This change is only the public web application shell and the cached SDK bootstrap dependency. The existing web app already keeps a short-lived, per-user conversation-list snapshot in localStorage, but message contents are still fetched from Supabase. This change does not yet make private feeds, conversations, media, or business records available offline. Those require deliberate integration with the application's authenticated data layer and must be implemented without changing production financial RPCs, balances, or RLS policies.
