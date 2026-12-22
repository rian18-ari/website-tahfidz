import { useState, useMemo, type FormEvent } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Modal } from './Modal.tsx';
import { apiRequest } from '../lib/api.ts';
import {
  DAFTAR_SURAH,
  NILAI_OPTIONS,
  formatAngka,
  formatTanggalId,
  labelJenisSetoran,
  nilaiColorClass,
} from '../lib/quranData.ts';
import type {
  AuthUser,
  JenisSetoran,
  NilaiHafalan,
  Pengajar,
  Santri,
  Setoran,
} from '../types.ts';

interface SetoranViewProps {
  user: AuthUser;
  items: Setoran[];
  santriList: Santri[];
  pengajarList: Pengajar[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  externalModalOpen?: boolean;
  onCloseExternalModal?: () => void;
}

interface FormState {
  tanggal: string;
  santriId: string;
  pengajarId: string;
  jenisSetoran: JenisSetoran;
  namaSurah: string;
  ayatAwal: string;
  ayatAkhir: string;
  juz: string;
  halaman: string;
  nilai: NilaiHafalan;
  catatan: string;
}

function defaultForm(santriList: Santri[], user: AuthUser): FormState {
  return {
    tanggal: new Date().toISOString().slice(0, 10),
    santriId: santriList[0] ? String(santriList[0].id) : '',
    pengajarId: user.pengajarId ? String(user.pengajarId) : '',
    jenisSetoran: 'hafalan_baru',
    namaSurah: 'Al-Mulk',
    ayatAwal: '1',
    ayatAkhir: '10',
    juz: '29',
    halaman: '1',
    nilai: 'Mumtaz',
    catatan: '',
  };
}

export function SetoranView({
  user,
  items,
  santriList,
  pengajarList,
  loading,
  onRefresh,
  externalModalOpen,
  onCloseExternalModal,
}: SetoranViewProps) {
  const canWrite = user.role === 'admin' || user.role === 'pengajar';

  const [jenisFilter, setJenisFilter] = useState<'semua' | JenisSetoran>('semua');
  const [nilaiFilter, setNilaiFilter] = useState<'semua' | NilaiHafalan>('semua');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Setoran | null>(null);
  const [form, setForm] = useState<FormState>(() => defaultForm(santriList, user));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const isDialogOpen = modalOpen || Boolean(externalModalOpen);

  function closeDialog() {
    setModalOpen(false);
    setEditing(null);
    setError(null);
    onCloseExternalModal?.();
  }

  function openCreate(defaultJenis: JenisSetoran = 'hafalan_baru') {
    setEditing(null);
    setForm({ ...defaultForm(santriList, user), jenisSetoran: defaultJenis });
    setError(null);
    setModalOpen(true);
  }

  function openEdit(item: Setoran) {
    setEditing(item);
    setForm({
      tanggal: item.tanggal.slice(0, 10),
      santriId: String(item.santriId),
      pengajarId: item.pengajarId ? String(item.pengajarId) : '',
      jenisSetoran: item.jenisSetoran,
      namaSurah: item.namaSurah,
      ayatAwal: String(item.ayatAwal),
      ayatAkhir: String(item.ayatAkhir),
      juz: String(item.juz),
      halaman: String(item.halaman),
      nilai: item.nilai,
      catatan: item.catatan,
    });
    setError(null);
    setModalOpen(true);
  }

  const selectedSurah = useMemo(
    () => DAFTAR_SURAH.find((s) => s.nama === form.namaSurah),
    [form.namaSurah]
  );

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (jenisFilter !== 'semua' && item.jenisSetoran !== jenisFilter) return false;
      if (nilaiFilter !== 'semua' && item.nilai !== nilaiFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          item.santriNama.toLowerCase().includes(q) ||
          item.santriNis.toLowerCase().includes(q) ||
          item.namaSurah.toLowerCase().includes(q) ||
          (item.pengajarNama ?? '').toLowerCase().includes(q) ||
          item.catatan.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [items, jenisFilter, nilaiFilter, search]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const payload = {
        tanggal: form.tanggal,
        santriId: Number(form.santriId),
        pengajarId: form.pengajarId ? Number(form.pengajarId) : null,
        jenisSetoran: form.jenisSetoran,
        namaSurah: form.namaSurah,
        ayatAwal: Number(form.ayatAwal),
        ayatAkhir: Number(form.ayatAkhir),
        juz: Number(form.juz),
        halaman: Number(form.halaman),
        nilai: form.nilai,
        catatan: form.catatan.trim(),
      };

      if (editing) {
        await apiRequest(`/api/setoran/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/api/setoran', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      await onRefresh();
      closeDialog();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan catatan setoran.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    setDeletingId(id);
    try {
      await apiRequest(`/api/setoran/${id}`, { method: 'DELETE' });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus setoran.');
    } finally {
      setDeletingId(null);
    }
  }

  const totalHlm = filtered.reduce((acc, r) => acc + r.halaman, 0);

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Segmented jenis filter */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {[
              { id: 'semua', label: 'Semua' },
              { id: 'hafalan_baru', label: 'Hafalan Baru' },
              { id: 'murojaah', label: 'Murojaah' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setJenisFilter(tab.id as 'semua' | JenisSetoran)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  jenisFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter nilai"
            value={nilaiFilter}
            onChange={(e) => setNilaiFilter(e.target.value as 'semua' | NilaiHafalan)}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0F6B4B]/20 focus:border-[#0F6B4B]"
          >
            <option value="semua">Semua Nilai</option>
            {NILAI_OPTIONS.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari santri atau surah..."
              className="pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 w-56 focus:outline-none focus:ring-2 focus:ring-[#0F6B4B]/20 focus:border-[#0F6B4B]"
            />
          </div>
        </div>

        {canWrite && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openCreate('murojaah')}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              + Murojaah
            </button>
            <button
              type="button"
              onClick={() => openCreate('hafalan_baru')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F6B4B] hover:bg-[#0B533A] text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Hafalan Baru
            </button>
          </div>
        )}
      </div>

      {/* Summary line */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
        <span>
          Menampilkan <strong className="text-slate-900 font-mono tabular-nums">{filtered.length}</strong> catatan
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Akumulasi volume{' '}
          <strong className="text-slate-900 font-mono tabular-nums">{formatAngka(totalHlm)}</strong> halaman
        </span>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading && items.length === 0 ? (
          <div className="p-8 space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-10 rounded bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-900">Belum ada catatan setoran yang cocok.</p>
            <p className="mt-1 text-xs text-slate-500">
              {canWrite
                ? 'Catat setoran hafalan baru atau murojaah santri menggunakan tombol di atas.'
                : 'Pengajar belum mencatat setoran untuk filter ini.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70">
                  <th className="py-3 px-5 text-xs font-medium text-slate-500">Tanggal</th>
                  <th className="py-3 px-4 text-xs font-medium text-slate-500">Santri</th>
                  <th className="py-3 px-4 text-xs font-medium text-slate-500">Jenis</th>
                  <th className="py-3 px-4 text-xs font-medium text-slate-500">Surah & Ayat</th>
                  <th className="py-3 px-3 text-xs font-medium text-slate-500 text-right">Juz</th>
                  <th className="py-3 px-3 text-xs font-medium text-slate-500 text-right">Hlm</th>
                  <th className="py-3 px-4 text-xs font-medium text-slate-500">Nilai</th>
                  <th className="py-3 px-4 text-xs font-medium text-slate-500">Catatan Pengajar</th>
                  {canWrite && <th className="py-3 px-5 text-xs font-medium text-slate-500 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-5 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {formatTanggalId(item.tanggal)}
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-sm font-medium text-slate-900 whitespace-nowrap">{item.santriNama}</p>
                      <p className="text-xs text-slate-500 whitespace-nowrap">
                        {item.santriNis} · {item.santriKelas}
                        {item.halaqahNama ? ` · ${item.halaqahNama}` : ''}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-700 whitespace-nowrap">
                      {labelJenisSetoran(item.jenisSetoran)}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-800 whitespace-nowrap">
                      <span className="font-medium">{item.namaSurah}</span>
                      <span className="text-slate-500 font-mono tabular-nums">
                        {' '}
                        {item.ayatAwal}–{item.ayatAkhir}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-xs font-mono tabular-nums text-slate-700 text-right">
                      {item.juz}
                    </td>
                    <td className="py-3 px-3 text-xs font-mono tabular-nums text-slate-700 text-right">
                      {formatAngka(item.halaman)}
                    </td>
                    <td className={`py-3 px-4 text-xs whitespace-nowrap ${nilaiColorClass(item.nilai)}`}>
                      {item.nilai}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-xs truncate" title={item.catatan}>
                      {item.catatan || '-'}
                      {item.pengajarNama && (
                        <span className="block text-[11px] text-slate-400 mt-0.5 truncate">
                          {item.pengajarNama}
                        </span>
                      )}
                    </td>
                    {canWrite && (
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            aria-label={`Edit setoran ${item.santriNama}`}
                            className="p-1.5 text-slate-400 hover:text-[#0F6B4B] hover:bg-emerald-50 rounded transition-colors"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === item.id}
                            onClick={() => handleDelete(item.id)}
                            aria-label={`Hapus setoran ${item.santriNama}`}
                            className="p-1.5 text-slate-400 hover:text-[#BE123C] hover:bg-rose-50 rounded transition-colors disabled:opacity-50"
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

      {/* Create / Edit Modal */}
      <Modal
        open={isDialogOpen}
        onClose={closeDialog}
        title={editing ? 'Perbarui Catatan Setoran' : 'Catat Setoran Hafalan'}
        description="Pilih jenis setoran, surah, ayat, volume juz/halaman, serta kategori penilaian."
        maxWidth="max-w-2xl"
      >
        {error && (
          <div className="mb-4 px-4 py-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-[#BE123C]">
            {error}
          </div>
        )}

        {santriList.length === 0 ? (
          <div className="py-6 text-center">
            <p className="text-sm text-slate-700">
              Tambahkan data santri terlebih dahulu di menu Data Master sebelum mencatat setoran.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Jenis Setoran Segmented */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Jenis Setoran</label>
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg">
                {[
                  { id: 'hafalan_baru', label: 'Hafalan Baru' },
                  { id: 'murojaah', label: 'Murojaah' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, jenisSetoran: opt.id as JenisSetoran }))}
                    className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                      form.jenisSetoran === opt.id
                        ? 'bg-white text-[#0F6B4B] shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="st-tanggal" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Tanggal
                </label>
                <input
                  id="st-tanggal"
                  type="date"
                  required
                  value={form.tanggal}
                  onChange={(e) => setForm((f) => ({ ...f, tanggal: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0F6B4B]/20 focus:border-[#0F6B4B]"
                />
              </div>

              <div>
                <label htmlFor="st-santri" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nama Santri
                </label>
                <select
                  id="st-santri"
                  required
                  value={form.santriId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    const chosen = santriList.find((s) => String(s.id) === nextId);
                    setForm((f) => ({
                      ...f,
                      santriId: nextId,
                      pengajarId: chosen?.pengajarId ? String(chosen.pengajarId) : f.pengajarId,
                    }));
                  }}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#0F6B4B]/20 focus:border-[#0F6B4B]"
                >
                  <option value="">Pilih santri...</option>
                  {santriList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.namaLengkap} ({s.kelas})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-1">
                <label htmlFor="st-surah" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nama Surah
                </label>
                <select
                  id="st-surah"
                  required
                  value={form.namaSurah}
                  onChange={(e) => {
                    const s = DAFTAR_SURAH.find((item) => item.nama === e.target.value);
                    setForm((f) => ({
                      ...f,
                      namaSurah: e.target.value,
                      juz: s ? String(s.juz) : f.juz,
                      ayatAwal: '1',
                      ayatAkhir: s ? String(Math.min(10, s.ayat)) : f.ayatAkhir,
                    }));
                  }}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#0F6B4B]/20 focus:border-[#0F6B4B]"
                >
                  {DAFTAR_SURAH.map((s) => (
                    <option key={s.nomor} value={s.nama}>
                      {s.nomor}. {s.nama} ({s.ayat} ayat)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="st-ayat-awal" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Ayat Awal
                </label>
                <input
                  id="st-ayat-awal"
                  type="number"
                  min={1}
                  max={selectedSurah?.ayat ?? 286}
                  required
                  value={form.ayatAwal}
                  onChange={(e) => setForm((f) => ({ ...f, ayatAwal: e.target.value }))}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0F6B4B]/20 focus:border-[#0F6B4B]"
                />
              </div>

              <div>
                <label htmlFor="st-ayat-akhir" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Ayat Akhir
                </label>
                <input
                  id="st-ayat-akhir"
                  type="number"
                  min={1}
                  max={selectedSurah?.ayat ?? 286}
                  required
                  value={form.ayatAkhir}
                  onChange={(e) => setForm((f) => ({ ...f, ayatAkhir: e.target.value }))}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0F6B4B]/20 focus:border-[#0F6B4B]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="st-juz" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Juz (1–30)
                </label>
                <input
                  id="st-juz"
                  type="number"
                  min={1}
                  max={30}
                  required
                  value={form.juz}
                  onChange={(e) => setForm((f) => ({ ...f, juz: e.target.value }))}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0F6B4B]/20 focus:border-[#0F6B4B]"
                />
              </div>

              <div>
                <label htmlFor="st-halaman" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Jumlah Halaman
                </label>
                <input
                  id="st-halaman"
                  type="number"
                  min={0.25}
                  max={100}
                  step="0.25"
                  required
                  value={form.halaman}
                  onChange={(e) => setForm((f) => ({ ...f, halaman: e.target.value }))}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0F6B4B]/20 focus:border-[#0F6B4B]"
                />
              </div>

              <div>
                <label htmlFor="st-pengajar" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Pengajar Penyimak
                </label>
                <select
                  id="st-pengajar"
                  value={form.pengajarId}
                  onChange={(e) => setForm((f) => ({ ...f, pengajarId: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#0F6B4B]/20 focus:border-[#0F6B4B]"
                >
                  <option value="">Otomatis (dari halaqah)</option>
                  {pengajarList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.namaLengkap}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Penilaian Hafalan
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {NILAI_OPTIONS.map((nilai) => (
                  <button
                    key={nilai}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, nilai }))}
                    className={`py-2 px-2 text-xs font-semibold rounded-lg border transition-colors ${
                      form.nilai === nilai
                        ? 'border-[#0F6B4B] bg-emerald-50 text-[#0F6B4B]'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    {nilai}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="st-catatan" className="block text-xs font-medium text-slate-700 mb-1.5">
                Catatan Pengajar
              </label>
              <textarea
                id="st-catatan"
                rows={3}
                value={form.catatan}
                onChange={(e) => setForm((f) => ({ ...f, catatan: e.target.value }))}
                placeholder="Catatan tajwid, kelancaran, makhraj, atau arahan murojaah..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0F6B4B]/20 focus:border-[#0F6B4B]"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={closeDialog}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 text-xs font-semibold rounded-lg bg-[#0F6B4B] hover:bg-[#0B533A] text-white disabled:opacity-60"
              >
                {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Setoran'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
