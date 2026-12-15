import { useState, useMemo, useEffect } from 'react';
import {
  LayoutDashboard,
  CalendarDays,
  Table2,
  Receipt,
  Upload,
  Download,
  CarFront,
  Filter,
  Link2,
  Smartphone,
  Cloud,
  CloudOff,
  Lock,
  FileSpreadsheet,
} from 'lucide-react';
import { RAW_EXCEL_CSV, INITIAL_DEBTS } from './data/rawExcelData';
import { parseCsvText, exportRecordsToExcel } from './utils/excelParser';
import { formatMonthLabel, formatMonthShort, getPayrollPeriod } from './utils/formatters';
import {
  isSupabaseConfigured,
  supabase,
  fetchAllRecords,
  upsertRecord,
  upsertRecordsBulk,
  replaceAllRecordsCloud,
  deleteRecordById,
  fetchAllDebts,
  syncDebtsCloud,
  dbToRecord,
} from './lib/supabase';
import {
  GOOGLE_SHEET_VIEW_URL,
  syncRecordToGoogleSheet,
} from './lib/googleSheets';
import KpiCards from './components/KpiCards';
import ChartsSection from './components/ChartsSection';
import PayrollSummary from './components/PayrollSummary';
import DailyTable from './components/DailyTable';
import DebtTracker from './components/DebtTracker';
import EntryModal from './components/EntryModal';
import ImportModal from './components/ImportModal';
import DriverInputPage from './components/DriverInputPage';
import OwnerPinGate from './components/OwnerPinGate';

const STORAGE_RECORDS_KEY = 'driver_dashboard_records_v1';
const STORAGE_DEBTS_KEY = 'driver_dashboard_debts_v1';
const STORAGE_OWNER_UNLOCKED = 'driver_dashboard_owner_unlocked_v1';

function loadInitialRecords() {
  try {
    const saved = localStorage.getItem(STORAGE_RECORDS_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Fallback to embedded Excel CSV
  }
  return parseCsvText(RAW_EXCEL_CSV);
}

function loadInitialDebts() {
  try {
    const saved = localStorage.getItem(STORAGE_DEBTS_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fallback to initial debts
  }
  return INITIAL_DEBTS;
}

const TABS = [
  { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
  { id: 'payroll', label: 'Gajian 10 Hari', icon: CalendarDays },
  { id: 'daily', label: 'Data Harian', icon: Table2 },
  { id: 'debts', label: 'Utang & Kasbon', icon: Receipt },
];

function isDriverRoute() {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  return path.includes('/input-driver') || params.get('mode') === 'driver';
}

export default function App() {
  const [driverMode, setDriverMode] = useState(isDriverRoute);
  const [ownerUnlocked, setOwnerUnlocked] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_OWNER_UNLOCKED) === '1';
    } catch {
      return false;
    }
  });
  const [records, setRecords] = useState(loadInitialRecords);
  const [debts, setDebts] = useState(loadInitialDebts);
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedMonth, setSelectedMonth] = useState('ALL');
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [cloudStatus, setCloudStatus] = useState(
    isSupabaseConfigured ? 'connecting' : 'local'
  );

  useEffect(() => {
    const onPopState = () => setDriverMode(isDriverRoute());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Load initial data from Supabase & subscribe to real-time driver submissions
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    let cancelled = false;

    async function initCloud() {
      try {
        const [cloudRecords, cloudDebts] = await Promise.all([
          fetchAllRecords(),
          fetchAllDebts(),
        ]);
        if (cancelled) return;

        if (cloudRecords && cloudRecords.length > 0) {
          setRecords(cloudRecords);
        } else {
          const seedRecords = parseCsvText(RAW_EXCEL_CSV);
          await upsertRecordsBulk(seedRecords);
          if (!cancelled) setRecords(seedRecords);
        }

        if (cloudDebts && cloudDebts.length > 0) {
          setDebts(cloudDebts);
        } else {
          await syncDebtsCloud(INITIAL_DEBTS);
          if (!cancelled) setDebts(INITIAL_DEBTS);
        }

        if (!cancelled) setCloudStatus('connected');
      } catch (err) {
        console.error('Supabase init error:', err);
        if (!cancelled) setCloudStatus('error');
      }
    }

    initCloud();

    const channel = supabase
      .channel('driver-dashboard-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'daily_records' },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            const deletedId = payload.old?.id;
            if (deletedId) {
              setRecords((prev) => prev.filter((r) => r.id !== deletedId));
            }
          } else if (payload.new) {
            const incoming = dbToRecord(payload.new);
            setRecords((prev) => {
              const map = new Map(prev.map((r) => [r.id, r]));
              map.set(incoming.id, incoming);
              return Array.from(map.values()).sort((a, b) =>
                a.tanggal.localeCompare(b.tanggal)
              );
            });
            showToast(`Data baru tersinkronisasi (${incoming.tanggal})`);
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'debts' },
        async () => {
          try {
            const updatedDebts = await fetchAllDebts();
            if (updatedDebts) setDebts(updatedDebts);
          } catch {
            // ignore transient refresh errors
          }
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, []);

  const openDriverPage = () => {
    window.history.pushState({}, '', '/input-driver');
    setDriverMode(true);
  };

  const openDashboardPage = () => {
    window.history.pushState({}, '', '/');
    setDriverMode(false);
  };

  const handleCopyDriverLink = async () => {
    const link = `${window.location.origin}/input-driver`;
    try {
      await navigator.clipboard.writeText(link);
      showToast(`Link driver disalin: ${link}`);
    } catch {
      window.prompt('Salin link input driver berikut:', link);
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_RECORDS_KEY, JSON.stringify(records));
    } catch {
      // ignore quota errors
    }
  }, [records]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_DEBTS_KEY, JSON.stringify(debts));
    } catch {
      // ignore quota errors
    }
  }, [debts]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  const availableMonths = useMemo(() => {
    const set = new Set(records.map((r) => r.tanggal.slice(0, 7)));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [records]);

  const filteredRecords = useMemo(() => {
    if (selectedMonth === 'ALL') return records;
    return records.filter((r) => r.tanggal.startsWith(selectedMonth));
  }, [records, selectedMonth]);

  const payrollRecords = useMemo(() => {
    if (selectedMonth === 'ALL') return records;
    return records.filter((r) => getPayrollPeriod(r.tanggal).monthKey === selectedMonth);
  }, [records, selectedMonth]);

  const stats = useMemo(() => {
    let totalGrab = 0;
    let totalBonus = 0;
    let totalKotor = 0;
    let totalGas = 0;
    let totalBensin = 0;
    let totalBersih = 0;
    let totalOvo = 0;
    let totalSelisih = 0;
    let hariAktif = 0;
    let hariLibur = 0;
    let hariSelisih = 0;

    for (const r of filteredRecords) {
      totalGrab += r.grab;
      totalBonus += r.bonus;
      totalKotor += r.total;
      totalGas += r.gas;
      totalBensin += r.bensin;
      totalBersih += r.jumlah;
      totalOvo += r.ovoTf;
      totalSelisih += r.selisih;
      if (r.total > 0) hariAktif += 1;
      else hariLibur += 1;
      if (r.status === 'Selisih' || r.status === 'Tidak Setor') hariSelisih += 1;
    }

    const totalOperasional = totalGas + totalBensin;
    const gajiDriver = Math.round(totalBersih * 0.4);
    const bagianPemilik = Math.round(totalBersih * 0.6);
    const avgHarian = hariAktif > 0 ? Math.round(totalBersih / hariAktif) : 0;

    return {
      totalGrab,
      totalBonus,
      totalKotor,
      totalGas,
      totalBensin,
      totalOperasional,
      totalBersih,
      totalOvo,
      totalSelisih,
      gajiDriver,
      bagianPemilik,
      hariAktif,
      hariLibur,
      hariSelisih,
      avgHarian,
    };
  }, [filteredRecords]);

  const chartData = useMemo(() => {
    if (selectedMonth === 'ALL') {
      const map = new Map();
      for (const r of records) {
        const m = r.tanggal.slice(0, 7);
        if (!map.has(m)) {
          map.set(m, { key: m, label: formatMonthShort(m), kotor: 0, operasional: 0, bersih: 0 });
        }
        const entry = map.get(m);
        entry.kotor += r.total;
        entry.operasional += r.gas + r.bensin;
        entry.bersih += r.jumlah;
      }
      return Array.from(map.values()).sort((a, b) => a.key.localeCompare(b.key));
    }

    return filteredRecords
      .slice()
      .sort((a, b) => a.tanggal.localeCompare(b.tanggal))
      .map((r) => ({
        key: r.tanggal,
        label: String(Number(r.tanggal.slice(8, 10))),
        kotor: r.total,
        operasional: r.gas + r.bensin,
        bersih: r.jumlah,
      }));
  }, [records, filteredRecords, selectedMonth]);

  const handleSaveRecord = async (record) => {
    if (isSupabaseConfigured) {
      await upsertRecord(record);
    }
    syncRecordToGoogleSheet(record);
    setRecords((prev) => {
      const map = new Map(prev.map((r) => [r.id, r]));
      map.set(record.id, record);
      return Array.from(map.values()).sort((a, b) => a.tanggal.localeCompare(b.tanggal));
    });
    showToast(
      isSupabaseConfigured
        ? `Data ${record.tanggal} tersimpan ke Cloud.`
        : `Data tanggal ${record.tanggal} berhasil disimpan.`
    );
  };

  const handleDeleteRecord = async (id) => {
    if (!window.confirm(`Hapus data tanggal ${id}?`)) return;
    if (isSupabaseConfigured) {
      try {
        await deleteRecordById(id);
      } catch (err) {
        showToast(`Gagal hapus di Cloud: ${err.message}`);
        return;
      }
    }
    setRecords((prev) => prev.filter((r) => r.id !== id));
    showToast(`Data tanggal ${id} dihapus.`);
  };

  const handleUpdateDebts = async (nextDebts) => {
    setDebts(nextDebts);
    if (isSupabaseConfigured) {
      try {
        await syncDebtsCloud(nextDebts);
      } catch (err) {
        showToast(`Gagal sinkron utang ke Cloud: ${err.message}`);
      }
    }
  };

  const handleImport = async (parsed, mode) => {
    if (mode === 'replace') {
      setRecords(parsed);
      setSelectedMonth('ALL');
      if (isSupabaseConfigured) {
        try {
          await replaceAllRecordsCloud(parsed);
        } catch (err) {
          showToast(`Import lokal OK, gagal sync Cloud: ${err.message}`);
          return;
        }
      }
      showToast(`Berhasil mengganti data dengan ${parsed.length} baris dari file.`);
    } else {
      setRecords((prev) => {
        const map = new Map(prev.map((r) => [r.id, r]));
        for (const item of parsed) {
          map.set(item.id, item);
        }
        return Array.from(map.values()).sort((a, b) => a.tanggal.localeCompare(b.tanggal));
      });
      if (isSupabaseConfigured) {
        try {
          await upsertRecordsBulk(parsed);
        } catch (err) {
          showToast(`Import lokal OK, gagal sync Cloud: ${err.message}`);
          return;
        }
      }
      showToast(`Berhasil menggabungkan ${parsed.length} baris dari file.`);
    }
  };

  const handleReset = async () => {
    const fresh = parseCsvText(RAW_EXCEL_CSV);
    setRecords(fresh);
    setDebts(INITIAL_DEBTS);
    setSelectedMonth('ALL');
    localStorage.removeItem(STORAGE_RECORDS_KEY);
    localStorage.removeItem(STORAGE_DEBTS_KEY);
    if (isSupabaseConfigured) {
      try {
        await replaceAllRecordsCloud(fresh);
        await syncDebtsCloud(INITIAL_DEBTS);
      } catch (err) {
        showToast(`Reset lokal OK, gagal sync Cloud: ${err.message}`);
        return;
      }
    }
    showToast('Data dikembalikan ke file Excel bawaan.');
  };

  const handleUnlockOwner = () => {
    setOwnerUnlocked(true);
    try {
      localStorage.setItem(STORAGE_OWNER_UNLOCKED, '1');
    } catch {
      // ignore
    }
  };

  const handleLockOwner = () => {
    setOwnerUnlocked(false);
    try {
      localStorage.removeItem(STORAGE_OWNER_UNLOCKED);
    } catch {
      // ignore
    }
  };

  if (driverMode) {
    return <DriverInputPage onSubmitRecord={handleSaveRecord} />;
  }

  if (!ownerUnlocked) {
    return (
      <OwnerPinGate
        onUnlock={handleUnlockOwner}
        onOpenDriverForm={openDriverPage}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-14">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <CarFront className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
                  Dashboard Setoran Driver
                </h1>
                {cloudStatus === 'connected' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                    <Cloud className="h-3 w-3" /> Cloud Aktif
                  </span>
                )}
                {cloudStatus === 'connecting' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 ring-1 ring-amber-200">
                    <Cloud className="h-3 w-3" /> Sinkronisasi...
                  </span>
                )}
                {cloudStatus === 'error' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700 ring-1 ring-rose-200">
                    <CloudOff className="h-3 w-3" /> Cloud Error
                  </span>
                )}
                {cloudStatus === 'local' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                    <CloudOff className="h-3 w-3" /> Mode Lokal
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500">
                Grab · Maxim/Offline · Bagi Hasil 40% / 60% · {records.length} Hari Tercatat
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex items-center">
              <Filter className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400" />
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 py-2 pr-8 pl-8 text-xs font-semibold text-slate-700 outline-none focus:border-indigo-400 focus:bg-white"
              >
                <option value="ALL">Semua Bulan ({availableMonths.length})</option>
                {availableMonths.map((m) => (
                  <option key={m} value={m}>
                    {formatMonthLabel(m)}
                  </option>
                ))}
              </select>
            </div>

            <a
              href={GOOGLE_SHEET_VIEW_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
              title="Buka Laporan Google Drive"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Google Drive
            </a>

            <button
              onClick={handleCopyDriverLink}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
              title="Salin link form khusus driver"
            >
              <Link2 className="h-3.5 w-3.5" />
              Salin Link Driver
            </button>

            <button
              onClick={openDriverPage}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              title="Buka halaman form input driver"
            >
              <Smartphone className="h-3.5 w-3.5 text-indigo-600" />
              Form Driver
            </button>

            <button
              onClick={() => setImportModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Upload className="h-3.5 w-3.5 text-indigo-600" />
              Import Excel
            </button>

            <button
              onClick={() => {
                exportRecordsToExcel(
                  filteredRecords,
                  `rekap-setoran-${selectedMonth === 'ALL' ? 'semua' : selectedMonth}.xlsx`
                );
                showToast('File Excel berhasil diunduh.');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700"
            >
              <Download className="h-3.5 w-3.5" />
              Export Excel
            </button>

            <button
              onClick={handleLockOwner}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-rose-50 hover:text-rose-600"
              title="Kunci dashboard pemilik"
            >
              <Lock className="h-3.5 w-3.5" />
              Kunci
            </button>
          </div>
        </div>

        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <nav className="-mb-px flex gap-1 overflow-x-auto">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-xs font-semibold transition sm:text-sm ${
                    active
                      ? 'border-indigo-600 text-indigo-600'
                      : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto mt-6 max-w-7xl space-y-6 px-4 sm:px-6">
        {activeTab === 'overview' && (
          <>
            <KpiCards stats={stats} />
            <ChartsSection
              chartData={chartData}
              isMonthlyView={selectedMonth === 'ALL'}
              stats={stats}
            />
            <PayrollSummary records={payrollRecords.slice(-60)} />
          </>
        )}

        {activeTab === 'payroll' && <PayrollSummary records={payrollRecords} />}

        {activeTab === 'daily' && (
          <DailyTable
            records={filteredRecords}
            onAdd={() => {
              setEditingRecord(null);
              setEntryModalOpen(true);
            }}
            onEdit={(rec) => {
              setEditingRecord(rec);
              setEntryModalOpen(true);
            }}
            onDelete={handleDeleteRecord}
          />
        )}

        {activeTab === 'debts' && (
          <DebtTracker debts={debts} onUpdateDebts={handleUpdateDebts} />
        )}
      </main>

      <EntryModal
        isOpen={entryModalOpen}
        initialData={editingRecord}
        onClose={() => setEntryModalOpen(false)}
        onSave={handleSaveRecord}
      />

      <ImportModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        onImport={handleImport}
        onReset={handleReset}
      />

      {toast && (
        <div className="fixed right-5 bottom-5 z-50 rounded-xl bg-slate-900 px-4 py-3 text-xs font-semibold text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
