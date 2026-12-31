import {
  getSupabaseConfig,
  getServiceClient,
  getOwnerPinInfo,
  isOwnerRequest,
  sendJson,
} from './_lib/server.js';

/**
 * GET /api/health  (header: x-owner-pin)
 * Diagnosa konfigurasi server. HANYA mengembalikan status (ada/tidak, jenis & awalan),
 * tidak pernah isi kunci atau PIN. Boleh dihapus setelah konfigurasi beres.
 */
export default async function handler(req, res) {
  if (req.method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed.' });
  if (!isOwnerRequest(req)) return sendJson(res, 401, { error: 'Unauthorized. Khusus pemilik.' });

  const cfg = getSupabaseConfig();
  const pin = getOwnerPinInfo();
  const out = {
    ok: cfg.ok,
    error: cfg.error,
    env: {
      ...cfg.info, // hasUrl, urlSource, urlPrefix, urlHost, hasKey, keyKind, keyLength, keyMatchesUrl
      pinSource: pin.source,
      ownerPinSet: pin.ownerPinSet,
      viteOwnerPinSet: pin.viteOwnerPinSet,
      ownerPinMatchesVite: pin.pinsMatch,
      usesDefaultPin: pin.source === 'default',
      vercelEnv: process.env.VERCEL_ENV || null,
    },
    probes: [],
  };

  const warnings = [];
  if (pin.source === 'default') warnings.push('PIN pemilik masih bawaan (123456). Isi OWNER_PIN dan VITE_OWNER_PIN.');
  if (pin.pinsMatch === false) warnings.push('OWNER_PIN berbeda dengan VITE_OWNER_PIN: dashboard akan ditolak (401) oleh API.');
  if (pin.ownerPinSet && !pin.viteOwnerPinSet) warnings.push('VITE_OWNER_PIN belum diisi: browser memakai PIN bawaan 123456, bukan OWNER_PIN.');
  if (warnings.length) out.warnings = warnings;

  // Uji nyata: satu query ringan per tabel dengan klien yang sama seperti endpoint lain.
  if (cfg.ok) {
    const { supabase } = getServiceClient('health');
    for (const table of ['drivers', 'daily_records']) {
      try {
        const { error, status } = await supabase.from(table).select('id').limit(1);
        out.probes.push({
          table,
          ok: !error,
          status,
          code: error?.code || null,
          message: error ? String(error.message).slice(0, 200) : null,
        });
      } catch (err) {
        out.probes.push({ table, ok: false, status: null, code: null, message: String(err?.name || 'Error') });
      }
    }
    if (out.probes.some((p) => !p.ok)) out.ok = false;
  }

  return sendJson(res, out.ok ? 200 : 503, out);
}
