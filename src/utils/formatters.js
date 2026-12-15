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
  if (d <= 10) {
    return {
      key: `${y}-${String(m).padStart(2, '0')}-P1`,
      label: `Periode 1 (1–10 ${BULAN_SHORT[m - 1]} ${y})`,
      shortLabel: `1–10 ${BULAN_SHORT[m - 1]}`,
      monthKey: `${y}-${String(m).padStart(2, '0')}`,
      order: 1,
    };
  }
  if (d <= 20) {
    return {
      key: `${y}-${String(m).padStart(2, '0')}-P2`,
      label: `Periode 2 (11–20 ${BULAN_SHORT[m - 1]} ${y})`,
      shortLabel: `11–20 ${BULAN_SHORT[m - 1]}`,
      monthKey: `${y}-${String(m).padStart(2, '0')}`,
      order: 2,
    };
  }
  return {
    key: `${y}-${String(m).padStart(2, '0')}-P3`,
    label: `Periode 3 (21–Akhir ${BULAN_SHORT[m - 1]} ${y})`,
    shortLabel: `21–Akhir ${BULAN_SHORT[m - 1]}`,
    monthKey: `${y}-${String(m).padStart(2, '0')}`,
    order: 3,
  };
}
