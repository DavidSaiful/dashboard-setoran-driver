import { createClient } from '@supabase/supabase-js';
import { timingSafeEqual } from 'node:crypto';

// Folder "_lib" diawali underscore -> tidak dijadikan endpoint oleh Vercel.

/** Klien Supabase dengan service_role. WAJIB ada; tidak jatuh ke anon key. */
export function getServiceSupabase() {
  const url =
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

export function isOwnerRequest(req) {
  const ownerPin = (process.env.OWNER_PIN || process.env.VITE_OWNER_PIN || '123456').trim();
  const reqPin = String(req.headers['x-owner-pin'] || '').trim();
  const a = Buffer.from(reqPin);
  const b = Buffer.from(ownerPin);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function readBody(req) {
  const b = req.body;
  if (!b) return {};
  if (typeof b === 'string') {
    try {
      return JSON.parse(b);
    } catch {
      return {};
    }
  }
  return b;
}

export function sendJson(res, status, payload) {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(status).json(payload);
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v) => typeof v === 'string' && UUID_RE.test(v);

export function isValidIsoDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** Escape karakter wildcard LIKE agar pencocokan nama bersifat harfiah. */
export const escapeLike = (s) => String(s).replace(/[\\%_]/g, (c) => `\\${c}`);

/** Format id baru daily_records. Harus sama dengan src/utils/recordIds.js */
export const makeRecordId = (tanggal, driverId) => `${tanggal}__${driverId || 'none'}`;
