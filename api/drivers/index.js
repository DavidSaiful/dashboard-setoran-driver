import {
  getServiceClient,
  isOwnerRequest,
  readBody,
  sendJson,
  logSupabaseError,
  describeSupabaseError,
} from '../_lib/server.js';
import { cleanDriverFields, nameTaken, duplicateNameMessage } from '../_lib/drivers.js';

export default async function handler(req, res) {
  const { supabase, error: cfgError } = getServiceClient('drivers');
  if (!supabase) return sendJson(res, 500, { error: cfgError });
  const owner = isOwnerRequest(req);

  try {
    if (req.method === 'GET') {
      // Publik (form driver): hanya driver aktif, hanya id + nama.
      if (!owner) {
        const { data, error } = await supabase
          .from('drivers')
          .select('id,name')
          .eq('is_active', true)
          .order('name', { ascending: true });
        if (error) throw error;
        return sendJson(res, 200, { drivers: data || [] });
      }
      // Pemilik: semua kolom, filter ?active=true|false|all (default all).
      let q = supabase.from('drivers').select('*').order('name', { ascending: true });
      const active = String(req.query?.active ?? 'all');
      if (active === 'true') q = q.eq('is_active', true);
      else if (active === 'false') q = q.eq('is_active', false);
      const { data, error } = await q;
      if (error) throw error;
      return sendJson(res, 200, { drivers: data || [] });
    }

    if (req.method === 'POST') {
      if (!owner) return sendJson(res, 401, { error: 'Unauthorized. Khusus pemilik.' });
      const { out, errors } = cleanDriverFields(readBody(req), { requireName: true });
      if (errors.length) return sendJson(res, 400, { error: errors.join(' ') });
      const dup = await nameTaken(supabase, out.name);
      if (dup) {
        return sendJson(res, 409, { error: duplicateNameMessage(dup) });
      }
      const { data, error } = await supabase
        .from('drivers')
        .insert({ ...out, is_active: out.is_active ?? true })
        .select()
        .single();
      if (error) throw error;
      return sendJson(res, 201, { driver: data });
    }

    return sendJson(res, 405, { error: 'Method not allowed.' });
  } catch (err) {
    logSupabaseError('drivers', err);
    return sendJson(res, 500, { error: describeSupabaseError(err) });
  }
}
