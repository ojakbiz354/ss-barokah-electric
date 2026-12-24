-- Skema jadual Supabase untuk Sync Data Automatik (PC 1 <-> PC 2 <-> Telefon)
-- Jalankan SQL ini di Supabase Dashboard -> SQL Editor (akaun milik pelanggan).

create table if not exists public.site_state (
  id text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.site_state enable row level security;

drop policy if exists "Public read site_state" on public.site_state;
drop policy if exists "Authenticated write site_state" on public.site_state;
drop policy if exists "Sync public_site row" on public.site_state;

-- Benarkan laman web membaca & menyelaraskan rekod public_site merentas peranti
create policy "Sync public_site row"
  on public.site_state
  for all
  using (id = 'public_site')
  with check (id = 'public_site');

