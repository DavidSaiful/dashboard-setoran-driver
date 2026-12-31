import { createClient } from '@supabase/supabase-js';
import { timingSafeEqual } from 'node:crypto';

// Folder "_lib" diawali underscore -> tidak dijadikan endpoint oleh Vercel.

/* ------------------------------------------------------------------ */
/* Konfigurasi Supabase (server only)                                  */
/* ------------------------------------------------------------------ */

/** Bersihkan nilai env hasil copy-paste: spasi/baris baru, tanda kutip, awalan `NAMA=`. */
function cleanEnv(raw, name) {
  if (raw === undefined || raw === null) return '';
  let v = String(raw).replace(/\s+/g, '');
  if (name && v.toUpperCase().startsWith(`${name.toUpperCase()}=`)) v = v.slice(name.length + 1);
  return v.replace(/^["'`]+|["'`]+$/g, '');
}

function decodeJwtPayload(token) {
  try {
    const part = token.split('.')[1];
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(Buffer.from(b64, 'base64').toString('utf8'));
  } catch {
    return null;
  }
}

/**
 * Baca & validasi env Supabase. Tidak pernah memuat isi kunci ke `info`/`error`.
 * return { ok, error, url, key, info }
 */
export function getSupabaseConfig() {
  const info = {
    hasUrl: false,
    urlSource: null,
    urlPrefix: null,
    urlHost: null,
    hasKey: false,
    keyKind: null,
    keyLength: 0,
    keyMatchesUrl: null,
  };
  const fail = (error) => ({ ok: false, error, url: null, key: null, info });

  // ---- URL: SUPABASE_URL (utama); VITE_SUPABASE_URL hanya cadangan (nilainya memang publik)
  let url = '';
  for (const name of ['SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL', 'VITE_SUPABASE_URL']) {
    const v = cleanEnv(process.env[name], name);
    if (v) {
      url = v;
      info.urlSource = name;
      break;
    }
  }
  info.hasUrl = Boolean(url);
  if (!url) {
    return fail('SUPABASE_URL belum diisi di Vercel (contoh: https://PROJECT_REF.supabase.co).');
  }
  info.urlPrefix = url.slice(0, 8);
  url = url.replace(/\/+$/, '').replace(/\/rest\/v1$/i, '').replace(/\/+$/, '');
  const isLocal = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(url);
  if (!/^https:\/\//i.test(url) && !isLocal) {
    return fail(`SUPABASE_URL harus diawali "https://" (terbaca awalan: "${info.urlPrefix}").`);
  }
  try {
    info.urlHost = new URL(url).host;
  } catch {
    return fail('SUPABASE_URL tidak valid (format URL rusak).');
  }

  // ---- Kunci: hanya SUPABASE_SERVICE_ROLE_KEY (tidak ada fallback ke kunci publik)
  const key = cleanEnv(process.env.SUPABASE_SERVICE_ROLE_KEY, 'SUPABASE_SERVICE_ROLE_KEY');
  info.hasKey = Boolean(key);
  info.keyLength = key.length;
  if (!key) {
    return fail('SUPABASE_SERVICE_ROLE_KEY belum diisi di Vercel (isi dengan kunci sb_secret_...).');
  }

  if (key.startsWith('sb_secret_')) {
    info.keyKind = 'sb_secret';
  } else if (key.startsWith('sb_publishable_')) {
    info.keyKind = 'sb_publishable';
    return fail('SUPABASE_SERVICE_ROLE_KEY berisi kunci PUBLISHABLE. Server butuh kunci SECRET (sb_secret_...).');
  } else if (key.startsWith('eyJ') && key.split('.').length === 3) {
    const payload = decodeJwtPayload(key);
    info.keyKind = `jwt:${payload?.role || 'unknown'}`;
    if (payload?.role !== 'service_role') {
      return fail('SUPABASE_SERVICE_ROLE_KEY berisi JWT dengan role bukan "service_role" (kemungkinan kunci anon).');
    }
    const ref = String(payload.ref || '');
    const hostRef = (info.urlHost || '').split('.')[0];
    if (ref && /\.supabase\.co$/i.test(info.urlHost || '')) {
      info.keyMatchesUrl = ref === hostRef;
      if (!info.keyMatchesUrl) {
        return fail('SUPABASE_SERVICE_ROLE_KEY milik proyek Supabase lain (tidak cocok dengan SUPABASE_URL).');
      }
    }
  } else {
    info.keyKind = 'unknown';
    return fail('Format SUPABASE_SERVICE_ROLE_KEY tidak dikenal. Harus diawali "sb_secret_" (atau JWT service_role lama). Kemungkinan terpotong/salah salin.');
  }

  return { ok: true, error: null, url, key, info };
}

let envLogged = false;
/** Log status env sekali per cold start. Hanya boolean/awalan; tidak pernah mencetak isi kunci. */
function logEnvOnce(info, ok) {
  if (envLogged) return;
  envLogged = true;
  console.log('[supabase-env]', { ok, ...info });
}

/**
 * Buat klien Supabase (service_role) — dipanggil DI DALAM handler, bukan di module scope.
 * supabase-js >= 2.x sudah mengirim sb_secret_ lewat header `apikey`; tidak perlu header manual.
 * return { supabase, error }
 */
export function getServiceClient(tag = 'api') {
  const cfg = getSupabaseConfig();
  logEnvOnce(cfg.info, cfg.ok);
  if (!cfg.ok) {
    console.error(`[${tag}] konfigurasi Supabase tidak valid: ${cfg.error}`);
    return { supabase: null, error: cfg.error };
  }
  const supabase = createClient(cfg.url, cfg.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return { supabase, error: null };
}

/** Catat error Supabase tanpa data sensitif (hanya code/status/message singkat). */
export function logSupabaseError(tag, err) {
  console.error(`[${tag}] supabase error`, {
    code: err?.code,
    status: err?.status,
    message: String(err?.message || err).slice(0, 200),
  });
}

/** Pesan yang ramah untuk error umum Supabase. */
export function describeSupabaseError(err) {
  const msg = String(err?.message || err || '');
  if (/invalid api key/i.test(msg)) {
    return 'Supabase menolak SUPABASE_SERVICE_ROLE_KEY (Invalid API key). Periksa kunci di Vercel, lalu redeploy. Detail: buka /api/health.';
  }
  if (/forbidden use of secret api key/i.test(msg)) {
    return 'Kunci secret terdeteksi dipakai dari browser. Pastikan hanya dipakai di server (api/), bukan di variabel VITE_*.';
  }
  return msg || 'Terjadi kesalahan server.';
}

/* ------------------------------------------------------------------ */
/* Utilitas umum                                                       */
/* ------------------------------------------------------------------ */

/** Pemilik berdasarkan PIN di header x-owner-pin (OWNER_PIN, atau VITE_OWNER_PIN, atau bawaan). */
export function getOwnerPinInfo() {
  const fromOwner = (process.env.OWNER_PIN || '').trim();
  const fromVite = (process.env.VITE_OWNER_PIN || '').trim();
  return {
    pin: fromOwner || fromVite || '123456',
    source: fromOwner ? 'OWNER_PIN' : fromVite ? 'VITE_OWNER_PIN' : 'default',
    ownerPinSet: Boolean(fromOwner),
    viteOwnerPinSet: Boolean(fromVite),
    pinsMatch: fromOwner && fromVite ? fromOwner === fromVite : null,
  };
}

export function isOwnerRequest(req) {
  const ownerPin = getOwnerPinInfo().pin;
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
