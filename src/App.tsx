import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Database,
  FileBarChart2,
  LayoutDashboard,
  LogOut,
  Menu,
  NotebookPen,
  Plus,
  Target,
  Users,
  X,
} from 'lucide-react';
import { AuthScreen } from './components/AuthScreen.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { SetoranView } from './components/SetoranView.tsx';
import { MonitoringView } from './components/MonitoringView.tsx';
import { TargetView } from './components/TargetView.tsx';
import { MasterDataView } from './components/MasterDataView.tsx';
import { LaporanView } from './components/LaporanView.tsx';
import { UsersView } from './components/UsersView.tsx';
import { apiRequest, setAuthToken } from './lib/api.ts';
import { labelRole } from './lib/quranData.ts';
import type {
  AuthUser,
  DashboardData,
  Halaqah,
  Pengajar,
  Santri,
  SantriMonitoring,
  Setoran,
  TargetHafalan,
} from './types.ts';

type NavKey = 'dashboard' | 'setoran' | 'monitoring' | 'target' | 'master' | 'laporan' | 'users';

const NAV_META: Record<NavKey, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Dashboard',
    subtitle: 'Ringkasan perkembangan hafalan dan pencapaian target santri',
  },
  setoran: {
    title: 'Setoran Hafalan',
    subtitle: 'Pencatatan hafalan baru, murojaah, dan penilaian bacaan',
  },
  monitoring: {
    title: 'Monitoring Hafalan',
    subtitle: 'Pantau juz, halaman, serta tren keaktifan setiap santri',
  },
  target: {
    title: 'Target Hafalan',
    subtitle: 'Pengaturan target bulanan dan perhitungan persentase otomatis',
  },
  master: {
    title: 'Data Master',
    subtitle: 'Kelola data santri, pengajar, dan kelompok halaqah',
  },
  laporan: {
    title: 'Laporan',
    subtitle: 'Rekapitulasi lengkap dengan filter dan ekspor Excel atau PDF',
  },
  users: {
    title: 'Manajemen Pengguna',
    subtitle: 'Pengaturan akun dan hak akses Admin, Pengajar, dan Musyrif',
  },
};

export default function App() {
  const now = new Date();
  const [booting, setBooting] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [startupError, setStartupError] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);

  const [activeNav, setActiveNav] = useState<NavKey>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [quickRecordOpen, setQuickRecordOpen] = useState(false);

  const [bulan, setBulan] = useState(now.getMonth() + 1);
  const [tahun, setTahun] = useState(now.getFullYear());

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [monitoring, setMonitoring] = useState<SantriMonitoring[]>([]);
  const [santriList, setSantriList] = useState<Santri[]>([]);
  const [pengajarList, setPengajarList] = useState<Pengajar[]>([]);
  const [halaqahList, setHalaqahList] = useState<Halaqah[]>([]);
  const [setoranList, setSetoranList] = useState<Setoran[]>([]);
  const [targetList, setTargetList] = useState<TargetHafalan[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  // Check initial first-run status
  useEffect(() => {
    let cancelled = false;
    async function checkStatus() {
      try {
        const res = await apiRequest<{ needsSetup: boolean }>('/api/auth/status');
        if (!cancelled) {
          setNeedsSetup(res.needsSetup);
          setStartupError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setNeedsSetup(false);
          setStartupError(
            err instanceof Error
              ? err.message
              : 'Tidak dapat terhubung ke server atau database.'
          );
        }
      } finally {
        if (!cancelled) setBooting(false);
      }
    }
    checkStatus();
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshAll = useCallback(
    async (periodBulan = bulan, periodTahun = tahun) => {
      if (!user) return;
      setLoadingData(true);
      setDataError(null);
      try {
        const [dashRes, monRes, sanRes, pengRes, halRes, setRes, tgtRes] = await Promise.all([
          apiRequest<DashboardData>(`/api/dashboard?bulan=${periodBulan}&tahun=${periodTahun}`),
          apiRequest<{ items: SantriMonitoring[] }>(
            `/api/monitoring?bulan=${periodBulan}&tahun=${periodTahun}`
          ),
          apiRequest<{ items: Santri[] }>('/api/santri'),
          apiRequest<{ items: Pengajar[] }>('/api/pengajar'),
          apiRequest<{ items: Halaqah[] }>('/api/halaqah'),
          apiRequest<{ items: Setoran[] }>('/api/setoran'),
          apiRequest<{ items: TargetHafalan[] }>('/api/target'),
        ]);
        setDashboard(dashRes);
        setMonitoring(monRes.items);
        setSantriList(sanRes.items);
        setPengajarList(pengRes.items);
        setHalaqahList(halRes.items);
        setSetoranList(setRes.items);
        setTargetList(tgtRes.items);
      } catch (err) {
        setDataError(err instanceof Error ? err.message : 'Gagal memuat data.');
      } finally {
        setLoadingData(false);
      }
    },
    [user, bulan, tahun]
  );

  useEffect(() => {
    if (user) {
      refreshAll(bulan, tahun);
    }
  }, [user, bulan, tahun, refreshAll]);

  function handlePeriodChange(nextBulan: number, nextTahun: number) {
    setBulan(nextBulan);
    setTahun(nextTahun);
  }

  async function handleLogout() {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore network errors on logout
    }
    setAuthToken(null);
    setUser(null);
    setDashboard(null);
    setMonitoring([]);
    setSetoranList([]);
    setSantriList([]);
    setPengajarList([]);
    setHalaqahList([]);
    setTargetList([]);
    setActiveNav('dashboard');
    try {
      const status = await apiRequest<{ needsSetup: boolean }>('/api/auth/status');
      setNeedsSetup(status.needsSetup);
    } catch {
      setNeedsSetup(false);
    }
  }

  if (booting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC]">
        <div className="text-center">
          <div className="w-10 h-10 mx-auto rounded-lg bg-[#0F6B4B] flex items-center justify-center text-white mb-3">
            <BookOpen className="w-5 h-5" />
          </div>
          <p className="text-sm text-slate-500">Memuat Sistem Informasi Tahfidz...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        needsSetup={needsSetup}
        startupError={startupError}
        onAuthenticated={(authUser) => {
          setNeedsSetup(false);
          setStartupError(null);
          setUser(authUser);
        }}
      />
    );
  }

  const canRecord = user.role === 'admin' || user.role === 'pengajar';

  const navItems: Array<{ key: NavKey; label: string; icon: typeof LayoutDashboard }> = [
    { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'setoran', label: 'Setoran Hafalan', icon: NotebookPen },
    { key: 'monitoring', label: 'Monitoring', icon: BarChart3 },
    { key: 'target', label: 'Target Hafalan', icon: Target },
    { key: 'master', label: 'Data Master', icon: Database },
    { key: 'laporan', label: 'Laporan', icon: FileBarChart2 },
    ...(user.role === 'admin'
      ? [{ key: 'users' as NavKey, label: 'Pengguna', icon: Users }]
      : []),
  ];

  const meta = NAV_META[activeNav];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex">
      {/* Mobile Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 lg:translate-x-0 lg:static lg:shrink-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#0F6B4B] flex items-center justify-center text-white shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <span className="text-sm font-bold tracking-tight text-slate-900 truncate whitespace-nowrap">
              Tahfidz Pesantren
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Tutup navigasi"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded lg:hidden"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Menu utama">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setActiveNav(item.key);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-emerald-50 text-[#0F6B4B]'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 truncate">{user.nama}</p>
              <p className="text-xs text-slate-500 truncate">
                {labelRole(user.role)} · {user.email}
              </p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Keluar"
              aria-label="Keluar dari sistem"
              className="p-2 text-slate-400 hover:text-[#BE123C] hover:bg-rose-50 rounded-lg transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka menu navigasi"
              className="p-2 -ml-2 text-slate-600 hover:bg-slate-100 rounded-lg lg:hidden"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-semibold tracking-tight text-slate-900 truncate">
                {meta.title}
              </h1>
              <p className="hidden sm:block text-xs text-slate-500 truncate">
                {meta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {canRecord && (
              <button
                type="button"
                onClick={() => {
                  setActiveNav('setoran');
                  setQuickRecordOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F6B4B] hover:bg-[#0B533A] text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                Catat Setoran
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {dataError && (
            <div
              role="alert"
              className="mb-5 px-4 py-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-[#BE123C] flex items-center justify-between gap-4"
            >
              <span>{dataError}</span>
              <button
                type="button"
                onClick={() => refreshAll()}
                className="text-xs font-semibold underline whitespace-nowrap"
              >
                Coba Lagi
              </button>
            </div>
          )}

          {activeNav === 'dashboard' && (
            <DashboardView
              data={dashboard}
              loading={loadingData}
              bulan={bulan}
              tahun={tahun}
              onPeriodChange={handlePeriodChange}
              onNavigate={(tab) => setActiveNav(tab as NavKey)}
              canRecord={canRecord}
              onQuickRecord={() => {
                setActiveNav('setoran');
                setQuickRecordOpen(true);
              }}
            />
          )}

          {activeNav === 'setoran' && (
            <SetoranView
              user={user}
              items={setoranList}
              santriList={santriList}
              pengajarList={pengajarList}
              loading={loadingData}
              onRefresh={() => refreshAll()}
              externalModalOpen={quickRecordOpen}
              onCloseExternalModal={() => setQuickRecordOpen(false)}
            />
          )}

          {activeNav === 'monitoring' && (
            <MonitoringView
              items={monitoring}
              bulan={bulan}
              tahun={tahun}
              onPeriodChange={handlePeriodChange}
              loading={loadingData}
            />
          )}

          {activeNav === 'target' && (
            <TargetView
              user={user}
              targets={targetList}
              monitoring={monitoring}
              halaqahList={halaqahList}
              santriList={santriList}
              bulan={bulan}
              tahun={tahun}
              onPeriodChange={handlePeriodChange}
              onRefresh={() => refreshAll()}
            />
          )}

          {activeNav === 'master' && (
            <MasterDataView
              user={user}
              santriList={santriList}
              pengajarList={pengajarList}
              halaqahList={halaqahList}
              onRefresh={() => refreshAll()}
            />
          )}

          {activeNav === 'laporan' && (
            <LaporanView santriList={santriList} pengajarList={pengajarList} />
          )}

          {activeNav === 'users' && user.role === 'admin' && (
            <UsersView currentUser={user} pengajarList={pengajarList} />
          )}
        </main>
      </div>
    </div>
  );
}
