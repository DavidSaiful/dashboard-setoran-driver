import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || '';

// Pengaman: kunci SECRET tidak boleh ada di browser. Variabel VITE_* tertanam di JavaScript publik.
function detectBrowserKeyProblem(key) {
  if (!key) return '';
  const msg =
    'VITE_SUPABASE_ANON_KEY berisi kunci RAHASIA (secret/service_role). Ganti dengan kunci publishable ' +
    '(sb_publishable_...) lalu ROTATE kunci rahasia di Supabase, dan redeploy.';
  if (key.startsWith('sb_secret_')) return msg;
  if (key.startsWith('eyJ') && key.split('.').length === 3) {
    try {
      const b64 = key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      if (JSON.parse(atob(b64)).role === 'service_role') return msg;
    } catch {
      // bukan JWT yang bisa dibaca -> biarkan server Supabase yang menilai
    }
  }
  return '';
}

export const supabaseKeyProblem = detectBrowserKeyProblem(supabaseAnonKey);
if (supabaseKeyProblem) console.error(`[supabase] ${supabaseKeyProblem}`);

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

// Jika kunci salah, klien browser TIDAK dibuat (kunci rahasia tidak boleh dikirim dari browser).
// Penyimpanan setoran tetap aman karena lewat API server (/api/records/save).
export const supabase =
  isSupabaseConfigured && !supabaseKeyProblem
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

export function recordToDb(r) {
  return {
    id: r.id || r.tanggal,
    tanggal: r.tanggal,
    grab: Number(r.grab) || 0,
    bonus: Number(r.bonus) || 0,
    total: Number(r.total) || 0,
    gas: Number(r.gas) || 0,
    bensin: Number(r.bensin) || 0,
    jumlah: Number(r.jumlah) || 0,
    ovo_tf: Number(r.ovoTf) || 0,
    selisih: Number(r.selisih) || 0,
    status: r.status || 'Lunas',
    keterangan: r.keterangan || '',
    screenshot_app: r.screenshotApp || '',
    bukti_tf_img: r.buktiTfImg || '',
    // driver_id hanya dikirim jika diketahui; jika undefined, kolom di database tidak ditimpa
    ...(r.driverId !== undefined ? { driver_id: r.driverId || null } : {}),
    updated_at: new Date().toISOString(),
  };
}

export function dbToRecord(row) {
  return {
    id: row.id || row.tanggal,
    tanggal: row.tanggal,
    grab: Number(row.grab) || 0,
    bonus: Number(row.bonus) || 0,
    total: Number(row.total) || 0,
    gas: Number(row.gas) || 0,
    bensin: Number(row.bensin) || 0,
    jumlah: Number(row.jumlah) || 0,
    ovoTf: Number(row.ovo_tf) || 0,
    selisih: Number(row.selisih) || 0,
    status: row.status || 'Lunas',
    keterangan: row.keterangan || '',
    screenshotApp: row.screenshot_app || '',
    buktiTfImg: row.bukti_tf_img || '',
    driverId: row.driver_id || null,
  };
}

export function debtToDb(d) {
  return {
    id: d.id,
    nama: d.nama,
    tanggal: d.tanggal,
    total_utang: Number(d.totalUtang) || 0,
    sudah_bayar: Number(d.sudahBayar) || 0,
    kategori: d.kategori || 'Kasbon',
    catatan: d.catatan || '',
    updated_at: new Date().toISOString(),
  };
}

export function dbToDebt(row) {
  return {
    id: row.id,
    nama: row.nama,
    tanggal: row.tanggal,
    totalUtang: Number(row.total_utang) || 0,
    sudahBayar: Number(row.sudah_bayar) || 0,
    kategori: row.kategori || 'Kasbon',
    catatan: row.catatan || '',
  };
}

export function expenseToDb(e) {
  return {
    id: e.id,
    tanggal: e.tanggal,
    kategori: e.kategori || 'Ganti Oli',
    nama: e.nama,
    nominal: Number(e.nominal) || 0,
    catatan: e.catatan || '',
    updated_at: new Date().toISOString(),
  };
}

export function dbToExpense(row) {
  return {
    id: row.id,
    tanggal: row.tanggal,
    kategori: row.kategori || 'Ganti Oli',
    nama: row.nama,
    nominal: Number(row.nominal) || 0,
    catatan: row.catatan || '',
  };
}

function timeToTimestamptz(dateStr, hhmm) {
  if (!dateStr || !hhmm) return null;
  if (hhmm.includes('T')) return hhmm;
  return `${dateStr}T${hhmm}:00+07:00`;
}

function timestamptzToHhmm(ts) {
  if (!ts) return '';
  if (/^\d{2}:\d{2}$/.test(ts)) return ts;
  const dt = new Date(ts);
  if (Number.isNaN(dt.getTime())) return '';
  return `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
}

function isUuid(str) {
  return typeof str === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);
}

function normalizeTripSource(sumber) {
  if (sumber === 'family_link' || sumber === 'maps_timeline' || sumber === 'manual') {
    return sumber;
  }
  const lower = String(sumber || '').toLowerCase();
  if (lower.includes('family')) return 'family_link';
  if (lower.includes('manual')) return 'manual';
  return 'maps_timeline';
}

export function tripToDb(t) {
  const row = {
    driver_id: t.driverId || 'driver-utama',
    driver_name: t.driverName || 'Pak Anang',
    trip_date: t.tanggal,
    start_time: timeToTimestamptz(t.tanggal, t.jamMulai),
    end_time: timeToTimestamptz(t.tanggal, t.jamSelesai),
    start_location: t.startLocation || null,
    end_location: t.endLocation || null,
    distance_km: t.jarakKm !== undefined && t.jarakKm !== '' ? Number(t.jarakKm) : null,
    route_summary: t.routeSummary || null,
    source: normalizeTripSource(t.sumber),
    raw_location_link: t.liveShareUrl || null,
    setoran_amount: t.setoranAmount !== undefined && t.setoranAmount !== '' && t.setoranAmount !== null ? Number(t.setoranAmount) : null,
    status: t.status === 'verified' ? 'verified' : 'draft',
    trip_count: Number(t.jumlahPerjalanan) || 0,
    locations: Array.isArray(t.titikLokasi) ? t.titikLokasi : [],
    notes: t.catatan || '',
  };
  if (isUuid(t.id)) {
    row.id = t.id;
  }
  return row;
}

export function dbToTrip(row) {
  return {
    id: row.id,
    driverId: row.driver_id || 'driver-utama',
    driverName: row.driver_name || 'Pak Anang',
    tanggal: row.trip_date,
    jamMulai: timestamptzToHhmm(row.start_time),
    jamSelesai: timestamptzToHhmm(row.end_time),
    startLocation: row.start_location || '',
    endLocation: row.end_location || '',
    jarakKm: Number(row.distance_km) || 0,
    routeSummary: row.route_summary || '',
    sumber: row.source || 'maps_timeline',
    setoranAmount: row.setoran_amount !== null && row.setoran_amount !== undefined ? Number(row.setoran_amount) : null,
    status: row.status || 'draft',
    jumlahPerjalanan: Number(row.trip_count) || 0,
    titikLokasi: Array.isArray(row.locations) ? row.locations : [],
    liveShareUrl: row.raw_location_link || '',
    catatan: row.notes || '',
    createdAt: row.created_at || '',
  };
}

export async function fetchAllRecords() {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('daily_records')
    .select('*')
    .order('tanggal', { ascending: true });
  if (error) throw error;
  return (data || []).map(dbToRecord);
}

export async function upsertRecord(record) {
  if (!supabase) return;
  const { error } = await supabase
    .from('daily_records')
    .upsert(recordToDb(record), { onConflict: 'id' });
  if (error) throw error;
}

export async function upsertRecordsBulk(records) {
  if (!supabase || !records.length) return;
  const chunkSize = 100;
  for (let i = 0; i < records.length; i += chunkSize) {
    const chunk = records.slice(i, i + chunkSize).map(recordToDb);
    const { error } = await supabase
      .from('daily_records')
      .upsert(chunk, { onConflict: 'id' });
    if (error) throw error;
  }
}

export async function replaceAllRecordsCloud(records) {
  if (!supabase) return;
  const { error: delError } = await supabase
    .from('daily_records')
    .delete()
    .neq('id', '');
  if (delError) throw delError;
  await upsertRecordsBulk(records);
}

export async function deleteRecordById(id) {
  if (supabaseKeyProblem) throw new Error(supabaseKeyProblem);
  if (!supabase) return;
  const { error } = await supabase.from('daily_records').delete().eq('id', id);
  if (error) throw error;
}

export async function fetchAllDebts() {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('debts')
    .select('*')
    .order('tanggal', { ascending: false });
  if (error) throw error;
  return (data || []).map(dbToDebt);
}

export async function syncDebtsCloud(debts) {
  if (!supabase) return;
  const { error: delError } = await supabase.from('debts').delete().neq('id', '');
  if (delError) throw delError;
  if (debts.length > 0) {
    const { error } = await supabase.from('debts').upsert(debts.map(debtToDb), {
      onConflict: 'id',
    });
    if (error) throw error;
  }
}

export async function fetchAllExpenses() {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('expenses')
    .select('*')
    .order('tanggal', { ascending: false });
  if (error) throw error;
  return (data || []).map(dbToExpense);
}

export async function upsertExpenseCloud(expense) {
  if (!supabase) return;
  const { error } = await supabase
    .from('expenses')
    .upsert(expenseToDb(expense), { onConflict: 'id' });
  if (error) throw error;
}

export async function deleteExpenseCloud(id) {
  if (!supabase) return;
  const { error } = await supabase.from('expenses').delete().eq('id', id);
  if (error) throw error;
}

export async function fetchAllTrips() {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('driver_trips')
    .select('*')
    .order('trip_date', { ascending: false });
  if (error) throw error;
  return (data || []).map(dbToTrip);
}

export async function upsertTripCloud(trip) {
  if (!supabase) return null;
  const payload = tripToDb(trip);
  if (payload.id) {
    const { data, error } = await supabase
      .from('driver_trips')
      .upsert(payload, { onConflict: 'id' })
      .select()
      .single();
    if (error) throw error;
    return data ? dbToTrip(data) : trip;
  }
  const { data, error } = await supabase
    .from('driver_trips')
    .insert(payload)
    .select()
    .single();
  if (error) throw error;
  return data ? dbToTrip(data) : trip;
}

export async function upsertTripsBulkCloud(trips) {
  if (!supabase || !trips.length) return [];
  const saved = [];
  const chunkSize = 50;
  for (let i = 0; i < trips.length; i += chunkSize) {
    const chunk = trips.slice(i, i + chunkSize).map(tripToDb);
    const { data, error } = await supabase
      .from('driver_trips')
      .insert(chunk)
      .select();
    if (error) throw error;
    if (data) saved.push(...data.map(dbToTrip));
  }
  return saved;
}

export async function deleteTripCloud(id) {
  if (!supabase || !isUuid(id)) return;
  const { error } = await supabase.from('driver_trips').delete().eq('id', id);
  if (error) throw error;
}
