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
} from 'lucide-react';
import { RAW_EXCEL_CSV, INITIAL_DEBTS } from './data/rawExcelData';
import { parseCsvText, exportRecordsToExcel } from './utils/excelParser';
import { formatMonthLabel, formatMonthShort } from './utils/formatters';
import KpiCards from './components/KpiCards';
import ChartsSection from './components/ChartsSection';
import PayrollSummary from './components/PayrollSummary';
import DailyTable from './components/DailyTable';
import DebtTracker from './components/DebtTracker';
import EntryModal from './components/EntryModal';
import ImportModal from './components/ImportModal';

const STORAGE_RECORDS_KEY = 'driver_dashboard_records_v1';
const STORAGE_DEBTS_KEY = 'driver_dashboard_debts_v1';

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

export default function App() {
  const [records, setRecords] = useState(loadInitialRecords);
  const [debts, setDebts] = useState(loadInitialDebts);
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedMonth, setSelectedMonth] = useState('ALL');
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [toast, setToast] = useState('');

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

  const handleSaveRecord = (record) => {
    setRecords((prev) => {
      const map = new Map(prev.map((r) => [r.id, r]));
      map.set(record.id, record);
      return Array.from(map.values()).sort((a, b) => a.tanggal.localeCompare(b.tanggal));
    });
    showToast(`Data tanggal ${record.tanggal} berhasil disimpan.`);
  };

  const handleDeleteRecord = (id) => {
    if (!window.confirm(`Hapus data tanggal ${id}?`)) return;
    setRecords((prev) => prev.filter((r) => r.id !== id));
    showToast(`Data tanggal ${id} dihapus.`);
  };

  const handleImport = (parsed, mode) => {
    if (mode === 'replace') {
      setRecords(parsed);
      setSelectedMonth('ALL');
      showToast(`Berhasil mengganti data dengan ${parsed.length} baris dari file.`);
    } else {
      setRecords((prev) => {
        const map = new Map(prev.map((r) => [r.id, r]));
        for (const item of parsed) {
          map.set(item.id, item);
        }
        return Array.from(map.values()).sort((a, b) => a.tanggal.localeCompare(b.tanggal));
      });
      showToast(`Berhasil menggabungkan ${parsed.length} baris dari file.`);
    }
  };

  const handleReset = () => {
    const fresh = parseCsvText(RAW_EXCEL_CSV);
    setRecords(fresh);
    setDebts(INITIAL_DEBTS);
    setSelectedMonth('ALL');
    localStorage.removeItem(STORAGE_RECORDS_KEY);
    localStorage.removeItem(STORAGE_DEBTS_KEY);
    showToast('Data dikembalikan ke file Excel bawaan.');
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-14">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <CarFront className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
                Dashboard Setoran Driver
              </h1>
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
            <PayrollSummary records={filteredRecords.slice(-60)} />
          </>
        )}

        {activeTab === 'payroll' && <PayrollSummary records={filteredRecords} />}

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
          <DebtTracker debts={debts} onUpdateDebts={setDebts} />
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
