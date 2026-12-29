import { useState } from 'react';
import { Lock, ArrowRight, Smartphone, Eye, EyeOff } from 'lucide-react';

const OWNER_PIN = (import.meta.env.VITE_OWNER_PIN || '123456').trim();

export default function OwnerPinGate({ onUnlock, onOpenDriverForm }) {
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (pin.trim() === OWNER_PIN) {
      setError('');
      onUnlock();
    } else {
      setError('PIN salah. Khusus pemilik armada.');
      setPin('');
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-xs">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-lg font-extrabold text-slate-900">
          Dashboard Khusus Pemilik
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Masukkan PIN pemilik untuk membuka laporan &amp; rekap gaji
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3">
          <div className="relative">
            <input
              type={showPin ? 'text' : 'password'}
              inputMode="numeric"
              autoFocus
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                if (error) setError('');
              }}
              placeholder="Masukkan PIN Pemilik"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pr-11 pl-11 text-center text-base font-bold tracking-widest outline-none focus:border-indigo-500 focus:bg-white"
            />
            <button
              type="button"
              onClick={() => setShowPin((v) => !v)}
              className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
              title={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
            >
              {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          {error && (
            <p className="rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-600">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-indigo-700"
          >
            Masuk Dashboard
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-5 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onOpenDriverForm}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:underline"
          >
            <Smartphone className="h-3.5 w-3.5" />
            Anda Driver? Buka Form Input Setoran
          </button>
        </div>
      </div>
    </div>
  );
}
