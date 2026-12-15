import { CalendarDays } from 'lucide-react';
import { formatRupiah, getPayrollPeriod } from '../utils/formatters';

export default function PayrollSummary({ records }) {
  const periodMap = new Map();

  for (const r of records) {
    const p = getPayrollPeriod(r.tanggal);
    if (!periodMap.has(p.key)) {
      periodMap.set(p.key, {
        ...p,
        hariAktif: 0,
        hariLibur: 0,
        totalKotor: 0,
        operasional: 0,
        jumlahBersih: 0,
        ovoTf: 0,
        selisih: 0,
      });
    }
    const item = periodMap.get(p.key);
    if (r.total > 0) item.hariAktif += 1;
    else item.hariLibur += 1;
    item.totalKotor += r.total;
    item.operasional += r.gas + r.bensin;
    item.jumlahBersih += r.jumlah;
    item.ovoTf += r.ovoTf;
    item.selisih += r.selisih;
  }

  const periods = Array.from(periodMap.values()).sort((a, b) =>
    b.key.localeCompare(a.key)
  );

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <div className="rounded-lg bg-indigo-50 p-2 text-indigo-600">
            <CalendarDays className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Rekap Gajian Per 10 Hari
            </h2>
            <p className="text-xs text-slate-500">
              Sesuai cut-off Excel: Periode 1 (30/31–9), Periode 2 (10–19), Periode 3 (20–29) · Driver 40% / Pemilik 60%
            </p>
          </div>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
          {periods.length} Periode
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-5 py-3">Periode</th>
              <th className="px-4 py-3 text-center">Aktif / Libur</th>
              <th className="px-4 py-3 text-right">Total Kotor</th>
              <th className="px-4 py-3 text-right">Gas &amp; Bensin</th>
              <th className="px-4 py-3 text-right">Setoran Bersih</th>
              <th className="px-4 py-3 text-right">Gaji Driver (40%)</th>
              <th className="px-4 py-3 text-right">Pemilik (60%)</th>
              <th className="px-4 py-3 text-right">Selisih TF</th>
              <th className="px-5 py-3 text-right">Estimasi Terima</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {periods.map((p) => {
              const gaji40 = Math.round(p.jumlahBersih * 0.4);
              const pemilik60 = Math.round(p.jumlahBersih * 0.6);
              const estimasiTerima = gaji40 + (p.selisih < 0 ? p.selisih : 0);
              return (
                <tr key={p.key} className="hover:bg-slate-50/80">
                  <td className="px-5 py-3.5 font-semibold text-slate-900">
                    {p.label}
                  </td>
                  <td className="px-4 py-3.5 text-center text-xs">
                    <span className="inline-flex rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                      {p.hariAktif}h
                    </span>
                    {p.hariLibur > 0 && (
                      <span className="ml-1 inline-flex rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-500">
                        {p.hariLibur} libur
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-right text-slate-700">
                    {formatRupiah(p.totalKotor)}
                  </td>
                  <td className="px-4 py-3.5 text-right text-amber-700">
                    {formatRupiah(p.operasional)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-semibold text-slate-900">
                    {formatRupiah(p.jumlahBersih)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-semibold text-indigo-700">
                    {formatRupiah(gaji40)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-semibold text-teal-700">
                    {formatRupiah(pemilik60)}
                  </td>
                  <td
                    className={`px-4 py-3.5 text-right font-medium ${
                      p.selisih < 0
                        ? 'text-rose-600'
                        : p.selisih > 0
                        ? 'text-amber-600'
                        : 'text-slate-400'
                    }`}
                  >
                    {p.selisih === 0 ? '-' : formatRupiah(p.selisih)}
                  </td>
                  <td className="px-5 py-3.5 text-right font-bold text-emerald-700">
                    {formatRupiah(estimasiTerima)}
                  </td>
                </tr>
              );
            })}
            {periods.length === 0 && (
              <tr>
                <td colSpan={9} className="px-5 py-10 text-center text-slate-400">
                  Belum ada data pada bulan yang dipilih.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
