import { useState } from 'react';
import { Receipt, Plus, CheckCircle2, Trash2 } from 'lucide-react';
import { formatDateID, formatRupiah } from '../utils/formatters';

export default function DebtTracker({ debts, onUpdateDebts }) {
  const [nama, setNama] = useState('');
  const [totalUtang, setTotalUtang] = useState('');
  const [kategori, setKategori] = useState('Kasbon');
  const [catatan, setCatatan] = useState('');

  const totalPinjaman = debts.reduce((s, d) => s + d.totalUtang, 0);
  const totalTerbayar = debts.reduce((s, d) => s + d.sudahBayar, 0);
  const totalSisa = Math.max(0, totalPinjaman - totalTerbayar);

  const handleAddDebt = (e) => {
    e.preventDefault();
    if (!nama.trim() || !Number(totalUtang)) return;
    const newDebt = {
      id: `debt-${Date.now()}`,
      nama: nama.trim(),
      tanggal: new Date().toISOString().slice(0, 10),
      totalUtang: Number(totalUtang),
      sudahBayar: 0,
      kategori,
      catatan: catatan.trim(),
    };
    onUpdateDebts([newDebt, ...debts]);
    setNama('');
    setTotalUtang('');
    setCatatan('');
  };

  const handlePayInstallment = (debt) => {
    const sisa = Math.max(0, debt.totalUtang - debt.sudahBayar);
    const input = window.prompt(
      `Masukkan nominal cicilan untuk "${debt.nama}" (Sisa: ${formatRupiah(sisa)}):`,
      String(Math.min(50000, sisa))
    );
    if (input === null) return;
    const amount = Number(input);
    if (!Number.isFinite(amount) || amount <= 0) return;

    onUpdateDebts(
      debts.map((d) =>
        d.id === debt.id
          ? { ...d, sudahBayar: Math.min(d.totalUtang, d.sudahBayar + amount) }
          : d
      )
    );
  };

  const handleDeleteDebt = (id) => {
    if (!window.confirm('Hapus catatan utang ini?')) return;
    onUpdateDebts(debts.filter((d) => d.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Total Pinjaman / Bon
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {formatRupiah(totalPinjaman)}
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Sudah Dibayar
          </p>
          <p className="mt-2 text-2xl font-bold text-emerald-600">
            {formatRupiah(totalTerbayar)}
          </p>
        </div>
        <div className="rounded-2xl border border-rose-100 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Sisa Belum Lunas
          </p>
          <p className="mt-2 text-2xl font-bold text-rose-600">
            {formatRupiah(totalSisa)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2">
          <div className="mb-4 flex items-center gap-2.5">
            <div className="rounded-lg bg-rose-50 p-2 text-rose-600">
              <Receipt className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Daftar Utang, Kasbon &amp; Perawatan
              </h2>
              <p className="text-xs text-slate-500">
                Data awal diekstrak dari catatan Excel (Kontrakan, Sepatu, Stiker, Ganti Oli, dll.)
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {debts.map((d) => {
              const sisa = Math.max(0, d.totalUtang - d.sudahBayar);
              const pct = d.totalUtang > 0 ? Math.round((d.sudahBayar / d.totalUtang) * 100) : 100;
              const lunas = sisa === 0;
              return (
                <div
                  key={d.id}
                  className="rounded-xl border border-slate-100 bg-slate-50/70 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-slate-900">{d.nama}</h3>
                        <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200">
                          {d.kategori}
                        </span>
                        {lunas && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" /> Lunas
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {formatDateID(d.tanggal)} {d.catatan ? `· ${d.catatan}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {!lunas && (
                        <button
                          onClick={() => handlePayInstallment(d)}
                          className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                        >
                          + Cicil
                        </button>
                      )}
                      <button
                        onClick={() => handleDeleteDebt(d.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Hapus"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3">
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="text-slate-600">
                        Terbayar {formatRupiah(d.sudahBayar)} dari {formatRupiah(d.totalUtang)}
                      </span>
                      <span className="font-semibold text-slate-800">
                        {lunas ? '100%' : `Sisa ${formatRupiah(sisa)}`}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className={`h-full rounded-full transition-all ${
                          lunas ? 'bg-emerald-500' : 'bg-indigo-500'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="text-base font-bold text-slate-900">
            Tambah Catatan Utang / Bon
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Catat kasbon baru atau biaya perbaikan kendaraan
          </p>

          <form onSubmit={handleAddDebt} className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Nama Utang / Keperluan
              </label>
              <input
                type="text"
                required
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                placeholder="Misal: Ganti Ban / Kasbon"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Nominal (Rp)
              </label>
              <input
                type="number"
                required
                min="1000"
                value={totalUtang}
                onChange={(e) => setTotalUtang(e.target.value)}
                placeholder="150000"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Kategori
              </label>
              <select
                value={kategori}
                onChange={(e) => setKategori(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              >
                <option value="Kasbon">Kasbon</option>
                <option value="Setoran">Setoran</option>
                <option value="Kendaraan">Kendaraan</option>
                <option value="Perawatan">Perawatan</option>
                <option value="Operasional">Operasional</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Catatan
              </label>
              <input
                type="text"
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Opsional"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <button
              type="submit"
              className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              Simpan Utang
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
