import { createClient } from '@supabase/supabase-js';

function getTodayWib() {
  const now = new Date();
  const wib = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return wib.toISOString().slice(0, 10);
}

export default async function handler(req, res) {
  const url =
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY;

  if (!url || !key) {
    return res.status(500).json({ error: 'Konfigurasi Supabase belum diset.' });
  }

  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const today = getTodayWib();

  const [{ data: trips }, { data: records }] = await Promise.all([
    supabase.from('driver_trips').select('*').eq('trip_date', today),
    supabase.from('daily_records').select('*').eq('tanggal', today),
  ]);

  const tripList = trips || [];
  const recordList = records || [];
  const totalTrips = tripList.length;
  const totalDistanceKm = tripList.reduce((s, t) => s + (Number(t.distance_km) || 0), 0);
  const totalSetoran = recordList.reduce((s, r) => s + (Number(r.jumlah) || 0), 0);
  const hasTripData = totalTrips > 0;
  const hasSetoranData = recordList.some((r) => Number(r.total) > 0);

  const appUrl = process.env.APP_URL || 'https://dashboard-setoran-driver.vercel.app';
  const html = `
    <h2>Ringkasan Harian Driver (${today})</h2>
    <ul>
      <li><strong>Total Perjalanan Tercatat:</strong> ${totalTrips}</li>
      <li><strong>Total Jarak Tempuh:</strong> ${totalDistanceKm.toFixed(1)} km</li>
      <li><strong>Total Setoran Bersih:</strong> Rp ${totalSetoran.toLocaleString('id-ID')}</li>
      <li><strong>Status Data Hari Ini:</strong> ${
        !hasTripData && !hasSetoranData
          ? 'Belum ada data perjalanan & setoran'
          : !hasTripData
          ? 'Setoran ada, riwayat perjalanan belum diimpor'
          : 'Lengkap'
      }</li>
    </ul>
    <p><a href="${appUrl}/riwayat-perjalanan">Buka Halaman Riwayat Perjalanan &rarr;</a></p>
  `;

  // Kirim email jika RESEND_API_KEY & OWNER_EMAIL sudah dikonfigurasi di Vercel
  const resendKey = process.env.RESEND_API_KEY;
  const ownerEmail = process.env.OWNER_EMAIL;
  let emailSent = false;

  if (resendKey && ownerEmail) {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'Dashboard Driver <onboarding@resend.dev>',
        to: [ownerEmail],
        subject: `Ringkasan Perjalanan & Setoran Driver - ${today}`,
        html,
      }),
    });
    emailSent = resp.ok;
  }

  return res.status(200).json({
    ok: true,
    date: today,
    totalTrips,
    totalDistanceKm: Number(totalDistanceKm.toFixed(1)),
    totalSetoran,
    emailSent,
  });
}
