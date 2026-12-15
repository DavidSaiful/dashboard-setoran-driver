# Dashboard Setoran & Gaji Driver Online

Aplikasi dashboard berbasis **React + Vite + Tailwind CSS + Recharts + SheetJS (XLSX)** untuk memantau pendapatan harian Grab/Maxim/Offline, biaya operasional (Gas & Bensin), bagi hasil **Driver 40% / Pemilik 60%**, rekap gajian per 10 hari, serta catatan utang/kasbon.

## Fitur Utama

- **Ringkasan KPI & Grafik Interaktif**: Total pendapatan kotor, biaya gas & bensin, pendapatan bersih, bagi hasil 40%/60%, rata-rata harian, dan grafik batang + donat per bulan atau harian.
- **Rekap Gajian Otomatis per 10 Hari**: Pengelompokan otomatis Periode 1 (tgl 1–10), Periode 2 (tgl 11–20), dan Periode 3 (tgl 21–akhir bulan) lengkap dengan estimasi terima bersih.
- **Catatan Harian & CRUD**: Cari, filter berdasarkan bulan/status (`Lunas`, `Selisih`, `Tidak Setor`, `Libur`), tambah/edit/hapus transaksi harian (tersimpan otomatis di `localStorage`).
- **Import & Export Excel (`.xlsx` / `.csv`)**: Upload file Excel langsung dari browser untuk memperbarui atau mengganti data, serta export laporan bersih ke `.xlsx`.
- **Pelacak Utang & Kasbon**: Pantau cicilan utang (Kontrakan, Stiker, Ganti Oli, dll.) dengan progres pembayaran.

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

## Simpan ke GitHub & Deploy ke Vercel

1. **Inisialisasi Git & Push ke GitHub**:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Dashboard Setoran Driver"
   git branch -M main
   git remote add origin https://github.com/USERNAME/dashboard-setoran-driver.git
   git push -u origin main
   ```

2. **Deploy ke Vercel**:
   - Buka [vercel.com](https://vercel.com) dan login dengan akun GitHub.
   - Klik **Add New... → Project** lalu pilih repository `dashboard-setoran-driver`.
   - Framework Preset akan otomatis terdeteksi sebagai **Vite** (`Build Command: npm run build`, `Output Directory: dist`).
   - Klik **Deploy** dan tunggu beberapa detik hingga URL live siap digunakan.
