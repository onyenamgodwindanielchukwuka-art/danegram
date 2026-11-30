-- DANEGRAM native offline message retry idempotency.
-- Additive migration: review and apply separately. This file is NOT executed by app code.
begin;

alter table public.messages
  add column if not exists client_message_id uuid;

create unique index if not exists messages_sender_client_message_id_uidx
  on public.messages (sender_id, client_message_id)
  where client_message_id is not null;

comment on column public.messages.client_message_id is
  'Client-generated idempotency key for safe retry of queued text messages.';

commit;
