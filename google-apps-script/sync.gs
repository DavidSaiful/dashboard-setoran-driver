// Paste kode ini di Google Sheets → Ekstensi (Extensions) → Apps Script
// Lalu klik Deploy → New deployment → Web app → Who has access: Anyone → Deploy

function doPost(e) {
  var data = JSON.parse(e.postData.contents);
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Input Driver');

  if (!sheet) {
    sheet = ss.insertSheet('Input Driver');
    sheet.appendRow([
      'Waktu Input',
      'Tanggal',
      'Grab',
      'Bonus/Offline',
      'Total',
      'Gas',
      'Bensin',
      'Jumlah Bersih',
      'Ovo TF',
      'Selisih',
      'Status',
      'Keterangan',
      'SS Aplikasi',
      'Bukti TF',
    ]);
  }

  sheet.appendRow([
    new Date(),
    data.tanggal,
    data.grab,
    data.bonus,
    data.total,
    data.gas,
    data.bensin,
    data.jumlah,
    data.ovoTf,
    data.selisih,
    data.status,
    data.keterangan,
    data.hasScreenshot ? 'Ada di Dashboard' : '-',
    data.hasBuktiTf ? 'Ada di Dashboard' : '-',
  ]);

  return ContentService.createTextOutput(
    JSON.stringify({ ok: true })
  ).setMimeType(ContentService.MimeType.JSON);
}
