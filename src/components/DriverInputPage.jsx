import { useState, useEffect } from 'react';
import {
  CarFront,
  Camera,
  Receipt,
  CheckCircle2,
  Send,
  Trash2,
  MessageCircle,
  Cloud,
  FileSpreadsheet,
  ExternalLink,
} from 'lucide-react';
import { formatDateID, formatRupiah } from '../utils/formatters';
import { deriveStatus } from '../utils/excelParser';
import { compressImageFile } from '../utils/imageCompressor';
import { isSupabaseConfigured } from '../lib/supabase';
import { GOOGLE_SHEET_VIEW_URL } from '../lib/googleSheets';
import { fetchPublicDrivers } from '../lib/driversApi';

const LAST_DRIVER_KEY = 'driver_input_last_driver_v1';

export default function DriverInputPage({ onSubmitRecord }) {
  const today = new Date().toISOString().slice(0, 10);
  const [tanggal, setTanggal] = useState(today);
  const [grab, setGrab] = useState('');
  const [bonus, setBonus] = useState('');
  const [gas, setGas] = useState('42000');
  const [bensin, setBensin] = useState('');
  const [ovoTf, setOvoTf] = useState('');
  const [keterangan, setKeterangan] = useState('');
  const [screenshotApp, setScreenshotApp] = useState('');
  const [buktiTfImg, setBuktiTfImg] = useState('');
  const [uploadingField, setUploadingField] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedRecord, setSubmittedRecord] = useState(null);
  const [drivers, setDrivers] = useState([]);
  const [driversStatus, setDriversStatus] = useState(isSupabaseConfigured ? 'loading' : 'ready');
  const [driversError, setDriversError] = useState('');
  const [driverId, setDriverId] = useState(() => {
    try {
      return localStorage.getItem(LAST_DRIVER_KEY) || '';
    } catch {
      return '';
    }
  });

  const loadDrivers = () => {
    if (!isSupabaseConfigured) return () => {};
    let cancelled = false;
    setDriversStatus('loading');
    fetchPublicDrivers()
      .then((list) => {
        if (cancelled) return;
        setDrivers(list);
        setDriversStatus('ready');
        setDriverId((prev) => (list.some((d) => d.id === prev) ? prev : ''));
      })
      .catch((err) => {
        if (cancelled) return;
        setDriversError(err.message);
        setDriversStatus('error');
      });
    return () => {
      cancelled = true;
    };
  };

  useEffect(loadDrivers, []);

  const numGrab = Number(grab || 0);
  const numBonus = Number(bonus || 0);
  const numGas = Number(gas || 0);
  const numBensin = Number(bensin || 0);
  const total = numGrab + numBonus;
  const jumlah = Math.max(0, total - numGas - numBensin);
  const numOvo = Number(ovoTf || 0);
  const selisih = numOvo - jumlah;
  const gaji40 = Math.round(jumlah * 0.4);

  const handleImageUpload = async (e, target) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploadingField(target);
    try {
      const compressed = await compressImageFile(file);
      if (target === 'app') setScreenshotApp(compressed);
      else setBuktiTfImg(compressed);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingField('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!tanggal) {
      setError('Tanggal wajib diisi.');
      return;
    }
    if (isSupabaseConfigured && !driverId) {
      setError('Pilih nama driver terlebih dahulu.');
      return;
    }

    const record = {
      tanggal,
      driverId: driverId || null,
      grab: numGrab,
      bonus: numBonus,
      total,
      gas: numGas,
      bensin: numBensin,
      jumlah,
      ovoTf: numOvo,
      selisih,
      keterangan: keterangan.trim(),
      screenshotApp: screenshotApp || '',
      buktiTfImg: buktiTfImg || '',
    };
    record.status = deriveStatus(record);

    setSubmitting(true);
    setError('');
    try {
      await onSubmitRecord(record);
      try {
        if (driverId) localStorage.setItem(LAST_DRIVER_KEY, driverId);
      } catch {
        // ignore
      }
      setSubmittedRecord({
        ...record,
        driverName: drivers.find((d) => d.id === driverId)?.name || '',
      });
    } catch (err) {
      setError(`Gagal menyimpan ke server: ${err.message || 'Periksa koneksi internet.'}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetForm = () => {
    setSubmittedRecord(null);
    setGrab('');
    setBonus('');
    setGas('42000');
    setBensin('');
    setOvoTf('');
    setKeterangan('');
    setScreenshotApp('');
    setBuktiTfImg('');
    setError('');
  };

  const buildWhatsAppUrl = (rec) => {
    const lines = [
      `*LAPORAN SETORAN HARIAN DRIVER*`,
      `Tanggal: ${formatDateID(rec.tanggal)}`,
      rec.driverName ? `Driver: ${rec.driverName}` : null,
      `Grab: ${formatRupiah(rec.grab)}`,
      rec.bonus ? `Maxim/Bonus/Offline: ${formatRupiah(rec.bonus)}` : null,
      `Total Kotor: ${formatRupiah(rec.total)}`,
      `Gas: ${formatRupiah(rec.gas)}${rec.bensin ? ` | Bensin: ${formatRupiah(rec.bensin)}` : ''}`,
      `*Pendapatan Bersih: ${formatRupiah(rec.jumlah)}*`,
      `Transfer OVO/Bank: ${formatRupiah(rec.ovoTf)}`,
      rec.selisih !== 0 ? `Selisih: ${formatRupiah(rec.selisih)}` : `Status: Lunas`,
      `Gaji Driver (40%): ${formatRupiah(Math.round(rec.jumlah * 0.4))}`,
      rec.keterangan ? `Catatan: ${rec.keterangan}` : null,
      ``,
      `_(Screenshot aplikasi & bukti transfer sudah dilampirkan)_`,
    ]
      .filter(Boolean)
      .join('\n');
    return `https://wa.me/?text=${encodeURIComponent(lines)}`;
  };

  if (submittedRecord) {
    return (
      <div className="min-h-screen bg-slate-50 px-4 py-8">
        <div className="mx-auto max-w-md rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h1 className="mt-4 text-xl font-extrabold text-slate-900">
            Setoran Berhasil Dicatat!
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Tanggal {formatDateID(submittedRecord.tanggal)}
            {submittedRecord.driverName ? ` · ${submittedRecord.driverName}` : ''}
          </p>

          <div className="mt-5 space-y-2 rounded-2xl bg-slate-50 p-4 text-left text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Total Kotor</span>
              <span className="font-semibold text-slate-900">
                {formatRupiah(submittedRecord.total)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Gas &amp; Bensin</span>
              <span className="font-semibold text-amber-700">
                {formatRupiah(submittedRecord.gas + submittedRecord.bensin)}
              </span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2">
              <span className="font-semibold text-slate-700">Setoran Bersih</span>
              <span className="font-bold text-emerald-700">
                {formatRupiah(submittedRecord.jumlah)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Gaji Driver (40%)</span>
              <span className="font-bold text-indigo-700">
                {formatRupiah(Math.round(submittedRecord.jumlah * 0.4))}
              </span>
            </div>
          </div>

          {(submittedRecord.screenshotApp || submittedRecord.buktiTfImg) && (
            <div className="mt-4 grid grid-cols-2 gap-3">
              {submittedRecord.screenshotApp && (
                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <img
                    src={submittedRecord.screenshotApp}
                    alt="Screenshot Aplikasi"
                    className="h-28 w-full object-cover"
                  />
                  <p className="bg-slate-50 py-1 text-[11px] font-medium text-slate-600">
                    SS Aplikasi
                  </p>
                </div>
              )}
              {submittedRecord.buktiTfImg && (
                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <img
                    src={submittedRecord.buktiTfImg}
                    alt="Bukti Transfer"
                    className="h-28 w-full object-cover"
                  />
                  <p className="bg-slate-50 py-1 text-[11px] font-medium text-slate-600">
                    Bukti Transfer
                  </p>
                </div>
              )}
            </div>
          )}

          <div className="mt-6 space-y-2.5">
            <a
              href={buildWhatsAppUrl(submittedRecord)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-700"
            >
              <MessageCircle className="h-4 w-4" />
              Kirim Rekap ke WhatsApp Pemilik
            </a>

            <a
              href={GOOGLE_SHEET_VIEW_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 py-2.5 text-sm font-bold text-emerald-700 transition hover:bg-emerald-100"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Lihat Laporan Google Drive
              <ExternalLink className="h-3.5 w-3.5" />
            </a>

            <button
              type="button"
              onClick={handleResetForm}
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Input Tanggal Lain
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-6 pb-14">
      <div className="mx-auto max-w-lg">
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <CarFront className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-slate-900">
                Form Setoran Driver
              </h1>
              <p className="flex items-center gap-1.5 text-xs text-slate-500">
                Input penghasilan harian + upload screenshot &amp; bukti TF
                {isSupabaseConfigured && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                    <Cloud className="h-3 w-3" /> Cloud
                  </span>
                )}
              </p>
            </div>
          </div>

          <a
            href={GOOGLE_SHEET_VIEW_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100"
            title="Buka Laporan Grab di Google Drive"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Lihat Laporan
          </a>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
        >
          {isSupabaseConfigured && (
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Nama Driver
              </label>
              <select
                required
                value={driverId}
                disabled={driversStatus !== 'ready'}
                onChange={(e) => {
                  setDriverId(e.target.value);
                  if (error) setError('');
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium outline-none focus:border-indigo-500 focus:bg-white disabled:opacity-60"
              >
                <option value="">
                  {driversStatus === 'loading' ? 'Memuat daftar driver...' : 'Pilih nama driver...'}
                </option>
                {drivers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              {driversStatus === 'error' && (
                <p className="mt-1.5 text-xs font-semibold text-rose-600">
                  Daftar driver gagal dimuat: {driversError}{' '}
                  <button type="button" onClick={loadDrivers} className="underline">
                    Coba lagi
                  </button>
                </p>
              )}
              {driversStatus === 'ready' && drivers.length === 0 && (
                <p className="mt-1.5 text-xs font-semibold text-amber-600">
                  Belum ada driver aktif. Hubungi pemilik untuk menambahkan driver.
                </p>
              )}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              Tanggal Narik
            </label>
            <input
              type="date"
              required
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium outline-none focus:border-indigo-500 focus:bg-white"
            />
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Pendapatan Grab (Rp)
              </label>
              <input
                type="number"
                inputMode="numeric"
                min="0"
                placeholder="Contoh: 250000"
                value={grab}
                onChange={(e) => setGrab(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Maxim / Bonus / Offline (Rp)
              </label>
              <input
                type="number"
                inputMode="numeric"
                min="0"
                placeholder="0 jika tidak ada"
                value={bonus}
                onChange={(e) => setBonus(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Biaya Gas (Rp)
              </label>
              <input
                type="number"
                inputMode="numeric"
                min="0"
                placeholder="42000"
                value={gas}
                onChange={(e) => setGas(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Biaya Bensin (Rp)
              </label>
              <input
                type="number"
                inputMode="numeric"
                min="0"
                placeholder="0 jika tidak isi"
                value={bensin}
                onChange={(e) => setBensin(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 rounded-2xl bg-indigo-50/70 p-3.5 text-center">
            <div>
              <p className="text-[11px] font-medium text-slate-500">Setoran Bersih</p>
              <p className="mt-0.5 text-sm font-extrabold text-emerald-700">
                {formatRupiah(jumlah)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-500">Gaji 40%</p>
              <p className="mt-0.5 text-sm font-extrabold text-indigo-700">
                {formatRupiah(gaji40)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-500">Selisih</p>
              <p
                className={`mt-0.5 text-sm font-extrabold ${
                  selisih < 0 ? 'text-rose-600' : 'text-slate-700'
                }`}
              >
                {formatRupiah(selisih)}
              </p>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              Nominal Transfer OVO / Bank (Rp)
            </label>
            <div className="flex gap-2">
              <input
                type="number"
                inputMode="numeric"
                min="0"
                placeholder="Masukkan nominal yang ditransfer"
                value={ovoTf}
                onChange={(e) => setOvoTf(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
              />
              <button
                type="button"
                onClick={() => setOvoTf(String(jumlah))}
                className="shrink-0 rounded-xl bg-indigo-100 px-3.5 text-xs font-bold text-indigo-700 hover:bg-indigo-200"
              >
                Pas ({formatRupiah(jumlah).replace('Rp ', '')})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 pt-1 sm:grid-cols-2">
            {/* Upload Screenshot Aplikasi */}
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Screenshot Aplikasi (Grab/Maxim)
              </label>
              {screenshotApp ? (
                <div className="relative overflow-hidden rounded-2xl border border-slate-200">
                  <img
                    src={screenshotApp}
                    alt="Screenshot Aplikasi"
                    className="h-36 w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setScreenshotApp('')}
                    className="absolute top-2 right-2 rounded-lg bg-rose-600 p-1.5 text-white shadow-sm hover:bg-rose-700"
                    title="Hapus foto"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <label className="flex h-36 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-3 text-center transition hover:border-indigo-400 hover:bg-indigo-50/40">
                  <Camera className="mb-1.5 h-6 w-6 text-indigo-500" />
                  <span className="text-xs font-semibold text-slate-700">
                    {uploadingField === 'app' ? 'Memproses...' : 'Upload SS Aplikasi'}
                  </span>
                  <span className="mt-0.5 text-[11px] text-slate-400">
                    Foto / Galeri HP
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleImageUpload(e, 'app')}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            {/* Upload Bukti Transfer */}
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Screenshot Bukti Transfer
              </label>
              {buktiTfImg ? (
                <div className="relative overflow-hidden rounded-2xl border border-slate-200">
                  <img
                    src={buktiTfImg}
                    alt="Bukti Transfer"
                    className="h-36 w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setBuktiTfImg('')}
                    className="absolute top-2 right-2 rounded-lg bg-rose-600 p-1.5 text-white shadow-sm hover:bg-rose-700"
                    title="Hapus foto"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <label className="flex h-36 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-3 text-center transition hover:border-emerald-400 hover:bg-emerald-50/40">
                  <Receipt className="mb-1.5 h-6 w-6 text-emerald-600" />
                  <span className="text-xs font-semibold text-slate-700">
                    {uploadingField === 'tf' ? 'Memproses...' : 'Upload Bukti TF'}
                  </span>
                  <span className="mt-0.5 text-[11px] text-slate-400">
                    OVO / Bank / QRIS
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleImageUpload(e, 'tf')}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              Keterangan Tambahan (Opsional)
            </label>
            <input
              type="text"
              placeholder="Misal: Libur, Ganti oli, Kepakai berobat..."
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
            />
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-600">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={Boolean(uploadingField) || submitting || (isSupabaseConfigured && driversStatus !== 'ready')}
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            {submitting ? 'Menyimpan ke Cloud...' : 'Simpan & Kirim Setoran'}
          </button>
        </form>
      </div>
    </div>
  );
}
