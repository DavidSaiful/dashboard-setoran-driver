import { useState } from 'react';
import {
  Droplets,
  CircleDot,
  Wrench,
  Sparkles,
  FileText,
  Settings,
  Plus,
  Trash2,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { formatDateID, formatMonthLabel, formatRupiah } from '../utils/formatters';

export const EXPENSE_CATEGORIES = [
  { id: 'Ganti Oli', label: 'Ganti Oli', icon: Droplets, color: 'bg-amber-50 text-amber-700 border-amber-200' },
  { id: 'Ganti Ban', label: 'Ganti Ban', icon: CircleDot, color: 'bg-slate-100 text-slate-700 border-slate-300' },
  { id: 'Servis / Bengkel', label: 'Servis / Bengkel', icon: Wrench, color: 'bg-blue-50 text-blue-700 border-blue-200' },
  { id: 'Cuci Mobil', label: 'Cuci Mobil', icon: Sparkles, color: 'bg-cyan-50 text-cyan-700 border-cyan-200' },
  { id: 'Pajak / STNK', label: 'Pajak / STNK', icon: FileText, color: 'bg-purple-50 text-purple-700 border-purple-200' },
  { id: 'Lainnya', label: 'Sparepart / Lainnya', icon: Settings, color: 'bg-rose-50 text-rose-700 border-rose-200' },
];

function getCategoryMeta(id) {
  return EXPENSE_CATEGORIES.find((c) => c.id === id) || EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1];
}

export default function ExpenseTracker({
  expenses,
  bagianPemilik,
  selectedMonth,
  onAddExpense,
  onDeleteExpense,
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [tanggal, setTanggal] = useState(today);
  const [kategori, setKategori] = useState('Ganti Oli');
  const [nama, setNama] = useState('');
  const [nominal, setNominal] = useState('');
  const [catatan, setCatatan] = useState('');

  const anggaran20 = Math.round(bagianPemilik * 0.2);
  const totalPengeluaran = expenses.reduce((sum, item) => sum + (Number(item.nominal) || 0), 0);
  const sisaAnggaran = anggaran20 - totalPengeluaran;
  const isOverBudget = totalPengeluaran > anggaran20 && totalPengeluaran > 0;
  const usedPct = anggaran20 > 0 ? Math.round((totalPengeluaran / anggaran20) * 100) : totalPengeluaran > 0 ? 100 : 0;
  const barWidth = Math.min(100, usedPct);
  const sisaBersihPemilik = Math.max(0, bagianPemilik - totalPengeluaran);

  const handleSubmit = (e) => {
    e.preventDefault();
    const amount = Number(nominal);
    if (!tanggal || !Number.isFinite(amount) || amount <= 0) return;

    const newExpense = {
      id: `exp-${Date.now()}`,
      tanggal,
      kategori,
      nama: nama.trim() || kategori,
      nominal: amount,
      catatan: catatan.trim(),
    };
    onAddExpense(newExpense);
    setNama('');
    setNominal('');
    setCatatan('');
  };

  const sortedExpenses = expenses
    .slice()
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal));

  return (
    <div className="space-y-6">
      {isOverBudget && (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-rose-800 shadow-xs">
          <div className="shrink-0 rounded-xl bg-rose-600 p-2 text-white">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-extrabold text-rose-900">
              Peringatan: Anggaran Perawatan Melebihi Batas 20%!
            </h3>
            <p className="mt-0.5 text-xs leading-relaxed text-rose-700">
              Pengeluaran periode <strong>{formatMonthLabel(selectedMonth)}</strong> sudah mencapai{' '}
              <strong>{formatRupiah(totalPengeluaran)}</strong> ({usedPct}% dari jatah 20% pemilik sebesar{' '}
              <strong>{formatRupiah(anggaran20)}</strong>) — melebihi anggaran sebesar{' '}
              <strong className="underline">{formatRupiah(Math.abs(sisaAnggaran))}</strong>.
            </p>
          </div>
        </div>
      )}

      {/* Ringkasan Anggaran 20% dari Bagian Pemilik (60%) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-teal-100 bg-white p-4 shadow-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Bagian Pemilik (60%)
          </p>
          <p className="mt-1.5 text-xl font-extrabold text-teal-700">
            {formatRupiah(bagianPemilik)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Sisa bersih setelah pengeluaran: {formatRupiah(sisaBersihPemilik)}
          </p>
        </div>

        <div className="rounded-2xl border border-indigo-100 bg-white p-4 shadow-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Jatah Anggaran (20% Pemilik)
          </p>
          <p className="mt-1.5 text-xl font-extrabold text-indigo-700">
            {formatRupiah(anggaran20)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Disisihkan dari penerimaan pemilik 60%
          </p>
        </div>

        <div className="rounded-2xl border border-amber-100 bg-white p-4 shadow-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Total Pengeluaran Mobil
          </p>
          <p className="mt-1.5 text-xl font-extrabold text-amber-700">
            {formatRupiah(totalPengeluaran)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Terpakai {usedPct}% dari anggaran 20% ({expenses.length} transaksi)
          </p>
        </div>

        <div
          className={`rounded-2xl border p-4 shadow-xs ${
            isOverBudget
              ? 'border-rose-300 bg-rose-50/70'
              : 'border-emerald-100 bg-white'
          }`}
        >
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {isOverBudget ? 'Melebihi Anggaran' : 'Sisa Anggaran 20%'}
          </p>
          <p
            className={`mt-1.5 text-xl font-extrabold ${
              isOverBudget ? 'text-rose-600' : 'text-emerald-600'
            }`}
          >
            {isOverBudget ? `-${formatRupiah(Math.abs(sisaAnggaran))}` : formatRupiah(sisaAnggaran)}
          </p>
          <p className="mt-1 flex items-center gap-1 text-[11px] font-medium">
            {isOverBudget ? (
              <span className="text-rose-600">Melebihi batas 20% bulanan</span>
            ) : (
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" /> Aman dalam anggaran 20%
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Progress Bar Pemakaian Anggaran */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="font-bold text-slate-800">
            Pemakaian Anggaran Perawatan ({formatMonthLabel(selectedMonth)})
          </span>
          <span
            className={`font-extrabold ${
              isOverBudget
                ? 'text-rose-600'
                : usedPct >= 80
                ? 'text-amber-600'
                : 'text-emerald-600'
            }`}
          >
            {usedPct}% ({formatRupiah(totalPengeluaran)} / {formatRupiah(anggaran20)})
          </span>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              isOverBudget
                ? 'bg-rose-500'
                : usedPct >= 80
                ? 'bg-amber-500'
                : 'bg-emerald-500'
            }`}
            style={{ width: `${barWidth}%` }}
          />
        </div>
      </div>

      {/* Form Input & Daftar Pengeluaran */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Form Input Pengeluaran */}
        <div className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="text-base font-bold text-slate-900">
            Input Pengeluaran Perawatan
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Pilih kategori atau ketik sendiri keperluan perawatan kendaraan
          </p>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                Pilih Jenis Pengeluaran
              </label>
              <div className="grid grid-cols-2 gap-2">
                {EXPENSE_CATEGORIES.map((cat) => {
                  const Icon = cat.icon;
                  const active = kategori === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setKategori(cat.id)}
                      className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-semibold transition ${
                        active
                          ? 'border-indigo-500 bg-indigo-50 text-indigo-700 ring-1 ring-indigo-500'
                          : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{cat.label}</span>
                    </button>
                  );
                })}
              </div>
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
                Nama Pengeluaran (Bisa Ketik Sendiri)
              </label>
              <input
                type="text"
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                placeholder={`Misal: ${kategori} Mesin / Ban Depan`}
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
                inputMode="numeric"
                value={nominal}
                onChange={(e) => setNominal(e.target.value)}
                placeholder="Contoh: 390000"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Catatan / Bengkel (Opsional)
              </label>
              <input
                type="text"
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Misal: Bengkel Shop&Drive KM 85.000"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              Simpan Pengeluaran
            </button>
          </form>
        </div>

        {/* Daftar Riwayat Pengeluaran */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Riwayat Pengeluaran Kendaraan
              </h2>
              <p className="text-xs text-slate-500">
                Menampilkan {sortedExpenses.length} catatan pengeluaran ({formatMonthLabel(selectedMonth)})
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {sortedExpenses.map((item) => {
              const meta = getCategoryMeta(item.kategori);
              const Icon = meta.icon;
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 transition hover:bg-slate-50"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className={`shrink-0 rounded-xl border p-2.5 ${meta.color}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {item.nama}
                        </p>
                        <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200">
                          {item.kategori}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {formatDateID(item.tanggal)}
                        {item.catatan ? ` · ${item.catatan}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-sm font-extrabold text-amber-700">
                      {formatRupiah(item.nominal)}
                    </span>
                    <button
                      onClick={() => onDeleteExpense(item.id)}
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                      title="Hapus pengeluaran"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}

            {sortedExpenses.length === 0 && (
              <div className="rounded-2xl border border-dashed border-slate-200 py-12 text-center">
                <Wrench className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                <p className="text-sm font-semibold text-slate-500">
                  Belum ada pengeluaran perawatan di periode ini
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Tambahkan pengeluaran seperti Ganti Oli atau Ganti Ban di form sebelah kiri.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
