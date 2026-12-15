import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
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
