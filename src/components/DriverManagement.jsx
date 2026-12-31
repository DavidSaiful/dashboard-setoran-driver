import { useMemo, useState } from 'react';
import { Plus, Pencil, Power, X, Users, RefreshCw, Search } from 'lucide-react';
import { createDriver, updateDriver } from '../lib/driversApi';
import { formatDateID } from '../utils/formatters';

const EMPTY = { name: '', phone: '', vehicle_plate: '', email: '' };

export default function DriverManagement({ drivers, error, records, onReload, showToast }) {
  const [editing, setEditing] = useState(null); // null | 'new' | driver
  const [form, setForm] = useState(EMPTY);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [filter, setFilter] = useState('all'); // all | active | inactive
  const [search, setSearch] = useState('');

  const stats = useMemo(() => {
    const map = new Map();
    for (const r of records) {
      if (!r.driverId) continue;
      const s = map.get(r.driverId) || { count: 0, last: '' };
      s.count += 1;
      if (r.tanggal > s.last) s.last = r.tanggal;
      map.set(r.driverId, s);
    }
    return map;
  }, [records]);

  const q = search.trim().toLowerCase();
  const shown = drivers.filter((d) => {
    if (filter === 'active' && !d.is_active) return false;
    if (filter === 'inactive' && d.is_active) return false;
    if (!q) return true;
    return (
      (d.name || '').toLowerCase().includes(q) ||
      (d.vehicle_plate || '').toLowerCase().includes(q) ||
      (d.phone || '').toLowerCase().includes(q) ||
      (d.email || '').toLowerCase().includes(q)
    );
  });

  const openNew = () => {
    setForm(EMPTY);
    setFormError('');
    setEditing('new');
  };

  const openEdit = (d) => {
    setForm({
      name: d.name || '',
      phone: d.phone || '',
      vehicle_plate: d.vehicle_plate || '',
      email: d.email || '',
    });
    setFormError('');
    setEditing(d);
  };

  const setField = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSave = async (e) => {
    e.preventDefault();
    const cleanName = form.name.trim().replace(/\s+/g, ' ');
    if (!cleanName) {
      setFormError('Nama driver wajib diisi.');
      return;
    }
    const exceptId = editing && editing !== 'new' ? editing.id : null;
    const dup = drivers.find(
      (d) => d.id !== exceptId && (d.name || '').trim().replace(/\s+/g, ' ').toLowerCase() === cleanName.toLowerCase()
    );
    if (dup) {
      setFormError(
        dup.is_active === false
          ? `Driver bernama "${dup.name}" sudah ada dengan status Nonaktif. Silakan aktifkan kembali di daftar driver.`
          : `Driver bernama "${dup.name}" sudah ada.`
      );
      return;
    }
    const payload = { ...form, name: cleanName };
    setSaving(true);
    setFormError('');
    try {
      if (editing === 'new') {
        await createDriver(payload);
        showToast(`Driver "${cleanName}" ditambahkan.`);
      } else {
        await updateDriver(editing.id, payload);
        showToast(`Data driver "${cleanName}" diperbarui.`);
      }
      setEditing(null);
      await onReload();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (d) => {
    if (d.is_active) {
      const ok = window.confirm(
        `Nonaktifkan "${d.name}"?\n\nDriver tidak akan muncul di form input setoran. ` +
          'Semua riwayat laporannya tetap tersimpan, dan bisa diaktifkan lagi kapan saja.'
      );
      if (!ok) return;
    }
    setBusyId(d.id);
    try {
      await updateDriver(d.id, { is_active: !d.is_active });
      showToast(d.is_active ? `"${d.name}" dinonaktifkan.` : `"${d.name}" diaktifkan kembali.`);
      await onReload();
    } catch (err) {
      showToast(`Gagal mengubah status: ${err.message}`);
    } finally {
      setBusyId('');
    }
  };

  const inputCls =
    'w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500';

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Manajemen Driver</h2>
            <p className="text-xs text-slate-500">
              {drivers.filter((d) => d.is_active).length} aktif · {drivers.filter((d) => !d.is_active).length} nonaktif
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama / plat / HP..."
              className="w-44 rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-8 text-xs font-medium text-slate-700 outline-none focus:border-indigo-400 focus:bg-white sm:w-52"
            />
          </div>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-indigo-400"
          >
            <option value="all">Semua status</option>
            <option value="active">Aktif</option>
            <option value="inactive">Nonaktif</option>
          </select>
          <button
            onClick={onReload}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Muat ulang
          </button>
          <button
            onClick={openNew}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Driver
          </button>
        </div>
      </div>

      {error && (
        <p className="m-5 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
          Gagal memuat daftar driver: {error}
        </p>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-4 py-3">Nama</th>
              <th className="px-3 py-3">No. HP</th>
              <th className="px-3 py-3">Plat</th>
              <th className="px-3 py-3 text-center">Status</th>
              <th className="px-3 py-3 text-right">Laporan</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {shown.map((d) => {
              const s = stats.get(d.id);
              return (
                <tr key={d.id} className={`hover:bg-slate-50/80 ${d.is_active ? '' : 'opacity-70'}`}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{d.name}</p>
                    {d.email && <p className="text-xs text-slate-500">{d.email}</p>}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-slate-700">{d.phone || '-'}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-slate-700">{d.vehicle_plate || '-'}</td>
                  <td className="px-3 py-3 text-center">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ${
                        d.is_active
                          ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                          : 'bg-slate-100 text-slate-600 ring-slate-200'
                      }`}
                    >
                      {d.is_active ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right text-xs text-slate-600">
                    {s ? (
                      <>
                        <b className="text-slate-900">{s.count}</b> hari
                        <span className="block text-slate-400">terakhir {formatDateID(s.last)}</span>
                      </>
                    ) : (
                      '-'
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <button
                      onClick={() => openEdit(d)}
                      className="mr-1 inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      onClick={() => handleToggle(d)}
                      disabled={busyId === d.id}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50 ${
                        d.is_active
                          ? 'border-rose-200 text-rose-600 hover:bg-rose-50'
                          : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                      }`}
                    >
                      <Power className="h-3.5 w-3.5" />
                      {d.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                  </td>
                </tr>
              );
            })}
            {shown.length === 0 && !error && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                  Belum ada driver pada filter ini.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="my-8 w-full max-w-md rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <h3 className="text-base font-bold text-slate-900">
                {editing === 'new' ? 'Tambah Driver' : 'Edit Driver'}
              </h3>
              <button
                onClick={() => setEditing(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4 p-6">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Nama <span className="text-rose-500">*</span>
                </label>
                <input
                  required
                  maxLength={100}
                  value={form.name}
                  onChange={setField('name')}
                  className={inputCls}
                  autoFocus
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">No. HP</label>
                  <input
                    type="tel"
                    inputMode="tel"
                    maxLength={30}
                    value={form.phone}
                    onChange={setField('phone')}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Plat Kendaraan</label>
                  <input
                    maxLength={20}
                    value={form.vehicle_plate}
                    onChange={setField('vehicle_plate')}
                    className={`${inputCls} uppercase`}
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Email</label>
                <input
                  type="email"
                  maxLength={120}
                  value={form.email}
                  onChange={setField('email')}
                  className={inputCls}
                />
              </div>

              {formError && (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {saving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
