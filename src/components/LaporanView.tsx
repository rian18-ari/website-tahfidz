import { useCallback, useEffect, useMemo, useState } from 'react';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { apiRequest, downloadFile } from '../lib/api.ts';
import { NAMA_BULAN } from '../lib/quranData.ts';
import type { Pengajar, ReportType, Santri } from '../types.ts';

interface ReportResponse {
  title: string;
  subtitle: string;
  columns: Array<{ key: string; header: string; width: number }>;
  rows: Array<Record<string, string | number>>;
  summary: Array<{ label: string; value: string }>;
}

interface LaporanViewProps {
  santriList: Santri[];
  pengajarList: Pengajar[];
}

const REPORT_TYPES: Array<{ id: ReportType; label: string }> = [
  { id: 'santri', label: 'Per Santri' },
  { id: 'halaqah', label: 'Per Halaqah' },
  { id: 'setoran', label: 'Baru & Murojaah' },
  { id: 'target', label: 'Target Bulanan' },
];

export function LaporanView({ santriList, pengajarList }: LaporanViewProps) {
  const now = new Date();
  const [type, setType] = useState<ReportType>('santri');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [santriId, setSantriId] = useState('');
  const [kelas, setKelas] = useState('');
  const [pengajarId, setPengajarId] = useState('');
  const [bulan, setBulan] = useState(now.getMonth() + 1);
  const [tahun, setTahun] = useState(now.getFullYear());

  const [report, setReport] = useState<ReportResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState<'excel' | 'pdf' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const kelasOptions = useMemo(
    () => Array.from(new Set(santriList.map((s) => s.kelas))).sort(),
    [santriList]
  );

  const years = Array.from({ length: 5 }, (_, idx) => now.getFullYear() - 2 + idx);

  const buildQueryString = useCallback(() => {
    const params = new URLSearchParams();
    params.set('type', type);
    params.set('bulan', String(bulan));
    params.set('tahun', String(tahun));
    if (startDate) params.set('startDate', startDate);
    if (endDate) params.set('endDate', endDate);
    if (santriId) params.set('santriId', santriId);
    if (kelas) params.set('kelas', kelas);
    if (pengajarId) params.set('pengajarId', pengajarId);
    return params.toString();
  }, [type, bulan, tahun, startDate, endDate, santriId, kelas, pengajarId]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await apiRequest<ReportResponse>(`/api/laporan?${buildQueryString()}`);
        if (!cancelled) setReport(res);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Gagal memuat laporan.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [buildQueryString]);

  async function handleExport(format: 'excel' | 'pdf') {
    setExporting(format);
    setError(null);
    try {
      const ext = format === 'excel' ? 'xlsx' : 'pdf';
      await downloadFile(
        `/api/laporan/export/${format}?${buildQueryString()}`,
        `laporan-tahfidz-${type}.${ext}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengekspor laporan.');
    } finally {
      setExporting(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Report Type Tabs + Export Buttons */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {REPORT_TYPES.map((rt) => (
            <button
              key={rt.id}
              type="button"
              onClick={() => setType(rt.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                type === rt.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {rt.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => handleExport('excel')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border border-[#0F6B4B] text-[#0F6B4B] bg-white hover:bg-emerald-50 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-4 h-4" />
            {exporting === 'excel' ? 'Menyiapkan...' : 'Ekspor Excel'}
          </button>
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => handleExport('pdf')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F6B4B] hover:bg-[#0B533A] text-white disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            <FileText className="w-4 h-4" />
            {exporting === 'pdf' ? 'Menyiapkan...' : 'Ekspor PDF'}
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          {(type === 'target' || type === 'santri') && (
            <>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Bulan</label>
                <select
                  value={bulan}
                  onChange={(e) => setBulan(Number(e.target.value))}
                  className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 bg-white"
                >
                  {NAMA_BULAN.map((n, idx) => (
                    <option key={n} value={idx + 1}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Tahun</label>
                <select
                  value={tahun}
                  onChange={(e) => setTahun(Number(e.target.value))}
                  className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 bg-white"
                >
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          {(type === 'setoran' || type === 'halaqah') && (
            <>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Dari Tanggal</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Sampai Tanggal</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Santri</label>
            <select
              value={santriId}
              onChange={(e) => setSantriId(e.target.value)}
              className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 bg-white"
            >
              <option value="">Semua Santri</option>
              {santriList.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.namaLengkap}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Kelas</label>
            <select
              value={kelas}
              onChange={(e) => setKelas(e.target.value)}
              className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 bg-white"
            >
              <option value="">Semua Kelas</option>
              {kelasOptions.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Pengajar</label>
            <select
              value={pengajarId}
              onChange={(e) => setPengajarId(e.target.value)}
              className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 bg-white"
            >
              <option value="">Semua Pengajar</option>
              {pengajarList.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.namaLengkap}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={() => {
                setStartDate('');
                setEndDate('');
                setSantriId('');
                setKelas('');
                setPengajarId('');
              }}
              className="w-full py-2 px-3 text-xs font-medium rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
            >
              Reset Filter
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-[#BE123C]">
          {error}
        </div>
      )}

      {/* Preview Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {report && (
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">{report.title}</h2>
              <p className="text-xs text-slate-500 mt-0.5">{report.subtitle}</p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
              {report.summary.map((s) => (
                <div key={s.label}>
                  <span className="text-slate-400">{s.label}: </span>
                  <span className="font-mono tabular-nums font-semibold text-[#0F6B4B]">{s.value}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {loading && !report ? (
          <div className="p-8 space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-9 rounded bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : !report || report.rows.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Tidak ada data yang cocok dengan filter laporan saat ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70">
                  {report.columns.map((col) => (
                    <th key={col.key} className="py-3 px-4 text-xs font-medium text-slate-500 whitespace-nowrap">
                      {col.header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/80">
                    {report.columns.map((col) => {
                      const val = row[col.key];
                      const isNum = typeof val === 'number';
                      return (
                        <td
                          key={col.key}
                          className={`py-2.5 px-4 text-xs text-slate-700 whitespace-nowrap ${
                            isNum ? 'font-mono tabular-nums text-right' : ''
                          }`}
                        >
                          {val ?? '-'}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
