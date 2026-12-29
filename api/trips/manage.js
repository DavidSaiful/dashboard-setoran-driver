import { createClient } from '@supabase/supabase-js';

function getServerSupabase() {
  const url =
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY;

  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

export default async function handler(req, res) {
  const ownerPin = (process.env.OWNER_PIN || process.env.VITE_OWNER_PIN || '123456').trim();
  const reqPin = String(req.headers['x-owner-pin'] || '').trim();
  if (reqPin !== ownerPin) {
    return res.status(401).json({ error: 'Unauthorized. Khusus pemilik.' });
  }

  const supabase = getServerSupabase();
  if (!supabase) {
    return res.status(500).json({ error: 'Konfigurasi Supabase di server belum lengkap.' });
  }

  if (req.method === 'GET') {
    const { data, error } = await supabase
      .from('driver_trips')
      .select('*')
      .order('trip_date', { ascending: false });
    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ trips: data || [] });
  }

  if (req.method === 'PATCH') {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    if (!body?.id) return res.status(400).json({ error: 'id wajib diisi.' });
    const status = body.status === 'verified' ? 'verified' : 'draft';
    const { data, error } = await supabase
      .from('driver_trips')
      .update({ status })
      .eq('id', body.id)
      .select()
      .single();
    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ trip: data });
  }

  if (req.method === 'DELETE') {
    const id = req.query?.id;
    if (!id) return res.status(400).json({ error: 'id wajib diisi.' });
    const { error } = await supabase.from('driver_trips').delete().eq('id', id);
    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ ok: true });
  }

  return res.status(405).json({ error: 'Method not allowed.' });
}
