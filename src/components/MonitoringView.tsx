import { useMemo, useState } from 'react';
import { History, Search } from 'lucide-react';
import { Modal } from './Modal.tsx';
import { apiRequest } from '../lib/api.ts';
import {
  NAMA_BULAN,
  formatAngka,
  formatTanggalId,
  labelJenisSetoran,
  nilaiColorClass,
  statusPerkembanganLabel,
} from '../lib/quranData.ts';
import type { SantriMonitoring, Setoran } from '../types.ts';

interface MonitoringViewProps {
  items: SantriMonitoring[];
  bulan: number;
  tahun: number;
  onPeriodChange: (bulan: number, tahun: number) => void;
  loading: boolean;
}

export function MonitoringView({
  items,
  bulan,
  tahun,
  onPeriodChange,
  loading,
}: MonitoringViewProps) {
  const [statusFilter, setStatusFilter] = useState<'semua' | 'aktif' | 'menurun' | 'belum_setor'>('semua');
  const [search, setSearch] = useState('');

  const [selectedSantri, setSelectedSantri] = useState<SantriMonitoring | null>(null);
  const [riwayat, setRiwayat] = useState<Setoran[]>([]);
  const [riwayatLoading, setRiwayatLoading] = useState(false);

  const years = Array.from({ length: 5 }, (_, idx) => new Date().getFullYear() - 2 + idx);

  async function openHistory(s: SantriMonitoring) {
    setSelectedSantri(s);
    setRiwayat([]);
    setRiwayatLoading(true);
    try {
      const res = await apiRequest<{ riwayat: Setoran[] }>(`/api/monitoring/${s.santriId}`);
      setRiwayat(res.riwayat);
    } catch {
      setRiwayat([]);
    } finally {
      setRiwayatLoading(false);
    }
  }

  const filtered = useMemo(() => {
    return items.filter((s) => {
      if (statusFilter === 'aktif' && s.statusPerkembangan !== 'aktif' && s.statusPerkembangan !== 'stabil') {
        return false;
      }
      if (statusFilter === 'menurun' && s.statusPerkembangan !== 'menurun') return false;
      if (statusFilter === 'belum_setor' && s.statusPerkembangan !== 'belum_setor') return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          s.namaLengkap.toLowerCase().includes(q) ||
          s.nis.toLowerCase().includes(q) ||
          s.kelas.toLowerCase().includes(q) ||
          s.halaqahNama.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [items, statusFilter, search]);

  const counts = useMemo(() => {
    return {
      aktif: items.filter((i) => i.statusPerkembangan === 'aktif' || i.statusPerkembangan === 'stabil').length,
      menurun: items.filter((i) => i.statusPerkembangan === 'menurun').length,
      belumSetor: items.filter((i) => i.statusPerkembangan === 'belum_setor').length,
      tercapai: items.filter((i) => i.tercapai).length,
    };
  }, [items]);

  return (
    <div className="space-y-5">
      {/* Compact Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Santri Aktif</p>
          <p className="mt-1 text-2xl font-semibold font-mono tabular-nums text-[#0F6B4B]">{counts.aktif}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Mencapai Target</p>
          <p className="mt-1 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {counts.tercapai} / {items.length}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Pencapaian Menurun</p>
          <p className="mt-1 text-2xl font-semibold font-mono tabular-nums text-[#B45309]">{counts.menurun}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Belum Setor Bulan Ini</p>
          <p className="mt-1 text-2xl font-semibold font-mono tabular-nums text-[#BE123C]">{counts.belumSetor}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {[
              { id: 'semua', label: 'Semua' },
              { id: 'aktif', label: 'Aktif' },
              { id: 'menurun', label: 'Menurun' },
              { id: 'belum_setor', label: 'Belum Setor' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id as typeof statusFilter)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari santri, kelas, halaqah..."
              className="pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 bg-white w-56 focus:outline-none focus:ring-2 focus:ring-[#0F6B4B]/20 focus:border-[#0F6B4B]"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Pilih bulan monitoring"
            value={bulan}
            onChange={(e) => onPeriodChange(Number(e.target.value), tahun)}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700"
          >
            {NAMA_BULAN.map((name, idx) => (
              <option key={name} value={idx + 1}>
                {name}
              </option>
            ))}
          </select>
          <select
            aria-label="Pilih tahun monitoring"
            value={tahun}
            onChange={(e) => onPeriodChange(bulan, Number(e.target.value))}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Monitoring Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading && items.length === 0 ? (
          <div className="p-8 space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-10 rounded bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-slate-600">Tidak ada data santri untuk filter yang dipilih.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70">
                  <th className="py-3 px-5 text-xs font-medium text-slate-500">Santri</th>
                  <th className="py-3 px-4 text-xs font-medium text-slate-500">Halaqah</th>
                  <th className="py-3 px-3 text-xs font-medium text-slate-500 text-right">Juz</th>
                  <th className="py-3 px-3 text-xs font-medium text-slate-500 text-right">Hafalan Baru</th>
                  <th className="py-3 px-3 text-xs font-medium text-slate-500 text-right">Murojaah</th>
                  <th className="py-3 px-4 text-xs font-medium text-slate-500">Progres {NAMA_BULAN[bulan - 1].slice(0, 3)}</th>
                  <th className="py-3 px-4 text-xs font-medium text-slate-500">Status</th>
                  <th className="py-3 px-5 text-xs font-medium text-slate-500 text-right">Riwayat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((s) => {
                  const st = statusPerkembanganLabel(s.statusPerkembangan);
                  const barWidth = Math.min(100, s.persentaseTarget);
                  return (
                    <tr key={s.santriId} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-5">
                        <p className="text-sm font-medium text-slate-900 whitespace-nowrap">{s.namaLengkap}</p>
                        <p className="text-xs text-slate-500 whitespace-nowrap">
                          {s.nis} · {s.kelas} · {s.jenjang}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-xs font-medium text-slate-700 whitespace-nowrap">{s.halaqahNama}</p>
                        <p className="text-[11px] text-slate-400 whitespace-nowrap">{s.pengajarNama}</p>
                      </td>
                      <td className="py-3 px-3 text-xs font-mono tabular-nums text-slate-700 text-right">
                        {s.totalJuzTercakup} juz
                        {s.juzTerdaftar.length > 0 && (
                          <span className="block text-[10px] text-slate-400">
                            {s.juzTerdaftar.slice(0, 4).join(', ')}
                            {s.juzTerdaftar.length > 4 ? '…' : ''}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-xs font-mono tabular-nums text-right">
                        <span className="font-semibold text-[#0F6B4B]">{formatAngka(s.totalHalamanBaru)} hlm</span>
                        <span className="block text-[11px] text-slate-400">
                          bln ini: {formatAngka(s.bulanHalamanBaru)}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-xs font-mono tabular-nums text-right">
                        <span className="font-medium text-slate-700">{formatAngka(s.totalHalamanMurojaah)} hlm</span>
                        <span className="block text-[11px] text-slate-400">
                          bln ini: {formatAngka(s.bulanHalamanMurojaah)}
                        </span>
                      </td>
                      <td className="py-3 px-4 min-w-[160px]">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-mono tabular-nums text-slate-600">
                            {formatAngka(s.bulanHalamanBaru)} / {formatAngka(s.targetBulanHalaman)} hlm
                          </span>
                          <span
                            className={`font-mono tabular-nums font-semibold ${
                              s.tercapai ? 'text-[#0F6B4B]' : 'text-[#BE123C]'
                            }`}
                          >
                            {s.persentaseTarget}%
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${barWidth}%`,
                              backgroundColor: s.tercapai ? '#0F6B4B' : '#BE123C',
                            }}
                          />
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`text-xs font-medium ${st.colorClass}`}>{st.text}</span>
                        {s.setoranTerakhir && (
                          <span className="block text-[11px] text-slate-400">
                            Terakhir: {formatTanggalId(s.setoranTerakhir)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openHistory(s)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
                        >
                          <History className="w-3.5 h-3.5" />
                          Detail
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* History Modal */}
      <Modal
        open={Boolean(selectedSantri)}
        onClose={() => setSelectedSantri(null)}
        title={selectedSantri ? `Riwayat Hafalan — ${selectedSantri.namaLengkap}` : 'Riwayat Hafalan'}
        description={
          selectedSantri
            ? `NIS ${selectedSantri.nis} · ${selectedSantri.kelas} (${selectedSantri.jenjang}) · ${selectedSantri.halaqahNama}`
            : ''
        }
        maxWidth="max-w-3xl"
      >
        {selectedSantri && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-lg bg-slate-50">
                <p className="text-[11px] text-slate-500">Total Hafalan Baru</p>
                <p className="mt-0.5 text-sm font-semibold font-mono tabular-nums text-[#0F6B4B]">
                  {formatAngka(selectedSantri.totalHalamanBaru)} hlm
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50">
                <p className="text-[11px] text-slate-500">Total Murojaah</p>
                <p className="mt-0.5 text-sm font-semibold font-mono tabular-nums text-slate-800">
                  {formatAngka(selectedSantri.totalHalamanMurojaah)} hlm
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50">
                <p className="text-[11px] text-slate-500">Juz Tercakup</p>
                <p className="mt-0.5 text-sm font-semibold font-mono tabular-nums text-slate-800">
                  {selectedSantri.totalJuzTercakup} juz
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50">
                <p className="text-[11px] text-slate-500">Capaian Bulan Ini</p>
                <p className="mt-0.5 text-sm font-semibold font-mono tabular-nums text-slate-800">
                  {selectedSantri.persentaseTarget}%
                </p>
              </div>
            </div>

            {riwayatLoading ? (
              <div className="space-y-2">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-9 rounded bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : riwayat.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                Belum ada riwayat setoran untuk santri ini.
              </p>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50">
                      <th className="py-2.5 px-3 text-xs font-medium text-slate-500">Tanggal</th>
                      <th className="py-2.5 px-3 text-xs font-medium text-slate-500">Jenis</th>
                      <th className="py-2.5 px-3 text-xs font-medium text-slate-500">Surah & Ayat</th>
                      <th className="py-2.5 px-3 text-xs font-medium text-slate-500 text-right">Juz / Hlm</th>
                      <th className="py-2.5 px-3 text-xs font-medium text-slate-500">Nilai</th>
                      <th className="py-2.5 px-3 text-xs font-medium text-slate-500">Catatan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {riwayat.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2.5 px-3 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {formatTanggalId(r.tanggal)}
                        </td>
                        <td className="py-2.5 px-3 text-xs text-slate-700 whitespace-nowrap">
                          {labelJenisSetoran(r.jenisSetoran)}
                        </td>
                        <td className="py-2.5 px-3 text-xs text-slate-900 whitespace-nowrap">
                          {r.namaSurah} ({r.ayatAwal}-{r.ayatAkhir})
                        </td>
                        <td className="py-2.5 px-3 text-xs font-mono tabular-nums text-slate-700 text-right whitespace-nowrap">
                          J{r.juz} · {formatAngka(r.halaman)} hlm
                        </td>
                        <td className={`py-2.5 px-3 text-xs whitespace-nowrap ${nilaiColorClass(r.nilai)}`}>
                          {r.nilai}
                        </td>
                        <td className="py-2.5 px-3 text-xs text-slate-600">
                          {r.catatan || '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
