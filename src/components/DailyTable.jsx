import { useState } from 'react';
import { Search, Plus, Pencil, Trash2, Image as ImageIcon, X } from 'lucide-react';
import { formatDateID, formatRupiah } from '../utils/formatters';

const STATUS_BADGES = {
  Lunas: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Selisih: 'bg-amber-50 text-amber-700 ring-amber-200',
  'Tidak Setor': 'bg-rose-50 text-rose-700 ring-rose-200',
  Libur: 'bg-slate-100 text-slate-600 ring-slate-200',
};

export default function DailyTable({ records, onAdd, onEdit, onDelete, driverNames = {} }) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [previewRecord, setPreviewRecord] = useState(null);
  const pageSize = 20;

  const filtered = records
    .filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        r.tanggal.includes(q) ||
        formatDateID(r.tanggal).toLowerCase().includes(q) ||
        (r.keterangan || '').toLowerCase().includes(q) ||
        (driverNames[r.driverId] || '').toLowerCase().includes(q) ||
        r.status.toLowerCase().includes(q)
      );
    })
    .slice()
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal));

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Catatan Setoran Harian
          </h2>
          <p className="text-xs text-slate-500">
            Menampilkan {filtered.length} baris data harian
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari tanggal / driver / keterangan..."
              className="w-52 rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs text-slate-800 outline-none focus:border-indigo-400 focus:bg-white"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-indigo-400 focus:bg-white"
          >
            <option value="ALL">Semua Status</option>
            <option value="Lunas">Lunas</option>
            <option value="Selisih">Selisih</option>
            <option value="Tidak Setor">Tidak Setor</option>
            <option value="Libur">Libur</option>
          </select>

          <button
            onClick={onAdd}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Tambah Harian
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[980px] text-left text-xs sm:text-sm">
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-4 py-3">Tanggal</th>
              <th className="px-3 py-3">Driver</th>
              <th className="px-3 py-3 text-right">Grab</th>
              <th className="px-3 py-3 text-right">Bonus/Maxim</th>
              <th className="px-3 py-3 text-right">Gas</th>
              <th className="px-3 py-3 text-right">Bensin</th>
              <th className="px-3 py-3 text-right">Bersih</th>
              <th className="px-3 py-3 text-right">Ovo TF</th>
              <th className="px-3 py-3 text-right">Selisih</th>
              <th className="px-3 py-3 text-center">Status</th>
              <th className="px-3 py-3 text-center">Bukti Foto</th>
              <th className="px-3 py-3">Keterangan</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {paged.map((r) => {
              const hasPhotos = Boolean(r.screenshotApp || r.buktiTfImg);
              return (
                <tr key={r.id} className="hover:bg-slate-50/80">
                  <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-900">
                    {formatDateID(r.tanggal)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-slate-700">
                    {driverNames[r.driverId] || '-'}
                  </td>
                  <td className="px-3 py-3 text-right text-slate-700">
                    {r.grab ? formatRupiah(r.grab) : '-'}
                  </td>
                  <td className="px-3 py-3 text-right text-slate-700">
                    {r.bonus ? formatRupiah(r.bonus) : '-'}
                  </td>
                  <td className="px-3 py-3 text-right text-amber-700">
                    {r.gas ? formatRupiah(r.gas) : '-'}
                  </td>
                  <td className="px-3 py-3 text-right text-amber-700">
                    {r.bensin ? formatRupiah(r.bensin) : '-'}
                  </td>
                  <td className="px-3 py-3 text-right font-semibold text-emerald-700">
                    {formatRupiah(r.jumlah)}
                  </td>
                  <td className="px-3 py-3 text-right text-slate-700">
                    {r.ovoTf ? formatRupiah(r.ovoTf) : '-'}
                  </td>
                  <td
                    className={`px-3 py-3 text-right font-medium ${
                      r.selisih < 0
                        ? 'text-rose-600'
                        : r.selisih > 0
                        ? 'text-amber-600'
                        : 'text-slate-400'
                    }`}
                  >
                    {r.selisih === 0 ? '-' : formatRupiah(r.selisih)}
                  </td>
                  <td className="px-3 py-3 text-center">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                        STATUS_BADGES[r.status] || STATUS_BADGES.Lunas
                      }`}
                    >
                      {r.status}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-center">
                    {hasPhotos ? (
                      <button
                        onClick={() => setPreviewRecord(r)}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                      >
                        <ImageIcon className="h-3.5 w-3.5" />
                        Lihat ({(r.screenshotApp ? 1 : 0) + (r.buktiTfImg ? 1 : 0)})
                      </button>
                    ) : (
                      <span className="text-xs text-slate-300">-</span>
                    )}
                  </td>
                  <td
                    className="max-w-[160px] truncate px-3 py-3 text-xs text-slate-500"
                    title={r.keterangan}
                  >
                    {r.keterangan || '-'}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <button
                      onClick={() => onEdit(r)}
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-indigo-50 hover:text-indigo-600"
                      title="Edit"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => onDelete(r.id)}
                      className="ml-1 rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                      title="Hapus"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
            {paged.length === 0 && (
              <tr>
                <td colSpan={13} className="px-4 py-10 text-center text-slate-400">
                  Tidak ada data yang cocok dengan filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-600">
          <span>
            Halaman {safePage} dari {totalPages} ({filtered.length} data)
          </span>
          <div className="flex gap-1.5">
            <button
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-40"
            >
              Sebelumnya
            </button>
            <button
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-40"
            >
              Berikutnya
            </button>
          </div>
        </div>
      )}

      {previewRecord && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-xs"
          onClick={() => setPreviewRecord(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Bukti Setoran — {formatDateID(previewRecord.tanggal)}
                </h3>
                <p className="text-xs text-slate-500">
                  Bersih {formatRupiah(previewRecord.jumlah)} · Transfer {formatRupiah(previewRecord.ovoTf)}
                </p>
              </div>
              <button
                onClick={() => setPreviewRecord(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {previewRecord.screenshotApp && (
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                  <p className="border-b border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700">
                    Screenshot Aplikasi (Grab / Maxim)
                  </p>
                  <img
                    src={previewRecord.screenshotApp}
                    alt="Screenshot Aplikasi"
                    className="max-h-[60vh] w-full object-contain p-2"
                  />
                </div>
              )}
              {previewRecord.buktiTfImg && (
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                  <p className="border-b border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700">
                    Bukti Transfer (OVO / Bank)
                  </p>
                  <img
                    src={previewRecord.buktiTfImg}
                    alt="Bukti Transfer"
                    className="max-h-[60vh] w-full object-contain p-2"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
