# DANEGRAM Premium Persona Call

## Product decision

Persona Call is an optional, self-service DANEGRAM Premium benefit. It is not a management-operated call service. Ordinary voice and video calls remain available and unchanged for all members.

## Member experience

- Premium members can open Persona Studio from their own call settings.
- Members can choose an avatar/persona and a voice they are authorized to use.
- Members can preview the appearance and voice before starting a call.
- During a call, members can enable/disable the persona, change an approved style, mute, switch camera, and return to an ordinary call.
- The receiving participant sees a small, persistent "AI persona" indicator while synthetic appearance or voice is active.
- Non-Premium members can receive ordinary calls but cannot activate Premium Persona Call.

## Runtime architecture

1. **Entitlement:** Verify the current authenticated Supabase user has an active Premium entitlement on the server. Never trust a client-side Premium flag.
2. **Consent and identity:** Store explicit owner consent for face/voice assets and voice-clone enrollment. Reject third-party voice cloning without documented authorization.
3. **Media transport:** Use a supported native WebRTC implementation for Expo development builds. Supabase Realtime may carry call invitation/signalling events, but must not be treated as the media transport.
4. **Media processing:** Capture camera/microphone with platform permissions. Process video frames through a supported on-device or authorized media-processing service; apply low-latency face landmarks, expression and head-pose tracking, then render the selected avatar. Route generated speech audio into the outgoing WebRTC audio track only after consent.
5. **Disclosure:** Signal a persistent AI-persona-active state to both participants and show the receiver a clear, unobtrusive indicator. If the receiver declines AI-persona calls, fall back to an ordinary call or end the call.
6. **Security:** Use short-lived session credentials, authenticated signalling, per-call authorization, rate limits, secure asset storage, deletion controls, and no long-term raw audio/video retention by default.
7. **Fallback:** If entitlement, permissions, media processing, or network quality fails, offer ordinary DANEGRAM calling without blocking the call history or messaging features.

## Current repository findings

- Expo app lives under `mobile/` on branch `mobile/expo-foundation`.
- The app currently includes `mobile/app/call-history.tsx`, which reads `danegram_calls` and `danegram_voicemails` from Supabase.
- The inspected `mobile/package.json` does not include a native WebRTC package or a real-time avatar/video-processing package.
- The inspected home screen links to call history, not a live call screen.
- No live mobile call implementation was found in the inspected Expo route directory. The existing web call implementation and Supabase call-signalling schema/functions still need inspection before integration.

## Implementation gates

- Do not change production Supabase tables, RPC permissions, wallet balances, revenue records, or live call behaviour as part of this feature branch.
- Do not ship a UI that claims live transformation works until the native media pipeline is integrated and tested on Android and iOS.
- Test two real devices: camera/microphone permission, incoming/outgoing calls, speaker/earpiece, front/back camera, mute, reconnect, network loss, latency, Premium entitlement expiry, receiver consent, and fallback to ordinary calls.
- Keep web, Android, and iOS behaviour aligned. Confirm Expo SDK compatibility before selecting native dependencies and rebuild development clients after adding native modules.
