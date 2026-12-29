export function formatRupiah(amount) {
  const num = Number(amount) || 0;
  const sign = num < 0 ? '-' : '';
  const abs = Math.round(Math.abs(num));
  return `${sign}Rp ${abs.toLocaleString('id-ID')}`;
}

export function formatShortRupiah(amount) {
  const num = Number(amount) || 0;
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}Rp ${(abs / 1_000_000).toFixed(1).replace('.', ',')} jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp ${Math.round(abs / 1_000)} rb`;
  }
  return `${sign}Rp ${Math.round(abs)}`;
}

const BULAN_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des',
];

const BULAN_FULL = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export function formatDateID(isoDate) {
  if (!isoDate) return '-';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  return `${d} ${BULAN_SHORT[m - 1]} ${y}`;
}

export function formatMonthLabel(monthKey) {
  if (!monthKey || monthKey === 'ALL') return 'Semua Bulan';
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  return `${BULAN_FULL[m - 1]} ${y}`;
}

export function formatMonthShort(monthKey) {
  if (!monthKey) return '';
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  return `${BULAN_SHORT[m - 1]} ${String(y).slice(2)}`;
}

export function getPayrollPeriod(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);

  // Sesuai cut-off Excel:
  // - Periode 1 (Gaji Tgl 10): tgl 30/31 bulan sebelumnya s/d tgl 9 bulan ini
  // - Periode 2 (Gaji Tgl 20): tgl 10 s/d tgl 19 bulan ini
  // - Periode 3 (Gaji Tgl 30): tgl 20 s/d tgl 29 bulan ini
  if (d >= 30) {
    const nextY = m === 12 ? y + 1 : y;
    const nextM = m === 12 ? 1 : m + 1;
    const prevName = BULAN_SHORT[m - 1];
    const nextName = BULAN_SHORT[nextM - 1];
    const monthKey = `${nextY}-${String(nextM).padStart(2, '0')}`;
    return {
      key: `${monthKey}-P1`,
      label: `Periode 1 (30 ${prevName}–9 ${nextName} ${nextY})`,
      shortLabel: `30 ${prevName}–9 ${nextName}`,
      monthKey,
      order: 1,
    };
  }

  if (d <= 9) {
    const prevM = m === 1 ? 12 : m - 1;
    const prevName = BULAN_SHORT[prevM - 1];
    const curName = BULAN_SHORT[m - 1];
    const monthKey = `${y}-${String(m).padStart(2, '0')}`;
    return {
      key: `${monthKey}-P1`,
      label: `Periode 1 (30 ${prevName}–9 ${curName} ${y})`,
      shortLabel: `30 ${prevName}–9 ${curName}`,
      monthKey,
      order: 1,
    };
  }

  if (d <= 19) {
    const curName = BULAN_SHORT[m - 1];
    const monthKey = `${y}-${String(m).padStart(2, '0')}`;
    return {
      key: `${monthKey}-P2`,
      label: `Periode 2 (10–19 ${curName} ${y})`,
      shortLabel: `10–19 ${curName}`,
      monthKey,
      order: 2,
    };
  }

  const curName = BULAN_SHORT[m - 1];
  const monthKey = `${y}-${String(m).padStart(2, '0')}`;
  return {
    key: `${monthKey}-P3`,
    label: `Periode 3 (20–29 ${curName} ${y})`,
    shortLabel: `20–29 ${curName}`,
    monthKey,
    order: 3,
  };
}
