import { useState, useMemo } from 'react';
import {
  MapPin,
  Upload,
  Plus,
  ExternalLink,
  CheckCircle2,
  Trash2,
  Navigation,
  Route,
  Wallet,
  Info,
  ShieldCheck,
  Filter,
} from 'lucide-react';
import { formatDateID, formatRupiah } from '../utils/formatters';
import { parseGoogleTimelineJson, parseTripsCsv } from '../utils/timelineParser';

const SOURCE_LABELS = {
  family_link: 'Google Family Link',
  maps_timeline: 'Google Maps Timeline',
  manual: 'Input Manual',
};

const SOURCE_BADGES = {
  family_link: 'bg-blue-50 text-blue-700 ring-blue-200',
  maps_timeline: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  manual: 'bg-slate-100 text-slate-700 ring-slate-200',
};

function buildGoogleMapsUrl(trip) {
  if (trip.liveShareUrl && trip.liveShareUrl.startsWith('http')) {
    return trip.liveShareUrl;
  }
  if (Array.isArray(trip.titikLokasi) && trip.titikLokasi.length > 0) {
    const first = trip.titikLokasi[0];
    const last = trip.titikLokasi[trip.titikLokasi.length - 1];
    if (trip.titikLokasi.length > 1 && (first.lat !== last.lat || first.lng !== last.lng)) {
      return `https://www.google.com/maps/dir/?api=1&origin=${first.lat},${first.lng}&destination=${last.lat},${last.lng}`;
    }
    return `https://www.google.com/maps/search/?api=1&query=${first.lat},${first.lng}`;
  }
  if (trip.startLocation && trip.endLocation) {
    return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(trip.startLocation)}&destination=${encodeURIComponent(trip.endLocation)}`;
  }
  if (trip.startLocation) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(trip.startLocation)}`;
  }
  return '';
}

export default function TripHistoryTab({
  trips,
  records,
  onAddTrip,
  onImportTrips,
  onVerifyTrip,
  onDeleteTrip,
}) {
  const today = new Date().toISOString().slice(0, 10);

  // Filters
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [driverFilter, setDriverFilter] = useState('ALL');
  const [sourceFilter, setSourceFilter] = useState('ALL');

  // Form state
  const [driverName, setDriverName] = useState('Pak Anang');
  const [tanggal, setTanggal] = useState(today);
  const [sumber, setSumber] = useState('family_link');
  const [jamMulai, setJamMulai] = useState('07:00');
  const [jamSelesai, setJamSelesai] = useState('19:00');
  const [startLocation, setStartLocation] = useState('');
  const [endLocation, setEndLocation] = useState('');
  const [jarakKm, setJarakKm] = useState('');
  const [routeSummary, setRouteSummary] = useState('');
  const [liveShareUrl, setLiveShareUrl] = useState('');
  const [catatan, setCatatan] = useState('');
  const [importError, setImportError] = useState('');
  const [importing, setImporting] = useState(false);

  const recordByDate = useMemo(() => {
    const map = new Map();
    for (const r of records) {
      map.set(r.tanggal, r);
    }
    return map;
  }, [records]);

  const driverNames = useMemo(() => {
    const set = new Set(['Pak Anang']);
    for (const t of trips) {
      if (t.driverName) set.add(t.driverName);
    }
    return Array.from(set);
  }, [trips]);

  const filteredTrips = useMemo(() => {
    return trips
      .filter((t) => {
        if (startDate && t.tanggal < startDate) return false;
        if (endDate && t.tanggal > endDate) return false;
        if (driverFilter !== 'ALL' && t.driverName !== driverFilter) return false;
        if (sourceFilter !== 'ALL' && t.sumber !== sourceFilter) return false;
        return true;
      })
      .slice()
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [trips, startDate, endDate, driverFilter, sourceFilter]);

  const summary = useMemo(() => {
    let totalJarak = 0;
    let totalSetoran = 0;
    let verifiedCount = 0;

    for (const t of filteredTrips) {
      totalJarak += Number(t.jarakKm) || 0;
      const matchedRecord = recordByDate.get(t.tanggal);
      const setoran =
        t.setoranAmount !== null && t.setoranAmount !== undefined
          ? Number(t.setoranAmount)
          : matchedRecord?.jumlah || 0;
      totalSetoran += setoran;
      if (t.status === 'verified') verifiedCount += 1;
    }

    return {
      totalPerjalanan: filteredTrips.length,
      totalJarak: Number(totalJarak.toFixed(1)),
      totalSetoran,
      verifiedCount,
    };
  }, [filteredTrips, recordByDate]);

  const handleTimelineUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError('');
    setImporting(true);
    try {
      const text = await file.text();
      const isCsv = file.name.toLowerCase().endsWith('.csv');
      const parsed = isCsv ? parseTripsCsv(text) : parseGoogleTimelineJson(text);
      if (parsed.length === 0) {
        setImportError(
          'Tidak ditemukan data lokasi yang valid di file tersebut. Pastikan format JSON Google Maps Timeline atau CSV bertanggal YYYY-MM-DD.'
        );
      } else {
        const enriched = parsed.map((t) => ({
          ...t,
          driverName: t.driverName || driverName.trim() || 'Pak Anang',
          setoranAmount: recordByDate.get(t.tanggal)?.jumlah ?? null,
        }));
        await onImportTrips(enriched);
      }
    } catch (err) {
      setImportError(`Gagal membaca file: ${err.message}`);
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    if (!tanggal) return;

    const matchedRecord = recordByDate.get(tanggal);
    const newTrip = {
      id: `trip-${Date.now()}`,
      driverId: (driverName || 'driver-utama').toLowerCase().replace(/\s+/g, '-'),
      driverName: driverName.trim() || 'Pak Anang',
      tanggal,
      jamMulai,
      jamSelesai,
      startLocation: startLocation.trim(),
      endLocation: endLocation.trim(),
      jarakKm: jarakKm ? Number(jarakKm) : 0,
      routeSummary:
        routeSummary.trim() ||
        [startLocation.trim(), endLocation.trim()].filter(Boolean).join(' → '),
      sumber,
      setoranAmount: matchedRecord ? matchedRecord.jumlah : null,
      status: 'draft',
      jumlahPerjalanan: 1,
      titikLokasi: [],
      liveShareUrl: liveShareUrl.trim(),
      catatan: catatan.trim(),
    };

    await onAddTrip(newTrip);
    setStartLocation('');
    setEndLocation('');
    setJarakKm('');
    setRouteSummary('');
    setLiveShareUrl('');
    setCatatan('');
  };

  return (
    <div className="space-y-6">
      {/* Info Banner Integrasi Google Family Link & Maps Timeline */}
      <div className="rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4 text-xs text-slate-700">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
            <div>
              <p className="font-bold text-slate-900">
                Integrasi Google Family Link &amp; Google Maps Timeline (Khusus Pemilik)
              </p>
              <p className="mt-0.5 leading-relaxed text-slate-600">
                Google Family Link &amp; Google Maps Timeline tidak menyediakan API otomatis untuk aplikasi luar.
                Gunakan <strong>Import JSON Timeline</strong> untuk sinkronisasi riwayat rute harian dari HP, atau tempel{' '}
                <strong>Link Lokasi Google Family Link / Share Live Maps</strong> di form bawah.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <a
              href="https://families.google.com/families"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 ring-1 ring-blue-200 hover:bg-blue-50"
            >
              <Navigation className="h-3.5 w-3.5" />
              Buka Google Family Link
              <ExternalLink className="h-3 w-3" />
            </a>
            <a
              href="https://timeline.google.com/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-50"
            >
              <MapPin className="h-3.5 w-3.5" />
              Buka Maps Timeline
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </div>

      {/* Ringkasan di Atas Tabel */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Perjalanan
            </p>
            <Route className="h-5 w-5 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {summary.totalPerjalanan} Hari
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {summary.verifiedCount} terverifikasi · {summary.totalPerjalanan - summary.verifiedCount} draft
          </p>
        </div>

        <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Jarak Tempuh
            </p>
            <Navigation className="h-5 w-5 text-blue-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-blue-700">
            {summary.totalJarak.toLocaleString('id-ID')} km
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Akumulasi dari filter yang aktif
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Setoran Terkait
            </p>
            <Wallet className="h-5 w-5 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-emerald-700">
            {formatRupiah(summary.totalSetoran)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Dicocokkan otomatis dengan tanggal setoran
          </p>
        </div>
      </div>

      {/* Panel Input & Import Timeline */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Form Input / Import */}
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Import / Catat Riwayat Lokasi
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Upload file ekspor Google Maps Timeline (.json) atau input manual dari Family Link
            </p>
          </div>

          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/50 px-4 py-5 text-center transition hover:bg-emerald-50">
            <Upload className="mb-1.5 h-6 w-6 text-emerald-600" />
            <span className="text-xs font-bold text-emerald-800">
              {importing ? 'Memproses file...' : 'Import JSON / CSV Google Timeline'}
            </span>
            <span className="mt-0.5 text-[11px] text-emerald-700/80">
              Mendukung Timeline.json, Takeout, Records.json &amp; CSV
            </span>
            <input
              type="file"
              accept=".json,.csv,application/json,text/csv"
              onChange={handleTimelineUpload}
              disabled={importing}
              className="hidden"
            />
          </label>

          {importError && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600">
              {importError}
            </p>
          )}

          <form onSubmit={handleManualSubmit} className="space-y-3 border-t border-slate-100 pt-4">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Nama Driver
                </label>
                <input
                  type="text"
                  required
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                />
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
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Sumber Data
              </label>
              <select
                value={sumber}
                onChange={(e) => setSumber(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium outline-none focus:border-indigo-500"
              >
                <option value="family_link">Google Family Link</option>
                <option value="maps_timeline">Google Maps Timeline</option>
                <option value="manual">Input Manual</option>
              </select>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Jam Mulai
                </label>
                <input
                  type="time"
                  value={jamMulai}
                  onChange={(e) => setJamMulai(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Jam Selesai
                </label>
                <input
                  type="time"
                  value={jamSelesai}
                  onChange={(e) => setJamSelesai(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Jarak (km)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  placeholder="45.5"
                  value={jarakKm}
                  onChange={(e) => setJarakKm(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Lokasi Awal
                </label>
                <input
                  type="text"
                  placeholder="Misal: Araya Malang"
                  value={startLocation}
                  onChange={(e) => setStartLocation(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Lokasi Akhir
                </label>
                <input
                  type="text"
                  placeholder="Misal: Batu / Stasiun"
                  value={endLocation}
                  onChange={(e) => setEndLocation(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Link Google Maps / Family Link (Opsional)
              </label>
              <input
                type="url"
                placeholder="https://maps.app.goo.gl/..."
                value={liveShareUrl}
                onChange={(e) => setLiveShareUrl(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Ringkasan Rute / Catatan
              </label>
              <input
                type="text"
                placeholder="Misal: Narik area Kota Malang – Batu"
                value={routeSummary}
                onChange={(e) => setRouteSummary(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
              />
            </div>

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              Simpan Riwayat Perjalanan
            </button>
          </form>
        </div>

        {/* Tabel Riwayat Perjalanan */}
        <div className="rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Tabel Riwayat Perjalanan Driver
              </h2>
              <p className="text-xs text-slate-500">
                Menampilkan {filteredTrips.length} catatan perjalanan
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <Filter className="h-3.5 w-3.5 text-slate-400" />
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs outline-none focus:border-indigo-400"
                  title="Dari tanggal"
                />
                <span className="text-xs text-slate-400">–</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs outline-none focus:border-indigo-400"
                  title="Sampai tanggal"
                />
              </div>

              <select
                value={driverFilter}
                onChange={(e) => setDriverFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-indigo-400"
              >
                <option value="ALL">Semua Driver</option>
                {driverNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>

              <select
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-indigo-400"
              >
                <option value="ALL">Semua Sumber</option>
                <option value="family_link">Google Family Link</option>
                <option value="maps_timeline">Google Maps Timeline</option>
                <option value="manual">Input Manual</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Tanggal &amp; Driver</th>
                  <th className="px-3 py-3">Jam &amp; Rute</th>
                  <th className="px-3 py-3 text-right">Jarak</th>
                  <th className="px-3 py-3 text-right">Setoran</th>
                  <th className="px-3 py-3 text-center">Sumber</th>
                  <th className="px-3 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTrips.map((t) => {
                  const matchedRecord = recordByDate.get(t.tanggal);
                  const setoran =
                    t.setoranAmount !== null && t.setoranAmount !== undefined
                      ? Number(t.setoranAmount)
                      : matchedRecord?.jumlah || 0;
                  const mapsUrl = buildGoogleMapsUrl(t);
                  const isVerified = t.status === 'verified';

                  return (
                    <tr key={t.id} className="hover:bg-slate-50/80">
                      <td className="whitespace-nowrap px-4 py-3">
                        <p className="font-bold text-slate-900">
                          {formatDateID(t.tanggal)}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {t.driverName || 'Pak Anang'}
                        </p>
                      </td>
                      <td className="max-w-[230px] px-3 py-3">
                        <p className="font-semibold text-slate-800">
                          {t.jamMulai || '--:--'} – {t.jamSelesai || '--:--'}
                        </p>
                        <p className="truncate text-[11px] text-slate-500" title={t.routeSummary || t.catatan}>
                          {t.routeSummary ||
                            [t.startLocation, t.endLocation].filter(Boolean).join(' → ') ||
                            t.catatan ||
                            '-'}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right font-bold text-blue-700">
                        {t.jarakKm ? `${t.jarakKm} km` : '-'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right font-semibold text-emerald-700">
                        {setoran ? formatRupiah(setoran) : '-'}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${
                            SOURCE_BADGES[t.sumber] || SOURCE_BADGES.manual
                          }`}
                        >
                          {SOURCE_LABELS[t.sumber] || t.sumber}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-center">
                        {isVerified ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                            <CheckCircle2 className="h-3 w-3" /> Verified
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-amber-200">
                            Draft
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {mapsUrl && (
                            <a
                              href={mapsUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                              title="Buka di Google Maps"
                            >
                              <MapPin className="h-3 w-3" />
                              Maps
                            </a>
                          )}
                          {!isVerified && (
                            <button
                              onClick={() => onVerifyTrip(t.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                              title="Verifikasi perjalanan ini"
                            >
                              <ShieldCheck className="h-3 w-3" />
                              Verifikasi
                            </button>
                          )}
                          <button
                            onClick={() => onDeleteTrip(t.id)}
                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                            title="Hapus"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredTrips.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                      <MapPin className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                      <p className="text-sm font-semibold text-slate-500">
                        Belum ada riwayat perjalanan
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        Import file JSON Google Maps Timeline atau catat manual dari Google Family Link di sebelah kiri.
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
