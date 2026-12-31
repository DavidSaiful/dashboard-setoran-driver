import {
  getServiceClient,
  isOwnerRequest,
  readBody,
  sendJson,
  isUuid,
  logSupabaseError,
  describeSupabaseError,
} from '../_lib/server.js';
import { cleanDriverFields, nameTaken, duplicateNameMessage } from '../_lib/drivers.js';

// PATCH /api/drivers/:id  -> edit data atau aktif/nonaktif. Tidak ada hard delete.
export default async function handler(req, res) {
  if (req.method !== 'PATCH') return sendJson(res, 405, { error: 'Method not allowed.' });
  if (!isOwnerRequest(req)) return sendJson(res, 401, { error: 'Unauthorized. Khusus pemilik.' });

  const { supabase, error: cfgError } = getServiceClient('drivers/id');
  if (!supabase) return sendJson(res, 500, { error: cfgError });

  const id = String(req.query?.id || '');
  if (!isUuid(id)) return sendJson(res, 400, { error: 'ID driver tidak valid.' });

  const { out, errors } = cleanDriverFields(readBody(req), { requireName: false });
  if (errors.length) return sendJson(res, 400, { error: errors.join(' ') });
  if (Object.keys(out).length === 0) return sendJson(res, 400, { error: 'Tidak ada data yang diubah.' });

  try {
    if (out.name) {
      const dup = await nameTaken(supabase, out.name, id);
      if (dup) {
        return sendJson(res, 409, { error: duplicateNameMessage(dup) });
      }
    }
    const { data, error } = await supabase
      .from('drivers')
      .update(out)
      .eq('id', id)
      .select()
      .maybeSingle();
    if (error) throw error;
    if (!data) return sendJson(res, 404, { error: 'Driver tidak ditemukan.' });
    return sendJson(res, 200, { driver: data });
  } catch (err) {
    logSupabaseError('drivers/id', err);
    return sendJson(res, 500, { error: describeSupabaseError(err) });
  }
}
