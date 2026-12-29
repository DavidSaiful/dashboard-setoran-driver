-- Jalankan SQL ini satu kali di Supabase → SQL Editor → New Query → Run

create table if not exists public.daily_records (
  id text primary key,
  tanggal text not null,
  grab numeric not null default 0,
  bonus numeric not null default 0,
  total numeric not null default 0,
  gas numeric not null default 0,
  bensin numeric not null default 0,
  jumlah numeric not null default 0,
  ovo_tf numeric not null default 0,
  selisih numeric not null default 0,
  status text not null default 'Lunas',
  keterangan text not null default '',
  screenshot_app text not null default '',
  bukti_tf_img text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.debts (
  id text primary key,
  nama text not null,
  tanggal text not null,
  total_utang numeric not null default 0,
  sudah_bayar numeric not null default 0,
  kategori text not null default 'Kasbon',
  catatan text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.expenses (
  id text primary key,
  tanggal text not null,
  kategori text not null default 'Ganti Oli',
  nama text not null,
  nominal numeric not null default 0,
  catatan text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.driver_trips (
  id uuid primary key default gen_random_uuid(),
  driver_id text not null default 'driver-utama',
  driver_name text not null default 'Pak Anang',
  trip_date date not null,
  start_time timestamptz,
  end_time timestamptz,
  start_location text,
  end_location text,
  distance_km numeric,
  route_summary text,
  source text not null default 'maps_timeline' check (source in ('family_link', 'maps_timeline', 'manual')),
  raw_location_link text,
  setoran_amount numeric,
  status text not null default 'draft' check (status in ('draft', 'verified')),
  trip_count numeric not null default 0,
  locations jsonb not null default '[]'::jsonb,
  notes text not null default '',
  created_at timestamptz not null default now()
);

alter table public.daily_records enable row level security;
alter table public.debts enable row level security;
alter table public.expenses enable row level security;
alter table public.driver_trips enable row level security;

grant usage on schema public to anon, authenticated;
grant all on table public.daily_records to anon, authenticated;
grant all on table public.debts to anon, authenticated;
grant all on table public.expenses to anon, authenticated;

drop policy if exists "Authenticated owners full access driver_trips" on public.driver_trips;
create policy "Authenticated owners full access driver_trips"
  on public.driver_trips
  for all
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Allow public access daily_records" on public.daily_records;
create policy "Allow public access daily_records"
  on public.daily_records
  for all
  using (true)
  with check (true);

drop policy if exists "Allow public access debts" on public.debts;
create policy "Allow public access debts"
  on public.debts
  for all
  using (true)
  with check (true);

drop policy if exists "Allow public access expenses" on public.expenses;
create policy "Allow public access expenses"
  on public.expenses
  for all to anon, authenticated
  using (true)
  with check (true);

-- Aktifkan Realtime agar input driver langsung muncul di dashboard pemilik
do $$
begin
  alter publication supabase_realtime add table public.daily_records;
exception when duplicate_object then
  null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.debts;
exception when duplicate_object then
  null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.expenses;
exception when duplicate_object then
  null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.driver_trips;
exception when duplicate_object then
  null;
end $$;
