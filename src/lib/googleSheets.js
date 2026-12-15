export const GOOGLE_SHEET_VIEW_URL =
  import.meta.env.VITE_GSHEET_VIEW_URL?.trim() ||
  'https://docs.google.com/spreadsheets/d/1rLcNSQQ9QD9qd6LvZK9TOFWvemiMC5bO/edit?usp=drivesdk';

const WEBHOOK_URL = import.meta.env.VITE_GSHEET_WEBHOOK_URL?.trim() || '';

export const isGoogleSheetWebhookConfigured = Boolean(WEBHOOK_URL);

/**
 * Send a submitted driver record to Google Sheets via Google Apps Script Web App.
 * Uses no-cors POST so it works cleanly from Vercel without CORS blocks.
 */
export async function syncRecordToGoogleSheet(record) {
  if (!WEBHOOK_URL) return false;
  try {
    await fetch(WEBHOOK_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        tanggal: record.tanggal,
        grab: Number(record.grab) || 0,
        bonus: Number(record.bonus) || 0,
        total: Number(record.total) || 0,
        gas: Number(record.gas) || 0,
        bensin: Number(record.bensin) || 0,
        jumlah: Number(record.jumlah) || 0,
        ovoTf: Number(record.ovoTf) || 0,
        selisih: Number(record.selisih) || 0,
        status: record.status || 'Lunas',
        keterangan: record.keterangan || '',
        hasScreenshot: Boolean(record.screenshotApp),
        hasBuktiTf: Boolean(record.buktiTfImg),
      }),
    });
    return true;
  } catch (err) {
    console.warn('Google Sheets sync failed:', err);
    return false;
  }
}
