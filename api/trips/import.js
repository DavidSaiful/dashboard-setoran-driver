import {
  getServiceClient,
  isOwnerRequest,
  readBody,
  sendJson,
  logSupabaseError,
  describeSupabaseError,
} from '../_lib/server.js';

const VALID_SOURCES = new Set(['family_link', 'maps_timeline', 'manual']);

function validateTripItem(item, index) {
  if (!item || typeof item !== 'object') {
    return `Baris ${index + 1}: harus berupa objek JSON.`;
  }
  if (!item.trip_date || !/^\d{4}-\d{2}-\d{2}$/.test(String(item.trip_date))) {
    return `Baris ${index + 1}: trip_date wajib berformat YYYY-MM-DD.`;
  }
  if (item.source && !VALID_SOURCES.has(item.source)) {
    return `Baris ${index + 1}: source harus salah satu dari family_link, maps_timeline, atau manual.`;
  }
  if (item.distance_km !== undefined && item.distance_km !== null && !Number.isFinite(Number(item.distance_km))) {
    return `Baris ${index + 1}: distance_km harus berupa angka.`;
  }
  return null;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method not allowed. Gunakan POST.' });
  }

  if (!isOwnerRequest(req)) {
    return sendJson(res, 401, { error: 'Unauthorized. PIN pemilik tidak valid.' });
  }

  const body = readBody(req);
  const items = Array.isArray(body) ? body : body?.trips;
  if (!Array.isArray(items) || items.length === 0) {
    return sendJson(res, 400, { error: 'Body harus berupa array JSON riwayat perjalanan.' });
  }

  const errors = [];
  for (let i = 0; i < items.length; i++) {
    const err = validateTripItem(items[i], i);
    if (err) errors.push(err);
  }
  if (errors.length > 0) {
    return sendJson(res, 400, { error: 'Validasi skema gagal.', details: errors });
  }

  const { supabase, error: cfgError } = getServiceClient('trips/import');
  if (!supabase) {
    return sendJson(res, 500, { error: cfgError });
  }

  const rows = items.map((item) => ({
    driver_id: String(item.driver_id || 'driver-utama'),
    driver_name: String(item.driver_name || 'Pak Anang'),
    trip_date: String(item.trip_date),
    start_time: item.start_time || null,
    end_time: item.end_time || null,
    start_location: item.start_location || null,
    end_location: item.end_location || null,
    distance_km: item.distance_km !== undefined && item.distance_km !== null ? Number(item.distance_km) : null,
    route_summary: item.route_summary || null,
    source: item.source || 'maps_timeline',
    raw_location_link: item.raw_location_link || null,
    setoran_amount: item.setoran_amount !== undefined && item.setoran_amount !== null ? Number(item.setoran_amount) : null,
    status: 'draft', // Default wajib draft
    trip_count: Number(item.trip_count) || 1,
    locations: Array.isArray(item.locations) ? item.locations : [],
    notes: String(item.notes || ''),
  }));

  const { data, error } = await supabase
    .from('driver_trips')
    .insert(rows)
    .select();

  if (error) {
    logSupabaseError('trips/import', error);
    return sendJson(res, 500, { error: describeSupabaseError(error) });
  }

  return sendJson(res, 200, {
    ok: true,
    imported: data?.length || rows.length,
    trips: data || [],
  });
}
