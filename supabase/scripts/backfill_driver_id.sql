-- ============================================================
-- Backfill driver berdasarkan nama — JALANKAN MANUAL di Supabase SQL Editor.
-- BUKAN migration: file ini sengaja di luar supabase/migrations agar tidak ikut `db push`.
-- Prasyarat: migration 20261224_create_drivers_multi_driver.sql sudah dijalankan.
-- Jalankan per langkah (blok query), periksa hasilnya sebelum lanjut.
-- ============================================================

-- ------------------------------------------------------------
-- Langkah 1 – PREVIEW (read-only)
-- ------------------------------------------------------------

-- 1a. Nama driver di driver_trips yang belum terdaftar di drivers
select btrim(driver_name) as nama, count(*) as jumlah_trip,
       min(trip_date) as trip_pertama, max(trip_date) as trip_terakhir
from public.driver_trips
where btrim(coalesce(driver_name, '')) <> ''
  and not exists (select 1 from public.drivers d
                  where lower(btrim(d.name)) = lower(btrim(driver_trips.driver_name)))
group by 1 order by 2 desc;

-- 1b. Ringkasan daily_records yang belum punya driver_id
--     (tabel ini tidak menyimpan nama driver; pastikan semua data ini milik Pak Anang)
select count(*) as jumlah_baris, min(tanggal) as tanggal_pertama, max(tanggal) as tanggal_terakhir,
       sum(total) as total_pendapatan, sum(ovo_tf) as total_setoran
from public.daily_records
where driver_id is null;

-- 1c. Contoh 20 baris terbaru daily_records untuk dicek manual
select id, tanggal, grab, bonus, total, ovo_tf, keterangan
from public.daily_records
where driver_id is null
order by tanggal desc
limit 20;


-- ------------------------------------------------------------
-- Langkah 2–3 – Daftarkan driver & cocokkan driver_trips berdasarkan nama
-- ------------------------------------------------------------
begin;

-- Langkah 2 – daftarkan nama dari driver_trips sebagai driver (tanpa duplikat)
insert into public.drivers (name)
select distinct on (lower(btrim(t.driver_name))) btrim(t.driver_name)
from public.driver_trips t
where btrim(coalesce(t.driver_name, '')) <> ''
  and not exists (select 1 from public.drivers d
                  where lower(btrim(d.name)) = lower(btrim(t.driver_name)));

-- Langkah 3 – isi driver_trips.driver_uuid (hanya jika nama itu unik di drivers)
update public.driver_trips t
set driver_uuid = d.id
from public.drivers d
where t.driver_uuid is null
  and lower(btrim(d.name)) = lower(btrim(t.driver_name))
  and (select count(*) from public.drivers d2
       where lower(btrim(d2.name)) = lower(btrim(t.driver_name))) = 1;

-- Cek hasil sebelum commit
select 'driver_trips' as tabel,
       count(*) filter (where driver_uuid is null) as belum_cocok,
       count(*) as total
from public.driver_trips;

commit;   -- ganti dengan ROLLBACK; jika hasil tidak sesuai


-- ------------------------------------------------------------
-- Langkah 4 – daily_records -> Pak Anang
-- SENGAJA DIKOMENTARI. Hapus tanda komentar HANYA setelah hasil Langkah 1b/1c
-- dipastikan seluruhnya milik Pak Anang, dan driver 'Pak Anang' sudah ada di tabel drivers.
-- ------------------------------------------------------------
-- begin;
--
-- -- Pastikan tepat 1 driver bernama Pak Anang (harus = 1)
-- select count(*) as jumlah_pak_anang from public.drivers where lower(btrim(name)) = 'pak anang';
--
-- update public.daily_records
-- set driver_id = (select id from public.drivers where lower(btrim(name)) = 'pak anang')
-- where driver_id is null
--   and (select count(*) from public.drivers where lower(btrim(name)) = 'pak anang') = 1;
--
-- -- Cek hasil sebelum commit
-- select count(*) filter (where driver_id is null) as belum_cocok, count(*) as total
-- from public.daily_records;
--
-- commit;   -- ganti dengan ROLLBACK; jika hasil tidak sesuai
