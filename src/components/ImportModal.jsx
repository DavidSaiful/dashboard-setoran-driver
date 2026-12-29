import { useState } from 'react';
import { Upload, X, RotateCcw, FileSpreadsheet } from 'lucide-react';
import { parseUploadedFile } from '../utils/excelParser';

export default function ImportModal({ isOpen, onClose, onImport, onReset, drivers = [] }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [mode, setMode] = useState('merge');
  // '' = biarkan kosong (-)
  const [fallbackDriver, setFallbackDriver] = useState('');

  if (!isOpen) return null;

  const activeDrivers = drivers.filter((d) => d.is_active);

  const handleFile = async (e) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    setLoading(true);
    setError('');
    try {
      const parsed = await parseUploadedFile(file);
      if (parsed.length === 0) {
        setError('Tidak ditemukan baris tanggal yang valid di file tersebut.');
        return;
      }

      // Kolom "Driver" di file (jika ada) -> cocokkan nama dengan daftar driver
      const byName = new Map(drivers.map((d) => [d.name.trim().toLowerCase(), d.id]));
      const unknown = new Set();
      const resolved = parsed.map((p) => {
        if (!p.driverName) return p;
        const id = byName.get(p.driverName.toLowerCase());
        if (!id) {
          unknown.add(p.driverName);
          return p;
        }
        return { ...p, driverId: id };
      });
      if (unknown.size > 0) {
        setError(
          `Nama driver di file belum terdaftar: ${[...unknown].join(', ')}. ` +
            'Tambahkan dulu di tab Driver, atau perbaiki nama di file.'
        );
        return;
      }

      await onImport(resolved, mode, fallbackDriver);
      onClose();
    } catch (err) {
      setError(`Gagal membaca file: ${err.message}`);
    } finally {
      setLoading(false);
      input.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
            <h3 className="text-base font-bold text-slate-900">
              Import File Excel / CSV
            </h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          <div className="flex gap-2 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setMode('merge')}
              className={`flex-1 rounded-lg py-2 transition ${
                mode === 'merge'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              Gabung (Update / Tambah)
            </button>
            <button
              type="button"
              onClick={() => setMode('replace')}
              className={`flex-1 rounded-lg py-2 transition ${
                mode === 'replace'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              Ganti Semua Data
            </button>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Driver untuk baris yang tidak punya kolom driver
            </label>
            <select
              value={fallbackDriver}
              onChange={(e) => setFallbackDriver(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
            >
              <option value="">Biarkan kosong (-)</option>
              {activeDrivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
              Jika file punya kolom &quot;Driver&quot;, nama di kolom itu yang dipakai.
              {!fallbackDriver && mode === 'replace' &&
                ' Untuk baris tanpa driver, driver lama pada tanggal yang sama dipertahankan.'}
              {!fallbackDriver && mode === 'merge' &&
                ' Baris tanpa driver tetap tampil "-" dan bisa diisi lewat Edit.'}
            </p>
          </div>

          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-8 text-center transition hover:border-indigo-400 hover:bg-indigo-50/40">
            <Upload className="mb-2 h-8 w-8 text-indigo-500" />
            <span className="text-sm font-semibold text-slate-700">
              {loading ? 'Memproses file...' : 'Klik untuk pilih file .xlsx, .xls, atau .csv'}
            </span>
            <span className="mt-1 text-xs text-slate-500">
              Mendukung multi-sheet Excel dengan kolom Tanggal, Grab, Bonus, Gas, Bensin, Ovo TF
              (+ kolom Driver opsional)
            </span>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFile}
              disabled={loading}
              className="hidden"
            />
          </label>

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600">
              {error}
            </p>
          )}

          <div className="flex items-center justify-between border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => {
                if (window.confirm('Kembalikan data ke bawaan file Excel awal?')) {
                  onReset();
                  onClose();
                }
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-rose-600"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset ke Data Awal
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
