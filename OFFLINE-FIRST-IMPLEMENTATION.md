# DANEGRAM Offline-First Implementation

## Safety boundary
- The service worker caches only the public application shell, explicitly listed public icons/manifest, and the two exact public Supabase-JS CDN bootstrap URLs required by the current web app.
- It never caches Supabase/API responses, authenticated messages, wallet balances, payments, private profile data, or user media.
- Financial actions, identity checks, authentication changes, message delivery, calls, and uploads require a live server connection.

## Delivery stages
1. **Web shell (this change):** service worker auto-registers independently of push support; installable web app can reopen its cached public shell offline; the current Supabase-JS CDN bootstrap URLs are cached explicitly; push notification handlers are preserved.
2. **Local data layer (started):** add a versioned IndexedDB snapshot store with per-account isolation and logout cleanup; the first integrated snapshot is the read-only feed, with a seven-day expiry.
3. **Read-only offline views:** extend the snapshot store to profiles, groups, marketplace listings, bookings, and notifications. The feed snapshot is text/metadata only; signed media URLs are not persisted. Mark stale data and refresh on reconnect.
4. **Public module catalogs (started):** cache public marketplace listing text/price metadata, active booking service catalogs, and public group summaries for read-only offline discovery. Exclude listing media URLs, private memberships, orders, bookings, payment details, and private notifications. Disable purchase, booking, and membership actions while offline.
5. **Messaging offline support (started):** cache the latest 200 text messages per conversation for offline reading; persist outgoing text messages per account in IndexedDB; render queued status; retry when the app reconnects or resumes; use a client-generated unique key to avoid duplicate inserts. A small additive SQL migration adds the optional key and unique index. Media and voice-note uploads still require a live connection.
6. **Native apps:** implement the equivalent repository and outbox with Expo SQLite and a connectivity monitor; share domain contracts with the web client.
7. **Verification:** test first install, airplane mode, reconnect, account switching, logout, storage eviction, duplicate retries, and multi-device consistency.

## Current scope and limitations
The web branch now includes the public application shell, cached SDK bootstrap dependency, a per-account IndexedDB feed snapshot, and an account-scoped text-message outbox. The existing web app also keeps a short-lived, per-user conversation-list snapshot in localStorage. The latest 200 previously loaded messages per conversation are cached as text and safe metadata; offline members can reopen those saved messages and compose queued text. Attachments, call/voicemail media, and live receipts are not available offline. The new idempotency migration must be applied before queued messages can be delivered. Feed and listing media, voice notes, private profiles, group posts, private order and booking records, and notifications are not yet fully available offline. Public group summaries and active service/listing catalogs can be viewed from saved text metadata; any transaction or membership change still requires a connection. Those require deliberate integration with the application's authenticated data layer and must be implemented without changing production financial RPCs, balances, or RLS policies.
