-- Migration: Tahap 1 multi-driver
-- Aman dijalankan ulang (idempotent). Tidak ada DROP tabel/kolom, tidak ada penghapusan data.
-- Backfill data lama TIDAK ada di sini; lihat supabase/scripts/backfill_driver_id.sql (manual).

-- 1) Tabel drivers
create table if not exists public.drivers (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  phone         text,
  vehicle_plate text,
  email         text,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now()
);

create index if not exists drivers_name_lower_idx on public.drivers (lower(btrim(name)));
create index if not exists drivers_is_active_idx  on public.drivers (is_active);

-- 2) Relasi ke tabel lama (kolom baru, nullable; data lama tidak disentuh)
-- driver_trips: kolom driver_id (text, 'driver-utama') TETAP dipakai kode saat ini.
alter table public.driver_trips
  add column if not exists driver_uuid uuid references public.drivers(id) on delete restrict;
create index if not exists driver_trips_driver_uuid_idx on public.driver_trips (driver_uuid);

-- daily_records (data setoran): belum punya kolom driver sama sekali.
alter table public.daily_records
  add column if not exists driver_id uuid references public.drivers(id) on delete restrict;
create index if not exists daily_records_driver_id_idx on public.daily_records (driver_id);

-- 3) RLS drivers: authenticated boleh SELECT/INSERT/UPDATE, tanpa DELETE
alter table public.drivers enable row level security;

revoke all on table public.drivers from anon;
revoke delete, truncate on table public.drivers from authenticated;
grant select, insert, update on table public.drivers to authenticated;

drop policy if exists "drivers_select_authenticated" on public.drivers;
create policy "drivers_select_authenticated"
  on public.drivers for select to authenticated
  using (true);

drop policy if exists "drivers_insert_authenticated" on public.drivers;
create policy "drivers_insert_authenticated"
  on public.drivers for insert to authenticated
  with check (true);

drop policy if exists "drivers_update_authenticated" on public.drivers;
create policy "drivers_update_authenticated"
  on public.drivers for update to authenticated
  using (true) with check (true);

-- Sengaja TIDAK ada policy DELETE. Nonaktifkan driver dengan:
--   update public.drivers set is_active = false where id = '<uuid>';
