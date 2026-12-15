import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { formatRupiah, formatShortRupiah } from '../utils/formatters';

const PIE_COLORS = ['#0d9488', '#4f46e5', '#f59e0b'];

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-lg">
      <p className="mb-1.5 font-semibold text-slate-800">{label}</p>
      {payload.map((entry) => (
        <div key={entry.name} className="flex items-center justify-between gap-4 py-0.5">
          <span className="flex items-center gap-1.5 text-slate-600">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: entry.color }}
            />
            {entry.name}
          </span>
          <span className="font-semibold text-slate-900">
            {formatRupiah(entry.value)}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function ChartsSection({ chartData, isMonthlyView, stats }) {
  const pieData = [
    { name: 'Pemilik (60%)', value: Math.max(0, stats.bagianPemilik) },
    { name: 'Gaji Driver (40%)', value: Math.max(0, stats.gajiDriver) },
    { name: 'Gas & Bensin', value: Math.max(0, stats.totalOperasional) },
  ].filter((d) => d.value > 0);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {isMonthlyView
                ? 'Tren Pendapatan & Biaya Bulanan'
                : 'Tren Pendapatan & Biaya Harian'}
            </h2>
            <p className="text-xs text-slate-500">
              Perbandingan pendapatan kotor, operasional (gas + bensin), dan hasil bersih
            </p>
          </div>
        </div>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v) => formatShortRupiah(v).replace('Rp ', '')}
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
                width={58}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
              <Bar dataKey="kotor" name="Pendapatan Kotor" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              <Bar dataKey="operasional" name="Gas & Bensin" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              <Bar dataKey="bersih" name="Pendapatan Bersih" fill="#10b981" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="text-base font-bold text-slate-900">Proporsi Pembagian</h2>
        <p className="text-xs text-slate-500">
          Alokasi dari total pendapatan kotor
        </p>

        <div className="my-auto h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={pieData}
                cx="50%"
                cy="50%"
                innerRadius={56}
                outerRadius={84}
                paddingAngle={3}
                dataKey="value"
              >
                {pieData.map((entry, idx) => (
                  <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(val) => formatRupiah(val)} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-2 space-y-2 border-t border-slate-100 pt-3">
          {pieData.map((item, idx) => {
            const pct =
              stats.totalKotor > 0
                ? ((item.value / stats.totalKotor) * 100).toFixed(1)
                : '0.0';
            return (
              <div key={item.name} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 font-medium text-slate-700">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                  />
                  {item.name}
                </span>
                <span className="font-semibold text-slate-900">
                  {formatRupiah(item.value)}{' '}
                  <span className="font-normal text-slate-400">({pct}%)</span>
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
