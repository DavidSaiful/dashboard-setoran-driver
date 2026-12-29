import { useState } from 'react';
import { CalendarDays, Smartphone, Table2 } from 'lucide-react';
import { formatRupiah, getPayrollPeriod } from '../utils/formatters';

const countUnique = (set) => set.size;

export default function PayrollSummary({ records }) {
  const [compactMode, setCompactMode] = useState(true);
  const periodMap = new Map();

  for (const r of records) {
    const p = getPayrollPeriod(r.tanggal);
    if (!periodMap.has(p.key)) {
      periodMap.set(p.key, {
        ...p,
        hariAktif: 0,
        hariLibur: 0,
        _aktif: new Set(),
        _semua: new Set(),
        totalKotor: 0,
        operasional: 0,
        jumlahBersih: 0,
        ovoTf: 0,
        selisih: 0,
      });
    }
    const item = periodMap.get(p.key);
    if (r.total > 0) item._aktif.add(r.tanggal);
    item._semua.add(r.tanggal);
    item.totalKotor += r.total;
    item.operasional += r.gas + r.bensin;
    item.jumlahBersih += r.jumlah;
    item.ovoTf += r.ovoTf;
    item.selisih += r.selisih;
  }

  // Hari dihitung per tanggal unik (dua driver di tanggal sama = 1 hari)
  for (const item of periodMap.values()) {
    item.hariAktif = countUnique(item._aktif);
    item.hariLibur = countUnique(item._semua) - item.hariAktif;
  }

  const periods = Array.from(periodMap.values()).sort((a, b) =>
    b.key.localeCompare(a.key)
  );

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-2.5">
          <div className="rounded-lg bg-indigo-50 p-2 text-indigo-600">
            <CalendarDays className="h-4 w-4 sm:h-5 sm:w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 sm:text-base">
              Rekap Gajian Per 10 Hari
            </h2>
            <p className="text-[11px] text-slate-500 sm:text-xs">
              Cut-off: P1 (30/31–9) · P2 (10–19) · P3 (20–29) · Driver 40% / Pemilik 60%
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setCompactMode(true)}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 transition ${
                compactMode
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              Slip HP
            </button>
            <button
              type="button"
              onClick={() => setCompactMode(false)}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 transition ${
                !compactMode
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              Tabel
            </button>
          </div>
        </div>
      </div>

      {compactMode ? (
        <div className="grid grid-cols-1 gap-3 p-3.5 sm:grid-cols-2 lg:grid-cols-3 sm:p-4">
          {periods.map((p) => {
            const gaji40 = Math.round(p.jumlahBersih * 0.4);
            const pemilik60 = Math.round(p.jumlahBersih * 0.6);
            const estimasiTerima = gaji40 + (p.selisih < 0 ? p.selisih : 0);

            return (
              <div
                key={p.key}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs"
              >
                <div className="mb-2 flex items-center justify-between gap-2 border-b border-slate-200/80 pb-2">
                  <span className="font-extrabold text-slate-900">{p.label}</span>
                  <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                    {p.hariAktif}h{p.hariLibur > 0 ? ` · ${p.hariLibur}L` : ''}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Kotor</span>
                    <span className="font-semibold text-slate-700">
                      {formatRupiah(p.totalKotor)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Gas/Bsn</span>
                    <span className="font-semibold text-amber-700">
                      {formatRupiah(p.operasional)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Bersih</span>
                    <span className="font-bold text-slate-900">
                      {formatRupiah(p.jumlahBersih)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Pemilik 60%</span>
                    <span className="font-semibold text-teal-700">
                      {formatRupiah(pemilik60)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Gaji 40%</span>
                    <span className="font-bold text-indigo-700">
                      {formatRupiah(gaji40)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Selisih</span>
                    <span
                      className={`font-semibold ${
                        p.selisih < 0
                          ? 'text-rose-600'
                          : p.selisih > 0
                          ? 'text-amber-600'
                          : 'text-slate-400'
                      }`}
                    >
                      {p.selisih === 0 ? '-' : formatRupiah(p.selisih)}
                    </span>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between rounded-lg bg-emerald-600 px-3 py-1.5 text-white">
                  <span className="text-[11px] font-semibold">Terima Gaji</span>
                  <span className="text-sm font-extrabold">
                    {formatRupiah(estimasiTerima)}
                  </span>
                </div>
              </div>
            );
          })}
          {periods.length === 0 && (
            <p className="col-span-full py-8 text-center text-xs text-slate-400">
              Belum ada data pada bulan yang dipilih.
            </p>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Periode</th>
                <th className="px-2.5 py-2.5 text-center">Aktif</th>
                <th className="px-2.5 py-2.5 text-right">Kotor</th>
                <th className="px-2.5 py-2.5 text-right">Gas/Bsn</th>
                <th className="px-2.5 py-2.5 text-right">Bersih</th>
                <th className="px-2.5 py-2.5 text-right">Gaji 40%</th>
                <th className="px-2.5 py-2.5 text-right">Pemilik 60%</th>
                <th className="px-2.5 py-2.5 text-right">Selisih</th>
                <th className="px-4 py-2.5 text-right">Terima Gaji</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {periods.map((p) => {
                const gaji40 = Math.round(p.jumlahBersih * 0.4);
                const pemilik60 = Math.round(p.jumlahBersih * 0.6);
                const estimasiTerima = gaji40 + (p.selisih < 0 ? p.selisih : 0);
                return (
                  <tr key={p.key} className="hover:bg-slate-50/80">
                    <td className="px-4 py-2.5 font-semibold text-slate-900">
                      {p.label}
                    </td>
                    <td className="px-2.5 py-2.5 text-center text-[11px]">
                      <span className="inline-flex rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                        {p.hariAktif}h
                      </span>
                      {p.hariLibur > 0 && (
                        <span className="ml-1 inline-flex rounded-full bg-slate-100 px-1.5 py-0.5 font-medium text-slate-500">
                          {p.hariLibur}L
                        </span>
                      )}
                    </td>
                    <td className="px-2.5 py-2.5 text-right text-slate-700">
                      {formatRupiah(p.totalKotor)}
                    </td>
                    <td className="px-2.5 py-2.5 text-right text-amber-700">
                      {formatRupiah(p.operasional)}
                    </td>
                    <td className="px-2.5 py-2.5 text-right font-semibold text-slate-900">
                      {formatRupiah(p.jumlahBersih)}
                    </td>
                    <td className="px-2.5 py-2.5 text-right font-semibold text-indigo-700">
                      {formatRupiah(gaji40)}
                    </td>
                    <td className="px-2.5 py-2.5 text-right font-semibold text-teal-700">
                      {formatRupiah(pemilik60)}
                    </td>
                    <td
                      className={`px-2.5 py-2.5 text-right font-medium ${
                        p.selisih < 0
                          ? 'text-rose-600'
                          : p.selisih > 0
                          ? 'text-amber-600'
                          : 'text-slate-400'
                      }`}
                    >
                      {p.selisih === 0 ? '-' : formatRupiah(p.selisih)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-bold text-emerald-700">
                      {formatRupiah(estimasiTerima)}
                    </td>
                  </tr>
                );
              })}
              {periods.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-5 py-8 text-center text-slate-400">
                    Belum ada data pada bulan yang dipilih.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
