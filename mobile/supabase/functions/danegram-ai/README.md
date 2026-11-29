# DANEGRAM AI Edge Function

This function is designed for authenticated DANEGRAM members.

## Required server-side configuration

Set these secrets in the DANEGRAM Supabase project's Edge Function secrets:

- `OPENAI_API_KEY`: an OpenAI API key with API billing enabled.
- `OPENAI_MODEL`: a model identifier enabled for that API project.

Supabase provides `SUPABASE_URL` and the publishable/legacy anon key to Edge Functions. The function reads `SUPABASE_ANON_KEY` or the default entry in `SUPABASE_PUBLISHABLE_KEYS`.

Never put `OPENAI_API_KEY` in Expo app config, GitHub source, or mobile environment variables.

## Deploy

Deploy as `danegram-ai` with JWT verification enabled. The handler independently validates the bearer token with Supabase Auth as defense in depth.

## Client contract

Request:
```json
{ "message": "Help me write a profile bio." }
```

Success:
```json
{ "assistant": "DANEGRAM AI", "reply": "..." }
```

Errors return a JSON `error` string and appropriate HTTP status. A missing provider key/model returns `503` with code `AI_PROVIDER_NOT_CONFIGURED`.

## Current limitations

- This first version accepts one message per request; conversation history persistence is a separate next step.
- No platform tools or private account data are exposed to the model.
- No Premium entitlement enforcement is included yet. The initial rollout should define free and Premium quotas server-side before public launch.
- No deployment has been performed by this source commit.
