import { escapeLike } from './server.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function cleanDriverFields(body, { requireName }) {
  const out = {};
  const errors = [];

  if (body.name !== undefined || requireName) {
    const name = String(body.name ?? '').trim().replace(/\s+/g, ' ');
    if (!name) errors.push('Nama driver wajib diisi.');
    else if (name.length > 100) errors.push('Nama maksimal 100 karakter.');
    else out.name = name;
  }
  for (const [key, max, label] of [
    ['phone', 30, 'No. HP'],
    ['vehicle_plate', 20, 'Plat kendaraan'],
    ['email', 120, 'Email'],
  ]) {
    if (body[key] === undefined) continue;
    const v = String(body[key] ?? '').trim();
    if (!v) out[key] = null;
    else if (v.length > max) errors.push(`${label} maksimal ${max} karakter.`);
    else out[key] = key === 'vehicle_plate' ? v.toUpperCase() : v;
  }
  if (out.email && !EMAIL_RE.test(out.email)) errors.push('Format email tidak valid.');
  if (body.is_active !== undefined) {
    if (typeof body.is_active !== 'boolean') errors.push('is_active harus true atau false.');
    else out.is_active = body.is_active;
  }
  return { out, errors };
}

export async function nameTaken(supabase, name, exceptId = null) {
  let q = supabase.from('drivers').select('id,name,is_active').ilike('name', escapeLike(name)).limit(1);
  if (exceptId) q = q.neq('id', exceptId);
  const { data, error } = await q;
  if (error) throw error;
  return data?.[0] || null;
}

export function duplicateNameMessage(existing) {
  if (!existing) return '';
  if (existing.is_active === false) {
    return `Driver bernama "${existing.name}" sudah ada dengan status Nonaktif. Silakan aktifkan kembali di daftar driver.`;
  }
  return `Driver bernama "${existing.name}" sudah ada.`;
}
