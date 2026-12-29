// Penghitung hari berbasis tanggal unik (bukan per baris), agar dua driver di tanggal yang
// sama tidak dihitung dua kali.
// - Hari aktif : tanggal yang punya minimal satu setoran dengan pendapatan > 0
// - Hari libur : tanggal yang tidak punya setoran berpendapatan sama sekali
export function countDays(records, extra = null) {
  const all = new Set();
  const active = new Set();
  const flagged = new Set();
  for (const r of records) {
    all.add(r.tanggal);
    if (r.total > 0) active.add(r.tanggal);
    if (extra && extra(r)) flagged.add(r.tanggal);
  }
  return { aktif: active.size, libur: all.size - active.size, flagged: flagged.size };
}
