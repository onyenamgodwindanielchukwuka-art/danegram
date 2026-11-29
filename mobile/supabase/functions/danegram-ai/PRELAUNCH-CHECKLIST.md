# DANEGRAM AI — Pre-launch checklist

This checklist applies to the `feature/danegram-persona-call` development branch only.

## Current state
- [x] Authenticated Edge Function source added at `mobile/supabase/functions/danegram-ai/index.ts`.
- [x] API key secret name documented as `OPENAI_API_KEY`.
- [x] Provider key is read only by the Edge Function; never bundle it in the mobile app.
- [x] Provider requests set `store: false`.
- [x] Function does not expose private DANEGRAM account, wallet, message, or payment data to the model.
- [ ] Function has not been deployed or live-tested.

## Required configuration before a funded test
- [ ] Set `OPENAI_MODEL` to a model enabled for the DANEGRAM OpenAI API project. Confirm current pricing and access before selecting it.
- [ ] Confirm `OPENAI_API_KEY` exists in the target development environment, not just production.
- [ ] Confirm Supabase Auth URL and publishable/legacy anon key are available to the function runtime.
- [ ] Confirm API billing/credits are available before sending a live provider request.

## Security and product work before public launch
- [ ] Replace wildcard CORS with the exact approved DANEGRAM web origins; explicitly account for the mobile client request pattern.
- [ ] Add server-side per-user rate limits and abuse controls before enabling public access.
- [ ] Add server-side free/Premium entitlement checks and quotas. Never trust a client-supplied Premium flag.
- [ ] Define safe handling for provider errors, timeouts, and usage limits without logging secrets or message content.
- [ ] Add a privacy notice explaining AI processing and retention. Keep provider storage disabled unless a separately reviewed feature requires it.
- [ ] Test missing/invalid JWT, empty/oversized messages, missing configuration, provider errors, and successful responses.
- [ ] Review logs and Supabase security/performance advisors after deployment.

## Persona Call is separate
AI avatar/voice transformation is not implemented by this text assistant endpoint. Persona Call must have clear participant disclosure and consent, plus its own real-time media, safety, and billing design. Do not imply that the current function provides avatar or voice transformation.

## Release gate
Do not deploy to production or merge this branch until the checks above are reviewed and the user explicitly approves the release. No financial tables, wallet balances, revenue records, or production RPC permissions are to be changed as part of this AI feature.
