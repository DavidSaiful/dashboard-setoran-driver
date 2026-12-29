// Format id baris daily_records: `tanggal__driverId` (driver kosong -> `tanggal__none`).
// Baris lama berformat id = tanggal tetap valid sampai dimigrasi (supabase/scripts/migrate_record_ids.sql).
export const makeRecordId = (tanggal, driverId) => `${tanggal}__${driverId || 'none'}`;

/**
 * Terapkan driver + id ke baris hasil import.
 * - p.driverId sudah terisi (dari kolom driver di file)  -> dipakai.
 * - jika kosong -> fallbackDriverId (pilihan dropdown; '' = biarkan kosong).
 * - inheritExisting: untuk baris yang tetap tanpa driver, pakai driver baris lama
 *   di tanggal yang sama bila tepat satu (agar "Ganti semua"/Reset tidak mengosongkan driver).
 * Id memakai baris yang sudah ada untuk (tanggal, driver) bila ada, sehingga tidak terduplikasi.
 */
export function applyDriverToImported(parsed, existing, { fallbackDriverId = '', inheritExisting = false } = {}) {
  const byDate = new Map();
  const byKey = new Map();
  for (const e of existing) {
    if (!byDate.has(e.tanggal)) byDate.set(e.tanggal, []);
    byDate.get(e.tanggal).push(e);
    byKey.set(`${e.tanggal}|${e.driverId || ''}`, e);
  }

  return parsed.map((p) => {
    let driverId = p.driverId || fallbackDriverId || null;
    if (!driverId && inheritExisting) {
      const same = byDate.get(p.tanggal) || [];
      if (same.length === 1 && same[0].driverId) driverId = same[0].driverId;
    }
    const match = byKey.get(`${p.tanggal}|${driverId || ''}`);
    return { ...p, driverId, id: match ? match.id : makeRecordId(p.tanggal, driverId) };
  });
}
