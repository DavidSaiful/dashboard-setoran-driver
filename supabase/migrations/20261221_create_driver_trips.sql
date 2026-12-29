-- Migration: Create driver_trips table for Riwayat Perjalanan Driver
-- Jalankan di Supabase SQL Editor atau via Supabase CLI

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

alter table public.driver_trips enable row level security;

-- Hanya role authenticated (pemilik yang terautentikasi) atau service_role di server
-- yang boleh mengakses/mengubah driver_trips. Driver (anon) tidak memiliki akses.
drop policy if exists "Authenticated owners full access driver_trips" on public.driver_trips;
create policy "Authenticated owners full access driver_trips"
  on public.driver_trips
  for all
  to authenticated
  using (true)
  with check (true);

do $$
begin
  alter publication supabase_realtime add table public.driver_trips;
exception when duplicate_object then
  null;
end $$;
