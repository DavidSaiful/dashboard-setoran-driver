import {
  getServiceClient,
  isOwnerRequest,
  readBody,
  sendJson,
  logSupabaseError,
  describeSupabaseError,
} from '../_lib/server.js';

export default async function handler(req, res) {
  if (!isOwnerRequest(req)) {
    return sendJson(res, 401, { error: 'Unauthorized. Khusus pemilik.' });
  }

  const { supabase, error: cfgError } = getServiceClient('trips/manage');
  if (!supabase) {
    return sendJson(res, 500, { error: cfgError });
  }

  if (req.method === 'GET') {
    const { data, error } = await supabase
      .from('driver_trips')
      .select('*')
      .order('trip_date', { ascending: false });
    if (error) {
      logSupabaseError('trips/manage', error);
      return sendJson(res, 500, { error: describeSupabaseError(error) });
    }
    return sendJson(res, 200, { trips: data || [] });
  }

  if (req.method === 'PATCH') {
    const body = readBody(req);
    if (!body?.id) return sendJson(res, 400, { error: 'id wajib diisi.' });
    const status = body.status === 'verified' ? 'verified' : 'draft';
    const { data, error } = await supabase
      .from('driver_trips')
      .update({ status })
      .eq('id', body.id)
      .select()
      .single();
    if (error) {
      logSupabaseError('trips/manage', error);
      return sendJson(res, 500, { error: describeSupabaseError(error) });
    }
    return sendJson(res, 200, { trip: data });
  }

  if (req.method === 'DELETE') {
    const id = req.query?.id;
    if (!id) return sendJson(res, 400, { error: 'id wajib diisi.' });
    const { error } = await supabase.from('driver_trips').delete().eq('id', id);
    if (error) {
      logSupabaseError('trips/manage', error);
      return sendJson(res, 500, { error: describeSupabaseError(error) });
    }
    return sendJson(res, 200, { ok: true });
  }

  return sendJson(res, 405, { error: 'Method not allowed.' });
}
