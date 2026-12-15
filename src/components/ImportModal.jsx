import { useState } from 'react';
import { Upload, X, RotateCcw, FileSpreadsheet } from 'lucide-react';
import { parseUploadedFile } from '../utils/excelParser';

export default function ImportModal({ isOpen, onClose, onImport, onReset }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [mode, setMode] = useState('merge');

  if (!isOpen) return null;

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setError('');
    try {
      const parsed = await parseUploadedFile(file);
      if (parsed.length === 0) {
        setError('Tidak ditemukan baris tanggal yang valid di file tersebut.');
      } else {
        onImport(parsed, mode);
        onClose();
      }
    } catch (err) {
      setError(`Gagal membaca file: ${err.message}`);
    } finally {
      setLoading(false);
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

          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-8 text-center transition hover:border-indigo-400 hover:bg-indigo-50/40">
            <Upload className="mb-2 h-8 w-8 text-indigo-500" />
            <span className="text-sm font-semibold text-slate-700">
              {loading ? 'Memproses file...' : 'Klik untuk pilih file .xlsx, .xls, atau .csv'}
            </span>
            <span className="mt-1 text-xs text-slate-500">
              Mendukung multi-sheet Excel dengan kolom Tanggal, Grab, Bonus, Gas, Bensin, Ovo TF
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
