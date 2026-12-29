import * as XLSX from 'xlsx';

const MONTH_MAP = {
  jan: 1, januari: 1, january: 1,
  feb: 2, februari: 2, february: 2,
  mar: 3, maret: 3, march: 3,
  apr: 4, april: 4,
  mei: 5, may: 5,
  jun: 6, juni: 6, june: 6,
  jul: 7, juli: 7, july: 7,
  agt: 8, agu: 8, agustus: 8, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  okt: 10, oktober: 10, oct: 10, october: 10,
  nov: 11, november: 11,
  des: 12, desember: 12, dec: 12, december: 12,
};

function parseNumber(val) {
  if (val === null || val === undefined || val === '') return 0;
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  const cleaned = String(val).replace(/[^\d.-]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function parseDateValue(raw) {
  if (raw === null || raw === undefined || raw === '') return null;

  // Excel serial date number (epoch 1899-12-30)
  if (typeof raw === 'number' && raw > 40000 && raw < 60000) {
    const utcMs = Math.round((raw - 25569) * 86400 * 1000);
    const dt = new Date(utcMs);
    if (!Number.isNaN(dt.getTime())) {
      const y = dt.getUTCFullYear();
      const m = dt.getUTCMonth() + 1;
      const d = dt.getUTCDate();
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  const str = String(raw).trim().replace(/\s+/g, ' ');

  // ISO format: YYYY-MM-DD
  const isoMatch = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      // Handle invalid calendar dates like "31 September"
      const maxDay = new Date(y, m, 0).getDate();
      if (d > maxDay) return null;
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // Indonesian / English text format: "7 Okt 2025", "1 Maret 2026", "31 September 2026"
  const textMatch = str.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (textMatch) {
    const d = Number(textMatch[1]);
    const mKey = textMatch[2].toLowerCase();
    const y = Number(textMatch[3]);
    const m = MONTH_MAP[mKey];
    if (m && d >= 1 && d <= 31) {
      const maxDay = new Date(y, m, 0).getDate();
      if (d > maxDay) return null;
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  return null;
}

export function deriveStatus(row) {
  const note = (row.keterangan || '').toLowerCase();
  if (row.total === 0 && row.grab === 0 && row.bonus === 0) {
    return 'Libur';
  }
  if (
    note.includes('tdk setor') ||
    note.includes('tdk tf') ||
    note.includes('kepakai') ||
    note.includes('berobat')
  ) {
    return 'Tidak Setor';
  }
  if (row.selisih !== 0) {
    return 'Selisih';
  }
  return 'Lunas';
}

function parseRowsMatrix(rows) {
  const recordsMap = new Map();
  let currentBlockHasMay30 = false;
  let driverIdx = -1; // kolom "Driver" (opsional) pada baris judul blok

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.length < 3) continue;

    // Detect header row starting a new monthly block
    const col1 = String(row[1] ?? '').trim().toLowerCase();
    if (col1 === 'tanggal') {
      currentBlockHasMay30 = false;
      driverIdx = row.findIndex((c) =>
        /^(nama\s+)?(driver|pengemudi|sopir|supir)$/i.test(String(c ?? '').trim())
      );
      continue;
    }

    let isoDate = parseDateValue(row[1]);
    if (!isoDate) continue;

    // Detect the June 2026 sheet that was accidentally labeled "Juli 2026" after "30 Mei 2026"
    if (isoDate === '2026-05-30' || isoDate === '2026-05-31') {
      currentBlockHasMay30 = true;
    }
    if (currentBlockHasMay30 && isoDate.startsWith('2026-07-')) {
      const day = Number(isoDate.slice(8, 10));
      if (day <= 30) {
        isoDate = `2026-06-${String(day).padStart(2, '0')}`;
      }
    }

    const grab = parseNumber(row[2]);
    const bonus = parseNumber(row[3]);
    const rawTotal = parseNumber(row[4]);
    const total = rawTotal > 0 ? rawTotal : grab + bonus;
    const gas = parseNumber(row[5]);
    const bensin = parseNumber(row[6]);
    const rawJumlah = parseNumber(row[7]);
    const jumlah = rawJumlah !== 0 ? rawJumlah : Math.max(0, total - gas - bensin);
    const ovoTf = parseNumber(row[8]);
    const selisih = parseNumber(row[9]);
    const buktiTf = String(row[10] ?? '').trim();
    const driverName = driverIdx >= 0 ? String(row[driverIdx] ?? '').trim() : '';

    const record = {
      id: isoDate,
      tanggal: isoDate,
      grab,
      bonus,
      total,
      gas,
      bensin,
      jumlah,
      ovoTf,
      selisih,
      keterangan: buktiTf,
      driverName,
    };
    record.status = deriveStatus(record);

    // Deduplicate overlapping dates between consecutive sheets:
    // prefer non-zero revenue row or row with richer data
    // Kunci unik = tanggal + nama driver (dua driver di tanggal sama tidak saling menimpa)
    const rowKey = `${isoDate}|${driverName.toLowerCase()}`;
    const existing = recordsMap.get(rowKey);
    if (!existing) {
      recordsMap.set(rowKey, record);
    } else if (existing.total === 0 && record.total > 0) {
      recordsMap.set(rowKey, record);
    } else if (existing.total === 0 && record.total === 0 && !existing.keterangan && record.keterangan) {
      recordsMap.set(rowKey, record);
    }
  }

  return Array.from(recordsMap.values()).sort((a, b) => a.tanggal.localeCompare(b.tanggal));
}

export function parseCsvText(csvText) {
  const wb = XLSX.read(csvText, { type: 'string' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: '' });
  return parseRowsMatrix(rows);
}

export async function parseUploadedFile(file) {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const allRows = [];
  for (const sheetName of wb.SheetNames) {
    const sheet = wb.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: '' });
    allRows.push(...rows);
  }
  return parseRowsMatrix(allRows);
}

export function exportRecordsToExcel(records, filename = 'rekap-setoran-driver.xlsx', driverNames = {}) {
  const data = records.map((r, idx) => ({
    No: idx + 1,
    Tanggal: r.tanggal,
    Grab: r.grab,
    'Maxim / Bonus / Offline': r.bonus,
    'Total Kotor': r.total,
    Gas: r.gas,
    Bensin: r.bensin,
    'Jumlah Bersih': r.jumlah,
    'Gaji Driver (40%)': Math.round(r.jumlah * 0.4),
    'Bagian Pemilik (60%)': Math.round(r.jumlah * 0.6),
    'Ovo TF': r.ovoTf,
    Selisih: r.selisih,
    Status: r.status,
    Keterangan: r.keterangan,
    Driver: driverNames[r.driverId] || '-', // di kolom terakhir agar posisi kolom lain tidak bergeser
  }));

  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Rekap Setoran');
  XLSX.writeFile(wb, filename);
}
