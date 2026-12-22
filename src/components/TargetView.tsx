import { useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Modal } from './Modal.tsx';
import { apiRequest } from '../lib/api.ts';
import { JENJANG_OPTIONS, NAMA_BULAN, formatAngka } from '../lib/quranData.ts';
import type {
  AuthUser,
  Halaqah,
  Santri,
  SantriMonitoring,
  TargetHafalan,
  TargetScopeType,
} from '../types.ts';

interface TargetViewProps {
  user: AuthUser;
  targets: TargetHafalan[];
  monitoring: SantriMonitoring[];
  halaqahList: Halaqah[];
  santriList: Santri[];
  bulan: number;
  tahun: number;
  onPeriodChange: (bulan: number, tahun: number) => void;
  onRefresh: () => Promise<void>;
}

const SCOPE_LABELS: Record<TargetScopeType, string> = {
  semua: 'Semua Santri',
  jenjang: 'Berdasarkan Jenjang',
  kelas: 'Berdasarkan Kelas',
  halaqah: 'Berdasarkan Halaqah',
  santri: 'Santri Tertentu',
};

export function TargetView({
  user,
  targets,
  monitoring,
  halaqahList,
  santriList,
  bulan,
  tahun,
  onPeriodChange,
  onRefresh,
}: TargetViewProps) {
  const isAdmin = user.role === 'admin';
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TargetHafalan | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    bulan: String(bulan),
    tahun: String(tahun),
    scopeType: 'semua' as TargetScopeType,
    scopeValue: 'Semua Santri',
    targetJuz: '0.25',
    targetHalaman: '5',
    keterangan: '',
  });

  const years = Array.from({ length: 5 }, (_, idx) => new Date().getFullYear() - 2 + idx);

  function openCreate() {
    setEditing(null);
    setForm({
      bulan: String(bulan),
      tahun: String(tahun),
      scopeType: 'semua',
      scopeValue: 'Semua Santri',
      targetJuz: '0.25',
      targetHalaman: '5',
      keterangan: '',
    });
    setError(null);
    setModalOpen(true);
  }

  function openEdit(t: TargetHafalan) {
    setEditing(t);
    setForm({
      bulan: String(t.bulan),
      tahun: String(t.tahun),
      scopeType: t.scopeType,
      scopeValue: t.scopeValue,
      targetJuz: String(t.targetJuz),
      targetHalaman: String(t.targetHalaman),
      keterangan: t.keterangan,
    });
    setError(null);
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const payload = {
        bulan: Number(form.bulan),
        tahun: Number(form.tahun),
        scopeType: form.scopeType,
        scopeValue: form.scopeType === 'semua' ? 'Semua Santri' : form.scopeValue.trim(),
        targetJuz: Number(form.targetJuz),
        targetHalaman: Number(form.targetHalaman),
        keterangan: form.keterangan.trim(),
      };
      if (editing) {
        await apiRequest(`/api/target/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/api/target', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      await onRefresh();
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan target hafalan.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    try {
      await apiRequest(`/api/target/${id}`, { method: 'DELETE' });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus target.');
    }
  }

  const periodTargets = targets.filter((t) => t.bulan === bulan && t.tahun === tahun);

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <select
            aria-label="Pilih bulan target"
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
            aria-label="Pilih tahun target"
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

        {isAdmin && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F6B4B] hover:bg-[#0B533A] text-white whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Tetapkan Target
          </button>
        )}
      </div>

      {/* Configured Targets */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Aturan Target {NAMA_BULAN[bulan - 1]} {tahun}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Prioritas penerapan: Santri tertentu, Halaqah, Kelas, Jenjang, lalu Semua Santri.
          </p>
        </div>

        {periodTargets.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-slate-600">
              Belum ada target khusus untuk {NAMA_BULAN[bulan - 1]} {tahun}. Sistem menggunakan standar default 0,25 juz (5 halaman).
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70">
                  <th className="py-2.5 px-5 text-xs font-medium text-slate-500">Cakupan</th>
                  <th className="py-2.5 px-4 text-xs font-medium text-slate-500">Sasaran</th>
                  <th className="py-2.5 px-4 text-xs font-medium text-slate-500 text-right">Target Juz</th>
                  <th className="py-2.5 px-4 text-xs font-medium text-slate-500 text-right">Target Halaman</th>
                  <th className="py-2.5 px-4 text-xs font-medium text-slate-500">Keterangan</th>
                  {isAdmin && <th className="py-2.5 px-5 text-xs font-medium text-slate-500 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {periodTargets.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-5 text-xs font-medium text-slate-700 whitespace-nowrap">
                      {SCOPE_LABELS[t.scopeType]}
                    </td>
                    <td className="py-3 px-4 text-sm font-medium text-slate-900 whitespace-nowrap">
                      {t.scopeValue}
                    </td>
                    <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-700 text-right">
                      {formatAngka(t.targetJuz, 2)} juz
                    </td>
                    <td className="py-3 px-4 text-xs font-mono tabular-nums font-semibold text-[#0F6B4B] text-right">
                      {formatAngka(t.targetHalaman)} hlm
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500">{t.keterangan || '-'}</td>
                    {isAdmin && (
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(t)}
                            aria-label="Edit target"
                            className="p-1.5 text-slate-400 hover:text-[#0F6B4B] hover:bg-emerald-50 rounded"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(t.id)}
                            aria-label="Hapus target"
                            className="p-1.5 text-slate-400 hover:text-[#BE123C] hover:bg-rose-50 rounded"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Auto-calculated Progress per Santri */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Persentase Pencapaian Setiap Santri
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Dihitung otomatis dari total halaman hafalan baru bulan {NAMA_BULAN[bulan - 1]} {tahun}.
          </p>
        </div>

        {monitoring.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">Belum ada data santri.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70">
                  <th className="py-2.5 px-5 text-xs font-medium text-slate-500">Santri</th>
                  <th className="py-2.5 px-4 text-xs font-medium text-slate-500">Kelas / Halaqah</th>
                  <th className="py-2.5 px-3 text-xs font-medium text-slate-500 text-right">Target (Juz / Hlm)</th>
                  <th className="py-2.5 px-3 text-xs font-medium text-slate-500 text-right">Tercapai</th>
                  <th className="py-2.5 px-4 text-xs font-medium text-slate-500">Progres</th>
                  <th className="py-2.5 px-5 text-xs font-medium text-slate-500 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {monitoring.map((m) => (
                  <tr key={m.santriId} className="hover:bg-slate-50/80">
                    <td className="py-3 px-5">
                      <p className="text-sm font-medium text-slate-900">{m.namaLengkap}</p>
                      <p className="text-xs text-slate-500 font-mono tabular-nums">{m.nis}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {m.kelas} · {m.halaqahNama}
                    </td>
                    <td className="py-3 px-3 text-xs font-mono tabular-nums text-slate-700 text-right whitespace-nowrap">
                      {formatAngka(m.targetBulanJuz, 2)} juz · {formatAngka(m.targetBulanHalaman)} hlm
                    </td>
                    <td className="py-3 px-3 text-xs font-mono tabular-nums text-slate-900 font-medium text-right whitespace-nowrap">
                      {formatAngka(m.bulanHalamanBaru)} hlm
                    </td>
                    <td className="py-3 px-4 min-w-[160px]">
                      <div className="flex items-center gap-2.5">
                        <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(100, m.persentaseTarget)}%`,
                              backgroundColor: m.tercapai ? '#0F6B4B' : '#BE123C',
                            }}
                          />
                        </div>
                        <span className="text-xs font-mono tabular-nums font-semibold w-11 text-right">
                          {m.persentaseTarget}%
                        </span>
                      </div>
                    </td>
                    <td
                      className={`py-3 px-5 text-xs font-semibold text-right whitespace-nowrap ${
                        m.tercapai ? 'text-[#0F6B4B]' : 'text-[#BE123C]'
                      }`}
                    >
                      {m.tercapai ? 'Tercapai' : 'Belum Tercapai'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Perbarui Target Hafalan' : 'Tetapkan Target Bulanan'}
        description="Konversi acuan mushaf standar: 1 juz ≈ 20 halaman."
      >
        {error && (
          <div className="mb-4 px-4 py-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-[#BE123C]">
            {error}
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="tg-bulan" className="block text-xs font-medium text-slate-700 mb-1.5">
                Bulan
              </label>
              <select
                id="tg-bulan"
                value={form.bulan}
                onChange={(e) => setForm((f) => ({ ...f, bulan: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
              >
                {NAMA_BULAN.map((n, idx) => (
                  <option key={n} value={idx + 1}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="tg-tahun" className="block text-xs font-medium text-slate-700 mb-1.5">
                Tahun
              </label>
              <input
                id="tg-tahun"
                type="number"
                min={2020}
                max={2100}
                required
                value={form.tahun}
                onChange={(e) => setForm((f) => ({ ...f, tahun: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="tg-scope" className="block text-xs font-medium text-slate-700 mb-1.5">
                Cakupan Target
              </label>
              <select
                id="tg-scope"
                value={form.scopeType}
                onChange={(e) => {
                  const next = e.target.value as TargetScopeType;
                  let defaultVal = 'Semua Santri';
                  if (next === 'jenjang') defaultVal = JENJANG_OPTIONS[0];
                  if (next === 'halaqah') defaultVal = halaqahList[0]?.nama ?? '';
                  if (next === 'santri') defaultVal = santriList[0]?.namaLengkap ?? '';
                  if (next === 'kelas') defaultVal = santriList[0]?.kelas ?? 'VII-A';
                  setForm((f) => ({ ...f, scopeType: next, scopeValue: defaultVal }));
                }}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
              >
                {Object.entries(SCOPE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            {form.scopeType !== 'semua' && (
              <div>
                <label htmlFor="tg-val" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Pilih / Isi Sasaran
                </label>
                {form.scopeType === 'jenjang' ? (
                  <select
                    id="tg-val"
                    value={form.scopeValue}
                    onChange={(e) => setForm((f) => ({ ...f, scopeValue: e.target.value }))}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
                  >
                    {JENJANG_OPTIONS.map((j) => (
                      <option key={j} value={j}>
                        {j}
                      </option>
                    ))}
                  </select>
                ) : form.scopeType === 'halaqah' ? (
                  <select
                    id="tg-val"
                    value={form.scopeValue}
                    onChange={(e) => setForm((f) => ({ ...f, scopeValue: e.target.value }))}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
                  >
                    {halaqahList.map((h) => (
                      <option key={h.id} value={h.nama}>
                        {h.nama}
                      </option>
                    ))}
                  </select>
                ) : form.scopeType === 'santri' ? (
                  <select
                    id="tg-val"
                    value={form.scopeValue}
                    onChange={(e) => setForm((f) => ({ ...f, scopeValue: e.target.value }))}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
                  >
                    {santriList.map((s) => (
                      <option key={s.id} value={s.namaLengkap}>
                        {s.namaLengkap} ({s.nis})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id="tg-val"
                    type="text"
                    required
                    value={form.scopeValue}
                    onChange={(e) => setForm((f) => ({ ...f, scopeValue: e.target.value }))}
                    placeholder="Contoh: VIII-A"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                  />
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="tg-juz" className="block text-xs font-medium text-slate-700 mb-1.5">
                Target Juz
              </label>
              <input
                id="tg-juz"
                type="number"
                step="0.05"
                min={0}
                max={30}
                required
                value={form.targetJuz}
                onChange={(e) => {
                  const juz = Number(e.target.value);
                  setForm((f) => ({
                    ...f,
                    targetJuz: e.target.value,
                    targetHalaman: !Number.isNaN(juz) ? String(Math.round(juz * 20 * 10) / 10) : f.targetHalaman,
                  }));
                }}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label htmlFor="tg-hlm" className="block text-xs font-medium text-slate-700 mb-1.5">
                Target Halaman
              </label>
              <input
                id="tg-hlm"
                type="number"
                step="0.5"
                min={0.5}
                max={604}
                required
                value={form.targetHalaman}
                onChange={(e) => {
                  const hlm = Number(e.target.value);
                  setForm((f) => ({
                    ...f,
                    targetHalaman: e.target.value,
                    targetJuz: !Number.isNaN(hlm) ? String(Math.round((hlm / 20) * 100) / 100) : f.targetJuz,
                  }));
                }}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300"
              />
            </div>
          </div>

          <div>
            <label htmlFor="tg-ket" className="block text-xs font-medium text-slate-700 mb-1.5">
              Keterangan
            </label>
            <input
              id="tg-ket"
              type="text"
              value={form.keterangan}
              onChange={(e) => setForm((f) => ({ ...f, keterangan: e.target.value }))}
              placeholder="Contoh: Target standar hafalan baru reguler"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 text-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-xs font-semibold rounded-lg bg-[#0F6B4B] hover:bg-[#0B533A] text-white disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : 'Simpan Target'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
