-- Skema jadual Supabase (PILIHAN) jika pelanggan ingin data Portal Admin
-- diselaraskan secara online merentasi telefon & komputer.
-- Jalankan SQL ini di Supabase Dashboard -> SQL Editor (akaun milik pelanggan).

create table if not exists public.site_state (
  id text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.site_state enable row level security;

-- Benarkan laman web membaca data awam (profil, galeri, ulasan)
create policy "Public read site_state"
  on public.site_state
  for select
  using (id = 'public_site');

-- Nota keselamatan:
-- Untuk pengeluaran (production), aktifkan Supabase Auth (Email/Password)
-- dan tukar polisi tulis di bawah kepada authenticated user sahaja:
create policy "Authenticated write site_state"
  on public.site_state
  for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');
