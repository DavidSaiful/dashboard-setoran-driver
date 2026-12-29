// Klien untuk API server (driver & penyimpanan laporan).
// Pemilik mengirim PIN lewat header `x-owner-pin`, sama seperti /api/trips/*.
const OWNER_PIN = (import.meta.env.VITE_OWNER_PIN || '123456').trim();

async function call(path, { method = 'GET', body, owner = false } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (owner) headers['x-owner-pin'] = OWNER_PIN;

  let res;
  try {
    res = await fetch(path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    const e = new Error('Tidak dapat terhubung ke server. Periksa koneksi internet.');
    e.unavailable = true;
    throw e;
  }
  let json = null;
  try {
    json = await res.json();
  } catch {
    // respons bukan JSON (mis. API tidak tersedia di `vite dev`)
  }
  if (!res.ok || !json) {
    const e = new Error(json?.error || `Server tidak merespons dengan benar (HTTP ${res.status}).`);
    e.unavailable = !json; // API tidak ada (mis. `vite dev`) -> beda dengan error validasi server
    throw e;
  }
  return json;
}

/** Form driver (tanpa PIN): hanya driver aktif, hanya {id, name}. */
export async function fetchPublicDrivers() {
  const json = await call('/api/drivers');
  return json.drivers || [];
}

/** Pemilik: semua driver (aktif & nonaktif) dengan seluruh kolom. */
export async function fetchOwnerDrivers() {
  const json = await call('/api/drivers?active=all', { owner: true });
  return json.drivers || [];
}

export async function createDriver(fields) {
  const json = await call('/api/drivers', { method: 'POST', body: fields, owner: true });
  return json.driver;
}

export async function updateDriver(id, fields) {
  const json = await call(`/api/drivers/${encodeURIComponent(id)}`, { method: 'PATCH', body: fields, owner: true });
  return json.driver;
}

/** Simpan laporan lewat server. owner=true -> mode edit pemilik. Mengembalikan { record, replacedId }. */
export async function saveRecordViaApi(record, { owner = false } = {}) {
  return call('/api/records/save', { method: 'POST', body: { record }, owner });
}
