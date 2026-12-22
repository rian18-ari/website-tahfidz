import { useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { ArrowRight } from 'lucide-react';
import type { DashboardData } from '../types.ts';
import {
  NAMA_BULAN,
  formatAngka,
  formatTanggalId,
  labelJenisSetoran,
  nilaiColorClass,
} from '../lib/quranData.ts';

interface DashboardViewProps {
  data: DashboardData | null;
  loading: boolean;
  bulan: number;
  tahun: number;
  onPeriodChange: (bulan: number, tahun: number) => void;
  onNavigate: (tab: string) => void;
  onQuickRecord?: () => void;
  canRecord: boolean;
}

const NILAI_BAR_COLORS: Record<string, string> = {
  Mumtaz: '#0F6B4B',
  'Jayyid Jiddan': '#0369A1',
  Jayyid: '#D97706',
  'Perlu Perbaikan': '#BE123C',
};

export function DashboardView({
  data,
  loading,
  bulan,
  tahun,
  onPeriodChange,
  onNavigate,
  onQuickRecord,
  canRecord,
}: DashboardViewProps) {
  const [chartMode, setChartMode] = useState<'harian' | 'bulanan'>('harian');

  const years = Array.from({ length: 5 }, (_, idx) => new Date().getFullYear() - 2 + idx);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-xl border border-slate-200 bg-white animate-pulse" />
          ))}
        </div>
        <div className="h-80 rounded-xl border border-slate-200 bg-white animate-pulse" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
        <p className="text-sm text-slate-600">Data dashboard belum tersedia.</p>
      </div>
    );
  }

  const totalNilaiCount = data.distribusiNilai.reduce((acc, d) => acc + d.jumlah, 0);
  const chartData =
    chartMode === 'harian'
      ? data.grafikHarian.map((d) => ({
          label: d.label,
          hafalanBaru: d.hafalanBaru,
          murojaah: d.murojaah,
        }))
      : data.grafikBulanan.map((d) => ({
          label: d.bulan,
          hafalanBaru: d.hafalanBaru,
          murojaah: d.murojaah,
        }));
  const xKey = 'label';

  return (
    <div className="space-y-6">
      {/* Period Selector Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">
            Ringkasan capaian tahfidz untuk periode{' '}
            <span className="font-semibold text-slate-900">
              {NAMA_BULAN[bulan - 1]} {tahun}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label="Pilih bulan"
            value={bulan}
            onChange={(e) => onPeriodChange(Number(e.target.value), tahun)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0F6B4B]/20 focus:border-[#0F6B4B]"
          >
            {NAMA_BULAN.map((name, idx) => (
              <option key={name} value={idx + 1}>
                {name}
              </option>
            ))}
          </select>
          <select
            aria-label="Pilih tahun"
            value={tahun}
            onChange={(e) => onPeriodChange(bulan, Number(e.target.value))}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0F6B4B]/20 focus:border-[#0F6B4B]"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500">Total Santri & Pengajar</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 font-mono tabular-nums">
            {data.kpi.totalSantri}
          </p>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            {data.kpi.santriAktif} aktif · {data.kpi.totalPengajar} pengajar · {data.kpi.totalHalaqah} halaqah
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500">Hafalan Baru ({NAMA_BULAN[bulan - 1].slice(0, 3)})</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-[#0F6B4B] font-mono tabular-nums">
            {data.kpi.totalSetoranBaruBulan}
          </p>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            Total {formatAngka(data.kpi.totalHalamanBaruBulan)} halaman · setoran tercatat
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500">Murojaah ({NAMA_BULAN[bulan - 1].slice(0, 3)})</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 font-mono tabular-nums">
            {data.kpi.totalMurojaahBulan}
          </p>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            Total {formatAngka(data.kpi.totalHalamanMurojaahBulan)} halaman · pengulangan hafalan
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500">Rata-rata Capaian Target</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 font-mono tabular-nums">
            {data.kpi.rataRataPencapaian}%
          </p>
          <p className="mt-2 text-xs text-[#BE123C] font-medium tabular-nums">
            {data.kpi.jumlahBelumTarget} santri belum mencapai target
          </p>
        </div>
      </div>

      {/* Main Chart + Penilaian Distribution */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-8 bg-white rounded-xl border border-slate-200 p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Perkembangan Hafalan {chartMode === 'harian' ? 'Harian' : 'Bulanan'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {chartMode === 'harian'
                  ? 'Volume halaman setoran 14 hari terakhir'
                  : 'Perbandingan halaman hafalan baru dan murojaah 6 bulan terakhir'}
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setChartMode('harian')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  chartMode === 'harian'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Harian
              </button>
              <button
                type="button"
                onClick={() => setChartMode('bulanan')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  chartMode === 'bulanan'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Bulanan
              </button>
            </div>
          </div>

          <div className="w-full h-72 flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 6, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey={xKey}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                    fontSize: '12px',
                  }}
                  formatter={(value: unknown, name: unknown) => [
                    `${formatAngka(Number(value))} hlm`,
                    name === 'hafalanBaru' ? 'Hafalan Baru' : 'Murojaah',
                  ]}
                />
                <Legend
                  iconType="square"
                  wrapperStyle={{ fontSize: '12px', paddingTop: '12px' }}
                  formatter={(value: string) =>
                    value === 'hafalanBaru' ? 'Hafalan Baru' : 'Murojaah'
                  }
                />
                <Bar dataKey="hafalanBaru" fill="#0F6B4B" radius={[4, 4, 0, 0]} maxBarSize={28} />
                <Bar dataKey="murojaah" fill="#94A3B8" radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-4 bg-white rounded-xl border border-slate-200 p-6 flex flex-col">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Statistik Penilaian</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Distribusi nilai setoran {NAMA_BULAN[bulan - 1]} {tahun}
            </p>
          </div>

          <div className="mt-6 space-y-5 flex-1">
            {data.distribusiNilai.map((item) => {
              const pct = totalNilaiCount > 0 ? Math.round((item.jumlah / totalNilaiCount) * 100) : 0;
              return (
                <div key={item.nilai}>
                  <div className="flex items-center justify-between text-sm mb-1.5">
                    <span className="font-medium text-slate-800">{item.nilai}</span>
                    <span className="font-mono tabular-nums text-xs text-slate-500">
                      {item.jumlah} · {pct}%
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: NILAI_BAR_COLORS[item.nilai] ?? '#0F6B4B',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-4 mt-6 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Total setoran dinilai</span>
            <span className="font-mono tabular-nums font-semibold text-slate-900">
              {totalNilaiCount} setoran
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Split: Belum Mencapai Target & Setoran Terbaru */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Santri Belum Mencapai Target */}
        <div className="xl:col-span-6 bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Belum Mencapai Target</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Daftar santri yang masih di bawah target bulan ini
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('monitoring')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F6B4B] hover:text-[#0B533A] whitespace-nowrap shrink-0"
            >
              Monitoring
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {data.belumTarget.length === 0 ? (
            <div className="p-8 text-center flex-1 flex flex-col items-center justify-center">
              <p className="text-sm font-medium text-slate-900">
                {data.kpi.totalSantri === 0
                  ? 'Belum ada data santri.'
                  : 'Semua santri telah mencapai target bulan ini.'}
              </p>
              {data.kpi.totalSantri === 0 && (
                <button
                  type="button"
                  onClick={() => onNavigate('master')}
                  className="mt-3 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F6B4B] text-white hover:bg-[#0B533A]"
                >
                  Tambah Data Santri
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto flex-1">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70">
                    <th className="py-2.5 px-5 text-xs font-medium text-slate-500">Santri</th>
                    <th className="py-2.5 px-3 text-xs font-medium text-slate-500">Halaqah</th>
                    <th className="py-2.5 px-3 text-xs font-medium text-slate-500 text-right">Capaian</th>
                    <th className="py-2.5 px-5 text-xs font-medium text-slate-500 text-right">Persentase</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.belumTarget.map((s) => (
                    <tr key={s.santriId} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-5">
                        <p className="text-sm font-medium text-slate-900">{s.namaLengkap}</p>
                        <p className="text-xs text-slate-500 font-mono tabular-nums">
                          {s.nis} · {s.kelas}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600">{s.halaqahNama}</td>
                      <td className="py-3 px-3 text-xs text-slate-700 font-mono tabular-nums text-right">
                        {formatAngka(s.bulanHalamanBaru)} / {formatAngka(s.targetBulanHalaman)} hlm
                      </td>
                      <td className="py-3 px-5 text-xs font-mono tabular-nums text-right font-semibold text-[#BE123C]">
                        {s.persentaseTarget}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Setoran Terbaru */}
        <div className="xl:col-span-6 bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Setoran Terbaru</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Catatan hafalan baru dan murojaah terakhir
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('setoran')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F6B4B] hover:text-[#0B533A] whitespace-nowrap shrink-0"
            >
              Lihat Semua
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {data.setoranTerbaru.length === 0 ? (
            <div className="p-8 text-center flex-1 flex flex-col items-center justify-center">
              <p className="text-sm text-slate-600">Belum ada setoran yang dicatat.</p>
              {canRecord && onQuickRecord && (
                <button
                  type="button"
                  onClick={onQuickRecord}
                  className="mt-3 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F6B4B] text-white hover:bg-[#0B533A]"
                >
                  Catat Setoran Pertama
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto flex-1">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70">
                    <th className="py-2.5 px-5 text-xs font-medium text-slate-500">Santri & Surah</th>
                    <th className="py-2.5 px-3 text-xs font-medium text-slate-500">Jenis</th>
                    <th className="py-2.5 px-3 text-xs font-medium text-slate-500 text-right">Hlm</th>
                    <th className="py-2.5 px-5 text-xs font-medium text-slate-500 text-right">Nilai</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.setoranTerbaru.map((st) => (
                    <tr key={st.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-5">
                        <p className="text-sm font-medium text-slate-900">{st.santriNama}</p>
                        <p className="text-xs text-slate-500">
                          {st.namaSurah} ({st.ayatAwal}-{st.ayatAkhir}) · Juz {st.juz} · {formatTanggalId(st.tanggal)}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-700 whitespace-nowrap">
                        {labelJenisSetoran(st.jenisSetoran)}
                      </td>
                      <td className="py-3 px-3 text-xs font-mono tabular-nums text-slate-700 text-right">
                        {formatAngka(st.halaman)}
                      </td>
                      <td className={`py-3 px-5 text-xs text-right whitespace-nowrap ${nilaiColorClass(st.nilai)}`}>
                        {st.nilai}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
