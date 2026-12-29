import {
  Wallet,
  Fuel,
  TrendingUp,
  UserCheck,
  Car,
  AlertTriangle,
} from 'lucide-react';
import { formatRupiah } from '../utils/formatters';

export default function KpiCards({ stats }) {
  const cards = [
    {
      title: 'Pendapatan Kotor',
      value: formatRupiah(stats.totalKotor),
      sub: `Grab ${formatRupiah(stats.totalGrab)} · Bonus/Maxim ${formatRupiah(stats.totalBonus)}`,
      icon: Wallet,
      color: 'bg-blue-50 text-blue-600',
      border: 'border-blue-100',
    },
    {
      title: 'Biaya Gas & Bensin',
      value: formatRupiah(stats.totalOperasional),
      sub: `Gas ${formatRupiah(stats.totalGas)} · Bensin ${formatRupiah(stats.totalBensin)}`,
      icon: Fuel,
      color: 'bg-amber-50 text-amber-600',
      border: 'border-amber-100',
    },
    {
      title: 'Pendapatan Bersih',
      value: formatRupiah(stats.totalBersih),
      sub: `Rata-rata ${formatRupiah(stats.avgHarian)} / hari aktif (${stats.hariAktif} hari)`,
      icon: TrendingUp,
      color: 'bg-emerald-50 text-emerald-600',
      border: 'border-emerald-100',
    },
    {
      title: 'Gaji Driver (40%)',
      value: formatRupiah(stats.gajiDriver),
      sub: '40% dari total pendapatan bersih',
      icon: UserCheck,
      color: 'bg-indigo-50 text-indigo-600',
      border: 'border-indigo-100',
    },
    {
      title: 'Bagian Pemilik (60%)',
      value: formatRupiah(stats.bagianPemilik),
      sub: `Sisih 20% perawatan: ${formatRupiah(Math.round(stats.bagianPemilik * 0.2))}`,
      icon: Car,
      color: 'bg-teal-50 text-teal-600',
      border: 'border-teal-100',
    },
    {
      title: 'Selisih / Hari Libur',
      value: formatRupiah(stats.totalSelisih),
      sub: `${stats.hariSelisih} hari selisih/tdk setor · ${stats.hariLibur} hari libur`,
      icon: AlertTriangle,
      color: stats.totalSelisih < 0 ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-600',
      border: stats.totalSelisih < 0 ? 'border-rose-200' : 'border-slate-200',
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.title}
            className={`rounded-2xl border ${card.border} bg-white p-5 shadow-xs transition hover:shadow-sm`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {card.title}
                </p>
                <p className="mt-2 truncate text-2xl font-bold text-slate-900">
                  {card.value}
                </p>
                <p className="mt-1.5 text-xs text-slate-500">{card.sub}</p>
              </div>
              <div className={`shrink-0 rounded-xl p-2.5 ${card.color}`}>
                <Icon className="h-5 w-5" />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
