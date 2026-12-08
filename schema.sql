-- 11 Double Pass CRM – database-opzet voor Supabase
-- Plak dit hele bestand in Supabase → SQL Editor en klik op Run.
-- Je kunt het veilig vaker uitvoeren.

-- 1. Teamleden: wie mag inloggen en wat mag diegene
create table if not exists public.members (
  email text primary key,
  name  text not null,
  role  text not null default 'editor' check (role in ('editor', 'viewer'))
);

-- 2. Alle gegevens van het CRM (spelers, updates, to-do's, documenten, clubs, contacten, gesprekken, instellingen)
create table if not exists public.docs (
  col        text not null,
  id         text not null,
  data       jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by text,
  primary key (col, id)
);

-- 3. Hulpfuncties: is de ingelogde persoon teamlid / mag diegene bewerken?
create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where lower(email) = lower(auth.jwt() ->> 'email'));
$$;

create or replace function public.is_editor() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where lower(email) = lower(auth.jwt() ->> 'email') and role = 'editor');
$$;

-- 4. Beveiliging: alleen teamleden zien iets, alleen editors wijzigen iets
alter table public.members enable row level security;
alter table public.docs    enable row level security;

drop policy if exists "leden zien leden" on public.members;
create policy "leden zien leden" on public.members for select to authenticated using (public.is_member());

drop policy if exists "leden lezen" on public.docs;
create policy "leden lezen" on public.docs for select to authenticated using (public.is_member());

drop policy if exists "editors toevoegen" on public.docs;
create policy "editors toevoegen" on public.docs for insert to authenticated with check (public.is_editor());

drop policy if exists "editors wijzigen" on public.docs;
create policy "editors wijzigen" on public.docs for update to authenticated using (public.is_editor()) with check (public.is_editor());

drop policy if exists "editors verwijderen" on public.docs;
create policy "editors verwijderen" on public.docs for delete to authenticated using (public.is_editor());

-- 5. Live bijwerken: wijzigingen van collega's verschijnen direct
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null; end $$;

-- 6. Opslag voor documenten (foto's, PDF's, video's) – privé, max 20 MB per bestand
insert into storage.buckets (id, name, public, file_size_limit)
values ('documenten', 'documenten', false, 20971520)
on conflict (id) do update set public = false, file_size_limit = 20971520;

drop policy if exists "leden bekijken documenten" on storage.objects;
create policy "leden bekijken documenten" on storage.objects for select to authenticated
  using (bucket_id = 'documenten' and public.is_member());

drop policy if exists "editors uploaden documenten" on storage.objects;
create policy "editors uploaden documenten" on storage.objects for insert to authenticated
  with check (bucket_id = 'documenten' and public.is_editor());

drop policy if exists "editors verwijderen documenten" on storage.objects;
create policy "editors verwijderen documenten" on storage.objects for delete to authenticated
  using (bucket_id = 'documenten' and public.is_editor());

-- 7. Het team. Vervang de e-mailadressen door de echte en voer dit opnieuw uit.
--    role 'editor' = alles kunnen doen, 'viewer' = alleen meekijken.
--    De naam moet Laz, Stef, Gio of Robert zijn: daar hangen de kleuren in het CRM aan.
insert into public.members (email, name, role) values
  ('laz@voorbeeld.nl',    'Laz',    'editor'),
  ('stef@voorbeeld.nl',   'Stef',   'editor'),
  ('gio@voorbeeld.nl',    'Gio',    'editor'),
  ('robert@voorbeeld.nl', 'Robert', 'viewer')
on conflict (email) do update set name = excluded.name, role = excluded.role;
