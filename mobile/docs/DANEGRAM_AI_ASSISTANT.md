# DANEGRAM AI — Platform Assistant

## Product identity

DANEGRAM AI is DANEGRAM's own independent AI assistant, similar in broad purpose to Meta AI but with its own DANEGRAM identity, interface, capabilities, and platform integrations. It is a platform-wide assistant, not merely a Persona Call feature.

## Member experiences

- Dedicated DANEGRAM AI chat where members can ask questions and have ongoing conversations.
- Help members understand and navigate DANEGRAM features, settings, safety tools, creator tools, and business tools.
- Assist with writing, rewriting, summarising, translation, learning, planning, and content creation.
- Support image generation where an image-generation capability is connected and available.
- Help creators with ideas, captions, scripts, portfolios, and collaboration planning.
- Help businesses with product descriptions, promotions, customer responses, and business workflows.
- Contextual entry points across DANEGRAM so a member can ask for help from relevant platform screens.
- Voice interaction may be added as a separate interface, with clear controls for microphone permission and playback.

## Access model

DANEGRAM AI is a named platform capability. Its baseline availability, usage limits, and any Premium-only advanced capabilities must be controlled by server-verified entitlements. Do not assume all AI functions are Premium-only: keep the access matrix configurable so DANEGRAM can define free usage and Premium limits without changing the assistant identity.

Persona Call and Voice Studio are separate Premium features. DANEGRAM AI may help members configure or learn about them, but it must not silently activate camera, microphone, voice cloning, or call transformations.

## Architecture

- Build the assistant as a reusable service/API consumed by web, Android, and iOS clients.
- Keep model/provider credentials on trusted server infrastructure; never ship secret API keys in the client.
- Authenticate requests with the member's Supabase session and enforce access, rate limits, usage quotas, and safety rules server-side.
- Keep conversation history scoped to the authenticated member with explicit retention and deletion controls.
- Treat uploaded files and connected platform data as private; access only the data the member is authorized to use and has chosen to provide.
- Use a provider adapter so the model provider can be changed without rewriting the mobile or web UI.
- Stream responses where supported and provide clear loading, cancellation, retry, and error states.
- Log usage and cost metadata without unnecessarily storing sensitive prompt content.
- Do not expose private messages, account data, wallet information, or business records to the assistant unless the member explicitly invokes an authorized feature and the server checks access.

## Initial delivery phases

1. **Assistant foundation:** chat UI, authenticated server endpoint, conversation persistence, streaming, rate limits, and error handling.
2. **DANEGRAM knowledge/help:** answer product questions using approved DANEGRAM help and feature documentation.
3. **Creation tools:** writing, translation, summaries, and creator/business assistance.
4. **Image generation:** connect an authorized image-generation service and show generated outputs in chat.
5. **Platform actions:** add carefully permissioned actions only after each action has server-side authorization and explicit member confirmation.
6. **Voice mode:** add speech input/output with clear microphone and playback controls.

## Safety and trust

- Clearly identify the assistant as DANEGRAM AI; do not present generated responses as human support agents.
- Require member confirmation before sending messages, publishing content, spending money, changing account settings, or taking other consequential actions.
- Never allow the assistant to bypass Supabase Row Level Security or platform authorization.
- Provide report, feedback, conversation deletion, and data controls.
- Do not use a member's voice, face, or likeness for cloning without explicit authorization.

## Relationship to Premium calling features

- **Persona Call:** Premium real-time digital appearance in DANEGRAM calls.
- **Live Motion:** expression, lip, head, and body movement driving the selected digital persona.
- **Voice Studio:** Premium voice styles and authorized voice cloning/transformation.
- **DANEGRAM AI:** independent assistant available across the platform, with access levels and usage quotas configured separately.

These modules should share authentication, entitlement, and privacy foundations, but must remain separately testable and independently switchable.
