import {
  getServiceSupabase,
  isOwnerRequest,
  readBody,
  sendJson,
  isUuid,
  isValidIsoDate,
  makeRecordId,
} from '../_lib/server.js';

const STATUSES = new Set(['Lunas', 'Selisih', 'Tidak Setor', 'Libur']);
const MAX_IMG = 1_500_000; // karakter data-URL per gambar
const MAX_MONEY = 1_000_000_000;

function num(v) {
  if (v === undefined || v === null || v === '') return 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
}

function cleanImage(v, label, errors) {
  const s = typeof v === 'string' ? v : '';
  if (!s) return '';
  if (!(s.startsWith('data:image/') || /^https?:\/\//.test(s))) {
    errors.push(`${label} bukan gambar yang valid.`);
    return '';
  }
  if (s.length > MAX_IMG) errors.push(`${label} terlalu besar (maks ~1,1 MB).`);
  return s;
}

/**
 * POST /api/records/save
 * body: { record: { id?, tanggal, grab, bonus, gas, bensin, ovoTf, keterangan, status,
 *                   screenshotApp, buktiTfImg, driverId } }
 *
 * - Tanpa PIN  : mode form driver. driverId wajib & harus driver AKTIF.
 *                Hanya menulis baris milik (tanggal, driver) tsb.
 * - Dengan PIN : mode pemilik (edit). driverId boleh kosong (tampil "-").
 *
 * id baris ditentukan server: baris yang sudah ada untuk (tanggal, driver) dipakai ulang
 * (termasuk baris lama berformat id = tanggal); jika belum ada -> `tanggal__driverId`.
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed. Gunakan POST.' });

  const supabase = getServiceSupabase();
  if (!supabase) {
    return sendJson(res, 500, {
      error: 'Server belum dikonfigurasi: SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY belum diisi di Vercel.',
    });
  }
  const owner = isOwnerRequest(req);
  const r = readBody(req)?.record;
  if (!r || typeof r !== 'object') return sendJson(res, 400, { error: 'Data laporan tidak ditemukan.' });

  // ---------- Validasi ----------
  const errors = [];
  if (!isValidIsoDate(r.tanggal)) errors.push('Tanggal tidak valid (format YYYY-MM-DD).');

  const grab = num(r.grab);
  const bonus = num(r.bonus);
  const gas = num(r.gas);
  const bensin = num(r.bensin);
  const ovoTf = num(r.ovoTf);
  for (const [label, v] of [['Grab', grab], ['Bonus', bonus], ['Gas', gas], ['Bensin', bensin], ['Ovo TF', ovoTf]]) {
    if (Number.isNaN(v) || v < 0 || v > MAX_MONEY) errors.push(`${label} harus berupa angka 0 atau lebih.`);
  }

  const driverId = r.driverId ? String(r.driverId) : null;
  if (driverId && !isUuid(driverId)) errors.push('Driver tidak valid.');
  if (!driverId && !owner) errors.push('Driver wajib dipilih.');

  const keterangan = String(r.keterangan ?? '').trim().slice(0, 500);
  const screenshotApp = cleanImage(r.screenshotApp, 'Screenshot aplikasi', errors);
  const buktiTfImg = cleanImage(r.buktiTfImg, 'Bukti transfer', errors);
  if (errors.length) return sendJson(res, 400, { error: errors.join(' ') });

  // Dihitung ulang di server (rumus sama dengan form)
  const total = grab + bonus;
  const jumlah = Math.max(0, total - gas - bensin);
  const selisih = ovoTf - jumlah;
  const status = STATUSES.has(r.status) ? r.status : selisih !== 0 ? 'Selisih' : 'Lunas';

  try {
    // ---------- Driver ----------
    if (driverId) {
      const { data: drv, error } = await supabase
        .from('drivers')
        .select('id,is_active')
        .eq('id', driverId)
        .maybeSingle();
      if (error) throw error;
      if (!drv) return sendJson(res, 400, { error: 'Driver tidak ditemukan.' });
      if (!drv.is_active && !owner) {
        return sendJson(res, 400, { error: 'Driver ini sudah nonaktif. Pilih driver lain.' });
      }
    }

    // ---------- Tentukan id baris ----------
    const findByKey = async () => {
      let q = supabase.from('daily_records').select('id').eq('tanggal', r.tanggal).limit(1);
      q = driverId ? q.eq('driver_id', driverId) : q.is('driver_id', null);
      const { data, error } = await q;
      if (error) throw error;
      return data?.[0]?.id || null;
    };

    let targetId = null;
    let replacedId = null;
    const editId = owner && r.id ? String(r.id) : null;

    if (editId) {
      const { data: old, error } = await supabase
        .from('daily_records')
        .select('id,tanggal,driver_id')
        .eq('id', editId)
        .maybeSingle();
      if (error) throw error;
      if (old) {
        if (old.tanggal === r.tanggal && (old.driver_id || null) === driverId) {
          targetId = old.id; // edit biasa
        } else {
          // tanggal / driver diubah -> pindahkan; tolak jika tujuan sudah terisi
          const existing = await findByKey();
          if (existing) {
            return sendJson(res, 409, {
              error: 'Sudah ada data untuk driver dan tanggal tersebut. Edit data yang itu, atau hapus dulu.',
            });
          }
          targetId = makeRecordId(r.tanggal, driverId);
          replacedId = old.id;
        }
      }
    }
    if (!targetId) targetId = (await findByKey()) || makeRecordId(r.tanggal, driverId);

    // ---------- Simpan ----------
    const row = {
      id: targetId,
      tanggal: r.tanggal,
      grab,
      bonus,
      total,
      gas,
      bensin,
      jumlah,
      ovo_tf: ovoTf,
      selisih,
      status,
      keterangan,
      screenshot_app: screenshotApp,
      bukti_tf_img: buktiTfImg,
      driver_id: driverId,
      updated_at: new Date().toISOString(),
    };
    const { data: saved, error: upErr } = await supabase
      .from('daily_records')
      .upsert(row, { onConflict: 'id' })
      .select()
      .single();
    if (upErr) throw upErr;

    if (replacedId && replacedId !== targetId) {
      const { error: delErr } = await supabase.from('daily_records').delete().eq('id', replacedId);
      if (delErr) throw delErr;
    }

    return sendJson(res, 200, { record: saved, replacedId });
  } catch (err) {
    return sendJson(res, 500, { error: err.message || 'Terjadi kesalahan server.' });
  }
}
