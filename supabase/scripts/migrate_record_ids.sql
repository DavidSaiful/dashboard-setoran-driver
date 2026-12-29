-- ============================================================
-- Migrasi id daily_records: `tanggal`  ->  `tanggal__driver_id`
-- JALANKAN MANUAL di Supabase SQL Editor. BUKAN migration otomatis
-- (sengaja di luar supabase/migrations agar tidak ikut `db push`).
--
-- Prasyarat : migration drivers sudah jalan, kolom daily_records.driver_id sudah terisi.
-- Aman      : hanya mengubah kolom id baris yang driver_id-nya terisi dan id-nya
--             belum berformat baru. Tidak ada baris yang dihapus.
-- Urutan    : jalankan blok per blok. Deploy kode baru boleh SEBELUM atau SESUDAH
--             migrasi (server mencari baris lewat tanggal + driver, bukan lewat id).
-- Catatan   : sesudah migrasi, buka ulang dashboard (refresh) agar id di browser sinkron.
-- ============================================================

-- ------------------------------------------------------------
-- Langkah 0 – CADANGAN (disarankan). Hapus nanti jika sudah yakin:
--   drop table public.daily_records_backup_before_id_migration;
-- ------------------------------------------------------------
create table if not exists public.daily_records_backup_before_id_migration as
select * from public.daily_records;

-- Kunci cadangan: RLS aktif tanpa policy -> anon/authenticated tidak bisa membacanya.
alter table public.daily_records_backup_before_id_migration enable row level security;

select count(*) as baris_asli, (select count(*) from public.daily_records_backup_before_id_migration) as baris_cadangan
from public.daily_records;

-- ------------------------------------------------------------
-- Langkah 1 – PREVIEW (read-only)
-- ------------------------------------------------------------

-- 1a. Berapa baris yang akan diubah, berapa yang dilewati
select
  count(*) filter (where driver_id is not null and id not like '%\_\_%')  as akan_diubah,
  count(*) filter (where driver_id is null)                               as dilewati_tanpa_driver,
  count(*) filter (where driver_id is not null and id like '%\_\_%')      as sudah_format_baru,
  count(*)                                                                as total
from public.daily_records;

-- 1b. Cek tabrakan: id baru yang sudah dipakai baris lain (HARUS 0 baris)
select a.id as id_lama, a.tanggal || '__' || a.driver_id::text as id_baru
from public.daily_records a
join public.daily_records b on b.id = a.tanggal || '__' || a.driver_id::text
where a.driver_id is not null and a.id not like '%\_\_%';

-- 1c. Cek duplikat (tanggal, driver) yang akan menghasilkan id baru kembar (HARUS 0 baris)
select tanggal, driver_id, count(*) as jumlah
from public.daily_records
where driver_id is not null and id not like '%\_\_%'
group by tanggal, driver_id
having count(*) > 1;

-- 1d. Contoh 10 baris sebelum -> sesudah
select id as id_lama, tanggal || '__' || driver_id::text as id_baru, driver_id
from public.daily_records
where driver_id is not null and id not like '%\_\_%'
order by tanggal desc
limit 10;

-- ------------------------------------------------------------
-- Langkah 2 – EKSEKUSI (hanya jika 1b dan 1c kosong)
-- ------------------------------------------------------------
begin;

update public.daily_records
set id = tanggal || '__' || driver_id::text
where driver_id is not null
  and id not like '%\_\_%';

-- Cek hasil sebelum commit:
select
  count(*) filter (where driver_id is not null and id = tanggal || '__' || driver_id::text) as sesuai_format,
  count(*) filter (where driver_id is not null and id <> tanggal || '__' || driver_id::text) as tidak_sesuai,
  count(*) filter (where driver_id is null) as tanpa_driver,
  count(*) as total
from public.daily_records;

commit;   -- ganti dengan ROLLBACK; jika "tidak_sesuai" > 0 atau total berubah dari Langkah 0
