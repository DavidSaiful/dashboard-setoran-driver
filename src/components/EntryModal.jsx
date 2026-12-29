import { useState, useEffect } from 'react';
import { X, Camera, Receipt, Trash2 } from 'lucide-react';
import { formatRupiah } from '../utils/formatters';
import { deriveStatus } from '../utils/excelParser';
import { compressImageFile } from '../utils/imageCompressor';

export default function EntryModal({ isOpen, initialData, onClose, onSave, drivers = [] }) {
  const [tanggal, setTanggal] = useState('');
  const [grab, setGrab] = useState(0);
  const [bonus, setBonus] = useState(0);
  const [gas, setGas] = useState(0);
  const [bensin, setBensin] = useState(0);
  const [ovoTf, setOvoTf] = useState(0);
  const [keterangan, setKeterangan] = useState('');
  const [screenshotApp, setScreenshotApp] = useState('');
  const [buktiTfImg, setBuktiTfImg] = useState('');
  const [driverId, setDriverId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (initialData) {
      setTanggal(initialData.tanggal);
      setDriverId(initialData.driverId || '');
      setError('');
      setGrab(initialData.grab);
      setBonus(initialData.bonus);
      setGas(initialData.gas);
      setBensin(initialData.bensin);
      setOvoTf(initialData.ovoTf);
      setKeterangan(initialData.keterangan || '');
      setScreenshotApp(initialData.screenshotApp || '');
      setBuktiTfImg(initialData.buktiTfImg || '');
    } else {
      const today = new Date().toISOString().slice(0, 10);
      setTanggal(today);
      setDriverId('');
      setError('');
      setGrab(0);
      setBonus(0);
      setGas(42000);
      setBensin(0);
      setOvoTf(0);
      setKeterangan('');
      setScreenshotApp('');
      setBuktiTfImg('');
    }
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  // Driver aktif + driver milik data yang sedang diedit (walau sudah nonaktif)
  const driverOptions = drivers.filter((d) => d.is_active || d.id === initialData?.driverId);

  const total = Number(grab || 0) + Number(bonus || 0);
  const jumlah = Math.max(0, total - Number(gas || 0) - Number(bensin || 0));
  const selisih = Number(ovoTf || 0) - jumlah;
  const gaji40 = Math.round(jumlah * 0.4);

  const handleImage = async (e, type) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file);
      if (type === 'app') setScreenshotApp(dataUrl);
      else setBuktiTfImg(dataUrl);
    } catch {
      // ignore invalid file
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!tanggal || saving) return;
    if (!initialData && drivers.length > 0 && !driverId) {
      setError('Pilih driver terlebih dahulu.');
      return;
    }
    const record = {
      id: initialData?.id,
      tanggal,
      driverId: driverId || null,
      grab: Number(grab || 0),
      bonus: Number(bonus || 0),
      total,
      gas: Number(gas || 0),
      bensin: Number(bensin || 0),
      jumlah,
      ovoTf: Number(ovoTf || 0),
      selisih,
      keterangan: keterangan.trim(),
      screenshotApp,
      buktiTfImg,
    };
    record.status = deriveStatus(record);
    setSaving(true);
    setError('');
    try {
      await onSave(record);
      onClose();
    } catch (err) {
      setError(err.message || 'Gagal menyimpan data.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="my-8 w-full max-w-lg rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h3 className="text-base font-bold text-slate-900">
            {initialData ? 'Edit Data Harian' : 'Tambah Data Setoran Harian'}
          </h3>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Driver
              </label>
              <select
                value={driverId}
                onChange={(e) => setDriverId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
              >
                <option value="">{initialData ? '- (tanpa driver)' : 'Pilih driver...'}</option>
                {driverOptions.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                    {d.is_active ? '' : ' (nonaktif)'}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Tanggal
              </label>
              <input
                type="date"
                required
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Pendapatan Grab (Rp)
              </label>
              <input
                type="number"
                min="0"
                value={grab}
                onChange={(e) => setGrab(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Maxim / Bonus / Offline (Rp)
              </label>
              <input
                type="number"
                min="0"
                value={bonus}
                onChange={(e) => setBonus(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Biaya Gas (Rp)
              </label>
              <input
                type="number"
                min="0"
                value={gas}
                onChange={(e) => setGas(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Biaya Bensin (Rp)
              </label>
              <input
                type="number"
                min="0"
                value={bensin}
                onChange={(e) => setBensin(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Setoran Ovo TF (Rp)
              </label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  min="0"
                  value={ovoTf}
                  onChange={(e) => setOvoTf(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                />
                <button
                  type="button"
                  onClick={() => setOvoTf(jumlah)}
                  className="shrink-0 rounded-xl bg-slate-100 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                  title="Samakan dengan Jumlah Bersih"
                >
                  Pas
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Screenshot Aplikasi
              </label>
              {screenshotApp ? (
                <div className="relative overflow-hidden rounded-xl border border-slate-200">
                  <img
                    src={screenshotApp}
                    alt="SS Aplikasi"
                    className="h-24 w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setScreenshotApp('')}
                    className="absolute top-1.5 right-1.5 rounded-md bg-rose-600 p-1 text-white"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ) : (
                <label className="flex h-24 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-xs font-medium text-slate-500 hover:border-indigo-400">
                  <Camera className="mb-1 h-4 w-4 text-indigo-500" />
                  Upload SS App
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleImage(e, 'app')}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Bukti Transfer
              </label>
              {buktiTfImg ? (
                <div className="relative overflow-hidden rounded-xl border border-slate-200">
                  <img
                    src={buktiTfImg}
                    alt="Bukti TF"
                    className="h-24 w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setBuktiTfImg('')}
                    className="absolute top-1.5 right-1.5 rounded-md bg-rose-600 p-1 text-white"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ) : (
                <label className="flex h-24 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-xs font-medium text-slate-500 hover:border-emerald-400">
                  <Receipt className="mb-1 h-4 w-4 text-emerald-600" />
                  Upload Bukti TF
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleImage(e, 'tf')}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Keterangan / Bukti TF
            </label>
            <input
              type="text"
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              placeholder="Contoh: Libur, Tdk setor, Lap 15-12-26.jpeg"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid grid-cols-3 gap-3 rounded-xl bg-slate-50 p-3.5 text-center">
            <div>
              <p className="text-[11px] font-medium text-slate-500">Bersih</p>
              <p className="mt-0.5 text-sm font-bold text-emerald-700">
                {formatRupiah(jumlah)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-500">Gaji 40%</p>
              <p className="mt-0.5 text-sm font-bold text-indigo-700">
                {formatRupiah(gaji40)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-500">Selisih</p>
              <p
                className={`mt-0.5 text-sm font-bold ${
                  selisih < 0 ? 'text-rose-600' : 'text-slate-700'
                }`}
              >
                {formatRupiah(selisih)}
              </p>
            </div>
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan Data'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
