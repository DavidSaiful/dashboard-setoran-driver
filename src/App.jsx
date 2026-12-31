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
  Wrench,
  AlertTriangle,
  MapPin,
  Users,
} from 'lucide-react';
import { RAW_EXCEL_CSV, INITIAL_DEBTS } from './data/rawExcelData';
import { parseCsvText, exportRecordsToExcel } from './utils/excelParser';
import { formatMonthLabel, formatMonthShort, formatRupiah, getPayrollPeriod } from './utils/formatters';
import {
  isSupabaseConfigured,
  supabaseKeyProblem,
  supabase,
  fetchAllRecords,
  upsertRecord,
  upsertRecordsBulk,
  replaceAllRecordsCloud,
  deleteRecordById,
  fetchAllDebts,
  syncDebtsCloud,
  fetchAllExpenses,
  upsertExpenseCloud,
  deleteExpenseCloud,
  dbToTrip,
  tripToDb,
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
import ExpenseTracker from './components/ExpenseTracker';
import TripHistoryTab from './components/TripHistoryTab';
import EntryModal from './components/EntryModal';
import ImportModal from './components/ImportModal';
import DriverInputPage from './components/DriverInputPage';
import OwnerPinGate from './components/OwnerPinGate';
import { countDays } from './utils/dayCounts';
import DriverManagement from './components/DriverManagement';
import { fetchOwnerDrivers, saveRecordViaApi } from './lib/driversApi';
import { applyDriverToImported } from './utils/recordIds';

const STORAGE_RECORDS_KEY = 'driver_dashboard_records_v1';
const STORAGE_DEBTS_KEY = 'driver_dashboard_debts_v1';
const STORAGE_EXPENSES_KEY = 'driver_dashboard_expenses_v1';
const STORAGE_TRIPS_KEY = 'driver_dashboard_trips_v1';
const STORAGE_OWNER_UNLOCKED = 'driver_dashboard_owner_unlocked_v1';
const OWNER_PIN = (import.meta.env.VITE_OWNER_PIN || '123456').trim();

function loadInitialTrips() {
  try {
    const saved = localStorage.getItem(STORAGE_TRIPS_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // fallback
  }
  return [];
}

const INITIAL_EXPENSES = [
  {
    id: 'exp-init-1',
    tanggal: '2026-07-06',
    kategori: 'Ganti Oli',
    nama: 'Ganti Oli Mobil',
    nominal: 390000,
    catatan: 'Dari catatan Excel Juli 2026',
  },
];

function loadInitialExpenses() {
  try {
    const saved = localStorage.getItem(STORAGE_EXPENSES_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // fallback
  }
  return INITIAL_EXPENSES;
}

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
  { id: 'expenses', label: 'Pengeluaran', icon: Wrench },
  { id: 'trips', label: 'Riwayat Perjalanan', icon: MapPin },
  { id: 'debts', label: 'Utang & Kasbon', icon: Receipt },
  { id: 'drivers', label: 'Driver', icon: Users },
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
  const [expenses, setExpenses] = useState(loadInitialExpenses);
  const [trips, setTrips] = useState(loadInitialTrips);
  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window !== 'undefined' && window.location.pathname.toLowerCase().includes('/riwayat-perjalanan')) {
      return 'trips';
    }
    if (typeof window !== 'undefined' && window.location.pathname.toLowerCase().includes('/manajemen-driver')) {
      return 'drivers';
    }
    return 'overview';
  });
  const [selectedMonth, setSelectedMonth] = useState('ALL');
  const [selectedDriver, setSelectedDriver] = useState('ALL'); // 'ALL' | 'NONE' | driverId
  const [drivers, setDrivers] = useState([]);
  const [driversError, setDriversError] = useState('');
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [cloudStatus, setCloudStatus] = useState(
    supabaseKeyProblem ? 'error' : isSupabaseConfigured ? 'connecting' : 'local'
  );

  useEffect(() => {
    const onPopState = () => {
      setDriverMode(isDriverRoute());
      if (window.location.pathname.toLowerCase().includes('/manajemen-driver')) {
        setActiveTab('drivers');
      }
    };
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

        try {
          const cloudExpenses = await fetchAllExpenses();
          if (!cancelled && cloudExpenses) {
            if (cloudExpenses.length > 0) {
              setExpenses(cloudExpenses);
            } else {
              for (const exp of INITIAL_EXPENSES) {
                await upsertExpenseCloud(exp);
              }
              if (!cancelled) setExpenses(INITIAL_EXPENSES);
            }
          }
        } catch {
          // Tabel expenses opsional jika user belum menjalankan SQL terbaru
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

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_EXPENSES_KEY, JSON.stringify(expenses));
    } catch {
      // ignore quota errors
    }
  }, [expenses]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_TRIPS_KEY, JSON.stringify(trips));
    } catch {
      // ignore quota errors
    }
  }, [trips]);

  // Load driver_trips via owner-protected API when owner is unlocked
  useEffect(() => {
    if (!ownerUnlocked || driverMode) return;
    let cancelled = false;
    async function loadTripsFromApi() {
      try {
        const res = await fetch('/api/trips/manage', {
          headers: { 'x-owner-pin': OWNER_PIN },
        });
        if (!res.ok) return;
        const json = await res.json();
        if (!cancelled && Array.isArray(json.trips)) {
          setTrips(json.trips.map(dbToTrip));
        }
      } catch {
        // Fallback ke localStorage jika offline / dev mode tanpa Vercel API
      }
    }
    loadTripsFromApi();
    return () => {
      cancelled = true;
    };
  }, [ownerUnlocked, driverMode]);

  // Daftar driver (semua status) lewat API pemilik; browser tidak boleh membaca tabel drivers langsung
  const loadDrivers = async () => {
    try {
      setDrivers(await fetchOwnerDrivers());
      setDriversError('');
    } catch (err) {
      setDriversError(err.message);
    }
  };

  useEffect(() => {
    if (!ownerUnlocked || driverMode) return;
    loadDrivers();
  }, [ownerUnlocked, driverMode]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  const availableMonths = useMemo(() => {
    const set = new Set(records.map((r) => r.tanggal.slice(0, 7)));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [records]);

  const driverNames = useMemo(
    () => Object.fromEntries(drivers.map((d) => [d.id, d.name])),
    [drivers]
  );

  const driverRecords = useMemo(() => {
    if (selectedDriver === 'ALL') return records;
    if (selectedDriver === 'NONE') return records.filter((r) => !r.driverId);
    return records.filter((r) => r.driverId === selectedDriver);
  }, [records, selectedDriver]);

  const filteredRecords = useMemo(() => {
    if (selectedMonth === 'ALL') return driverRecords;
    return driverRecords.filter((r) => r.tanggal.startsWith(selectedMonth));
  }, [driverRecords, selectedMonth]);

  const payrollRecords = useMemo(() => {
    if (selectedMonth === 'ALL') return driverRecords;
    return driverRecords.filter((r) => getPayrollPeriod(r.tanggal).monthKey === selectedMonth);
  }, [driverRecords, selectedMonth]);

  const filteredExpenses = useMemo(() => {
    if (selectedMonth === 'ALL') return expenses;
    return expenses.filter((e) => e.tanggal.startsWith(selectedMonth));
  }, [expenses, selectedMonth]);

  const stats = useMemo(() => {
    let totalGrab = 0;
    let totalBonus = 0;
    let totalKotor = 0;
    let totalGas = 0;
    let totalBensin = 0;
    let totalBersih = 0;
    let totalOvo = 0;
    let totalSelisih = 0;

    for (const r of filteredRecords) {
      totalGrab += r.grab;
      totalBonus += r.bonus;
      totalKotor += r.total;
      totalGas += r.gas;
      totalBensin += r.bensin;
      totalBersih += r.jumlah;
      totalOvo += r.ovoTf;
      totalSelisih += r.selisih;
    }

    // Hari dihitung per tanggal unik (dua driver di tanggal sama = 1 hari)
    const days = countDays(
      filteredRecords,
      (r) => r.status === 'Selisih' || r.status === 'Tidak Setor'
    );
    const hariAktif = days.aktif;
    const hariLibur = days.libur;
    const hariSelisih = days.flagged;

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
      for (const r of driverRecords) {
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

    // Satu titik per tanggal (jumlahkan jika ada lebih dari satu driver di tanggal yang sama)
    const byDay = new Map();
    for (const r of filteredRecords) {
      if (!byDay.has(r.tanggal)) {
        byDay.set(r.tanggal, {
          key: r.tanggal,
          label: String(Number(r.tanggal.slice(8, 10))),
          kotor: 0,
          operasional: 0,
          bersih: 0,
        });
      }
      const e = byDay.get(r.tanggal);
      e.kotor += r.total;
      e.operasional += r.gas + r.bensin;
      e.bersih += r.jumlah;
    }
    return Array.from(byDay.values()).sort((a, b) => a.key.localeCompare(b.key));
  }, [driverRecords, filteredRecords, selectedMonth]);

  const handleSaveRecord = async (input) => {
    const record = { ...input };
    let saved;
    let replacedId = null;

    if (isSupabaseConfigured) {
      try {
        // Lewat API server agar driver_id & id baris ditentukan/divalidasi di server.
        // Form driver (/input-driver) = tanpa PIN; dashboard pemilik = dengan PIN.
        const res = await saveRecordViaApi(record, { owner: !driverMode });
        saved = dbToRecord(res.record);
        replacedId = res.replacedId || null;
      } catch (err) {
        // `vite dev` tidak punya /api -> boleh simpan langsung. Di produksi tampilkan error apa adanya.
        if (!(err.unavailable && import.meta.env.DEV)) throw err;
        [saved] = applyDriverToImported([record], records, { fallbackDriverId: record.driverId || '' });
        await upsertRecord(saved);
      }
    } else {
      [saved] = applyDriverToImported([record], records, { fallbackDriverId: record.driverId || '' });
      // edit yang memindahkan tanggal/driver -> hapus baris lama
      if (record.id && record.id !== saved.id && records.some((r) => r.id === record.id)) {
        replacedId = record.id;
      }
    }

    syncRecordToGoogleSheet(saved);
    setRecords((prev) => {
      const map = new Map(prev.map((r) => [r.id, r]));
      if (replacedId) map.delete(replacedId);
      map.set(saved.id, saved);
      return Array.from(map.values()).sort((a, b) => a.tanggal.localeCompare(b.tanggal));
    });
    const who = driverNames[saved.driverId] ? ` (${driverNames[saved.driverId]})` : '';
    showToast(
      isSupabaseConfigured
        ? `Data ${saved.tanggal}${who} tersimpan ke Cloud.`
        : `Data tanggal ${saved.tanggal}${who} berhasil disimpan.`
    );
    return saved;
  };

  const handleDeleteRecord = async (id) => {
    const rec = records.find((r) => r.id === id);
    const label = rec
      ? `${rec.tanggal}${driverNames[rec.driverId] ? ` - ${driverNames[rec.driverId]}` : ''}`
      : id;
    if (!window.confirm(`Hapus data ${label}?`)) return;
    if (isSupabaseConfigured) {
      try {
        await deleteRecordById(id);
      } catch (err) {
        showToast(`Gagal hapus di Cloud: ${err.message}`);
        return;
      }
    }
    setRecords((prev) => prev.filter((r) => r.id !== id));
    showToast(`Data ${label} dihapus.`);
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

  const totalPengeluaran = useMemo(
    () => filteredExpenses.reduce((s, e) => s + (Number(e.nominal) || 0), 0),
    [filteredExpenses]
  );
  const anggaranPerawatan20 = Math.round(stats.bagianPemilik * 0.2);
  const isOverBudget20 = totalPengeluaran > anggaranPerawatan20 && totalPengeluaran > 0;

  const handleAddExpense = async (newExpense) => {
    const nextList = [newExpense, ...expenses];
    setExpenses(nextList);

    // Cek apakah pengeluaran pada bulan transaksi tersebut melebihi 20% bagian pemilik
    const expMonth = newExpense.tanggal.slice(0, 7);
    const monthPemilik60 = Math.round(
      records
        .filter((r) => r.tanggal.startsWith(expMonth))
        .reduce((s, r) => s + r.jumlah, 0) * 0.6
    );
    const monthBudget20 = Math.round(monthPemilik60 * 0.2);
    const monthExpenseSum = nextList
      .filter((e) => e.tanggal.startsWith(expMonth))
      .reduce((s, e) => s + (Number(e.nominal) || 0), 0);

    if (isSupabaseConfigured) {
      try {
        await upsertExpenseCloud(newExpense);
      } catch {
        // Tetap tersimpan di lokal jika tabel expenses belum dibuat di Supabase
      }
    }

    if (monthExpenseSum > monthBudget20) {
      showToast(
        `⚠️ Peringatan! Pengeluaran ${formatMonthLabel(expMonth)} (${formatRupiah(
          monthExpenseSum
        )}) melebihi anggaran 20% (${formatRupiah(monthBudget20)})!`
      );
    } else {
      showToast(`Pengeluaran "${newExpense.nama}" berhasil dicatat.`);
    }
  };

  const handleDeleteExpense = async (id) => {
    if (!window.confirm('Hapus catatan pengeluaran ini?')) return;
    setExpenses((prev) => prev.filter((e) => e.id !== id));
    if (isSupabaseConfigured) {
      try {
        await deleteExpenseCloud(id);
      } catch {
        // ignore if cloud table not created yet
      }
    }
    showToast('Catatan pengeluaran dihapus.');
  };

  const handleImportTrips = async (importedTrips) => {
    try {
      const payload = importedTrips.map(tripToDb);
      const res = await fetch('/api/trips/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-owner-pin': OWNER_PIN,
        },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const json = await res.json();
        const saved = Array.isArray(json.trips) ? json.trips.map(dbToTrip) : importedTrips;
        setTrips((prev) => [...saved, ...prev]);
        showToast(`Berhasil mengimpor ${saved.length} riwayat perjalanan ke Supabase.`);
        return;
      }
    } catch {
      // Fallback ke localStorage jika API tidak tersedia di dev lokal
    }
    setTrips((prev) => [...importedTrips, ...prev]);
    showToast(`Berhasil mengimpor ${importedTrips.length} riwayat perjalanan (lokal).`);
  };

  const handleAddTrip = async (newTrip) => {
    await handleImportTrips([newTrip]);
  };

  const handleVerifyTrip = async (id) => {
    setTrips((prev) =>
      prev.map((t) => (t.id === id ? { ...t, status: 'verified' } : t))
    );
    try {
      await fetch('/api/trips/manage', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-owner-pin': OWNER_PIN,
        },
        body: JSON.stringify({ id, status: 'verified' }),
      });
    } catch {
      // ignore if offline
    }
    showToast('Riwayat perjalanan diverifikasi.');
  };

  const handleDeleteTrip = async (id) => {
    if (!window.confirm('Hapus riwayat perjalanan ini?')) return;
    setTrips((prev) => prev.filter((t) => t.id !== id));
    try {
      await fetch(`/api/trips/manage?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { 'x-owner-pin': OWNER_PIN },
      });
    } catch {
      // ignore if offline
    }
    showToast('Riwayat perjalanan dihapus.');
  };

  const handleImport = async (parsedRaw, mode, fallbackDriverId = '') => {
    // Tentukan driver & id baris: kolom driver di file > pilihan dropdown > kosong (-).
    // Id memakai baris yang sudah ada untuk (tanggal, driver) agar tidak terduplikasi.
    const withDrivers = applyDriverToImported(parsedRaw, records, {
      fallbackDriverId,
      inheritExisting: mode === 'replace',
    });
    const parsed = Array.from(new Map(withDrivers.map((r) => [r.id, r])).values());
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
    const fresh = applyDriverToImported(parseCsvText(RAW_EXCEL_CSV), records, {
      inheritExisting: true,
    });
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

  const selectTab = (id) => {
    setActiveTab(id);
    const onDriversPath = window.location.pathname.toLowerCase().includes('/manajemen-driver');
    if (id === 'drivers' && !onDriversPath) window.history.pushState({}, '', '/manajemen-driver');
    else if (id !== 'drivers' && onDriversPath) window.history.pushState({}, '', '/');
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
                Grab · Maxim/Offline · Bagi Hasil 40% / 60% · {new Set(records.map((r) => r.tanggal)).size} Hari Tercatat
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

            {(drivers.length > 0 || records.some((r) => r.driverId)) && (
              <div className="relative flex items-center">
                <Users className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400" />
                <select
                  value={selectedDriver}
                  onChange={(e) => setSelectedDriver(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 py-2 pr-8 pl-8 text-xs font-semibold text-slate-700 outline-none focus:border-indigo-400 focus:bg-white"
                  title="Filter berdasarkan driver"
                >
                  <option value="ALL">Semua Driver</option>
                  {drivers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                      {d.is_active ? '' : ' (nonaktif)'}
                    </option>
                  ))}
                  {records.some((r) => !r.driverId) && <option value="NONE">Tanpa driver (-)</option>}
                </select>
              </div>
            )}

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
                  `rekap-setoran-${selectedMonth === 'ALL' ? 'semua' : selectedMonth}.xlsx`,
                  driverNames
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
                  onClick={() => selectTab(tab.id)}
                  className={`inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-xs font-semibold transition sm:text-sm ${
                    active
                      ? 'border-indigo-600 text-indigo-600'
                      : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label}
                  {tab.id === 'expenses' && isOverBudget20 && (
                    <span
                      className="h-2 w-2 rounded-full bg-rose-500"
                      title="Pengeluaran melebihi anggaran 20%"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto mt-6 max-w-7xl space-y-6 px-4 sm:px-6">
        {supabaseKeyProblem && (
          <div className="flex items-start gap-3 rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3.5 text-xs leading-relaxed text-rose-800 shadow-xs sm:text-sm">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              <strong>Konfigurasi kunci Supabase salah.</strong> {supabaseKeyProblem}{' '}
              Sampai diperbaiki, data dari Cloud tidak dimuat dan perubahan utang/pengeluaran hanya
              tersimpan di browser ini.
            </p>
          </div>
        )}
        {activeTab === 'overview' && (
          <>
            {isOverBudget20 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3.5 text-rose-800 shadow-xs">
                <div className="flex items-center gap-3">
                  <div className="shrink-0 rounded-xl bg-rose-600 p-2 text-white">
                    <AlertTriangle className="h-4 w-4" />
                  </div>
                  <p className="text-xs leading-relaxed sm:text-sm">
                    <strong>Notifikasi Anggaran 20%:</strong> Pengeluaran perawatan ({formatMonthLabel(selectedMonth)}) sebesar{' '}
                    <strong>{formatRupiah(totalPengeluaran)}</strong> melebihi jatah 20% pemilik (
                    <strong>{formatRupiah(anggaranPerawatan20)}</strong>) sebesar{' '}
                    <strong className="underline">
                      {formatRupiah(totalPengeluaran - anggaranPerawatan20)}
                    </strong>.
                  </p>
                </div>
                <button
                  onClick={() => setActiveTab('expenses')}
                  className="shrink-0 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700"
                >
                  Cek Pengeluaran
                </button>
              </div>
            )}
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
            driverNames={driverNames}
          />
        )}

        {activeTab === 'expenses' && (
          <ExpenseTracker
            expenses={filteredExpenses}
            bagianPemilik={stats.bagianPemilik}
            selectedMonth={selectedMonth}
            onAddExpense={handleAddExpense}
            onDeleteExpense={handleDeleteExpense}
          />
        )}

        {activeTab === 'trips' && (
          <TripHistoryTab
            trips={trips}
            records={records}
            onAddTrip={handleAddTrip}
            onImportTrips={handleImportTrips}
            onVerifyTrip={handleVerifyTrip}
            onDeleteTrip={handleDeleteTrip}
          />
        )}

        {activeTab === 'debts' && (
          <DebtTracker debts={debts} onUpdateDebts={handleUpdateDebts} />
        )}

        {activeTab === 'drivers' && (
          <DriverManagement
            drivers={drivers}
            error={driversError}
            records={records}
            onReload={loadDrivers}
            showToast={showToast}
          />
        )}
      </main>

      <EntryModal
        isOpen={entryModalOpen}
        initialData={editingRecord}
        onClose={() => setEntryModalOpen(false)}
        onSave={handleSaveRecord}
        drivers={drivers}
      />

      <ImportModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        onImport={handleImport}
        drivers={drivers}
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
