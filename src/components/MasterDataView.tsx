import { useMemo, useState, type FormEvent } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Modal } from './Modal.tsx';
import { apiRequest } from '../lib/api.ts';
import { JENJANG_OPTIONS } from '../lib/quranData.ts';
import type { AuthUser, Halaqah, Pengajar, Santri } from '../types.ts';

interface MasterDataViewProps {
  user: AuthUser;
  santriList: Santri[];
  pengajarList: Pengajar[];
  halaqahList: Halaqah[];
  onRefresh: () => Promise<void>;
}

type MasterTab = 'santri' | 'pengajar' | 'halaqah';

export function MasterDataView({
  user,
  santriList,
  pengajarList,
  halaqahList,
  onRefresh,
}: MasterDataViewProps) {
  const isAdmin = user.role === 'admin';
  const canEditHalaqah = isAdmin || user.role === 'pengajar';

  const [tab, setTab] = useState<MasterTab>('santri');
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Santri dialog
  const [santriModal, setSantriModal] = useState(false);
  const [editSantri, setEditSantri] = useState<Santri | null>(null);
  const [santriForm, setSantriForm] = useState({
    nis: '',
    namaLengkap: '',
    kelas: '',
    jenjang: 'MTs',
    jenisKelamin: 'Laki-laki' as 'Laki-laki' | 'Perempuan',
    waliNama: '',
    status: 'aktif' as 'aktif' | 'nonaktif',
    halaqahId: '',
  });

  // Pengajar dialog
  const [pengajarModal, setPengajarModal] = useState(false);
  const [editPengajar, setEditPengajar] = useState<Pengajar | null>(null);
  const [pengajarForm, setPengajarForm] = useState({
    nip: '',
    namaLengkap: '',
    telepon: '',
    spesialisasi: 'Tahfidz & Tajwid',
    status: 'aktif' as 'aktif' | 'nonaktif',
  });

  // Halaqah dialog
  const [halaqahModal, setHalaqahModal] = useState(false);
  const [editHalaqah, setEditHalaqah] = useState<Halaqah | null>(null);
  const [halaqahForm, setHalaqahForm] = useState({
    nama: '',
    jenjang: 'MTs',
    ruang: '',
    jadwal: '',
    pengajarId: '',
  });

  const q = search.trim().toLowerCase();

  const filteredSantri = useMemo(
    () =>
      santriList.filter(
        (s) =>
          !q ||
          s.namaLengkap.toLowerCase().includes(q) ||
          s.nis.toLowerCase().includes(q) ||
          s.kelas.toLowerCase().includes(q) ||
          (s.halaqahNama ?? '').toLowerCase().includes(q)
      ),
    [santriList, q]
  );

  const filteredPengajar = useMemo(
    () =>
      pengajarList.filter(
        (p) =>
          !q ||
          p.namaLengkap.toLowerCase().includes(q) ||
          p.nip.toLowerCase().includes(q) ||
          p.spesialisasi.toLowerCase().includes(q)
      ),
    [pengajarList, q]
  );

  const filteredHalaqah = useMemo(
    () =>
      halaqahList.filter(
        (h) =>
          !q ||
          h.nama.toLowerCase().includes(q) ||
          h.jenjang.toLowerCase().includes(q) ||
          (h.pengajarNama ?? '').toLowerCase().includes(q)
      ),
    [halaqahList, q]
  );

  // --- Santri handlers ---
  function openAddSantri() {
    setEditSantri(null);
    setSantriForm({
      nis: '',
      namaLengkap: '',
      kelas: '',
      jenjang: 'MTs',
      jenisKelamin: 'Laki-laki',
      waliNama: '',
      status: 'aktif',
      halaqahId: halaqahList[0] ? String(halaqahList[0].id) : '',
    });
    setError(null);
    setSantriModal(true);
  }
  function openEditSantri(s: Santri) {
    setEditSantri(s);
    setSantriForm({
      nis: s.nis,
      namaLengkap: s.namaLengkap,
      kelas: s.kelas,
      jenjang: s.jenjang,
      jenisKelamin: s.jenisKelamin,
      waliNama: s.waliNama,
      status: s.status,
      halaqahId: s.halaqahId ? String(s.halaqahId) : '',
    });
    setError(null);
    setSantriModal(true);
  }
  async function saveSantri(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        ...santriForm,
        halaqahId: santriForm.halaqahId ? Number(santriForm.halaqahId) : null,
      };
      if (editSantri) {
        await apiRequest(`/api/santri/${editSantri.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/api/santri', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      await onRefresh();
      setSantriModal(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan santri.');
    } finally {
      setSaving(false);
    }
  }
  async function removeSantri(id: number) {
    setError(null);
    try {
      await apiRequest(`/api/santri/${id}`, { method: 'DELETE' });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus santri.');
    }
  }

  // --- Pengajar handlers ---
  function openAddPengajar() {
    setEditPengajar(null);
    setPengajarForm({
      nip: '',
      namaLengkap: '',
      telepon: '',
      spesialisasi: 'Tahfidz & Tajwid',
      status: 'aktif',
    });
    setError(null);
    setPengajarModal(true);
  }
  function openEditPengajar(p: Pengajar) {
    setEditPengajar(p);
    setPengajarForm({
      nip: p.nip,
      namaLengkap: p.namaLengkap,
      telepon: p.telepon,
      spesialisasi: p.spesialisasi,
      status: p.status,
    });
    setError(null);
    setPengajarModal(true);
  }
  async function savePengajar(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (editPengajar) {
        await apiRequest(`/api/pengajar/${editPengajar.id}`, {
          method: 'PUT',
          body: JSON.stringify(pengajarForm),
        });
      } else {
        await apiRequest('/api/pengajar', {
          method: 'POST',
          body: JSON.stringify(pengajarForm),
        });
      }
      await onRefresh();
      setPengajarModal(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengajar.');
    } finally {
      setSaving(false);
    }
  }
  async function removePengajar(id: number) {
    setError(null);
    try {
      await apiRequest(`/api/pengajar/${id}`, { method: 'DELETE' });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus pengajar.');
    }
  }

  // --- Halaqah handlers ---
  function openAddHalaqah() {
    setEditHalaqah(null);
    setHalaqahForm({
      nama: '',
      jenjang: 'MTs',
      ruang: '',
      jadwal: '',
      pengajarId:
        user.role === 'pengajar' && user.pengajarId
          ? String(user.pengajarId)
          : pengajarList[0]
          ? String(pengajarList[0].id)
          : '',
    });
    setError(null);
    setHalaqahModal(true);
  }
  function openEditHalaqah(h: Halaqah) {
    setEditHalaqah(h);
    setHalaqahForm({
      nama: h.nama,
      jenjang: h.jenjang,
      ruang: h.ruang,
      jadwal: h.jadwal,
      pengajarId: h.pengajarId ? String(h.pengajarId) : '',
    });
    setError(null);
    setHalaqahModal(true);
  }
  async function saveHalaqah(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        ...halaqahForm,
        pengajarId: halaqahForm.pengajarId ? Number(halaqahForm.pengajarId) : null,
      };
      if (editHalaqah) {
        await apiRequest(`/api/halaqah/${editHalaqah.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/api/halaqah', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      await onRefresh();
      setHalaqahModal(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan kelompok halaqah.');
    } finally {
      setSaving(false);
    }
  }
  async function removeHalaqah(id: number) {
    setError(null);
    try {
      await apiRequest(`/api/halaqah/${id}`, { method: 'DELETE' });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus halaqah.');
    }
  }

  return (
    <div className="space-y-5">
      {/* Tabs & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {[
              { id: 'santri', label: `Santri (${santriList.length})` },
              { id: 'pengajar', label: `Pengajar (${pengajarList.length})` },
              { id: 'halaqah', label: `Halaqah (${halaqahList.length})` },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id as MasterTab);
                  setSearch('');
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  tab === item.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Cari ${tab}...`}
              className="pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 bg-white w-52 focus:outline-none focus:ring-2 focus:ring-[#0F6B4B]/20 focus:border-[#0F6B4B]"
            />
          </div>
        </div>

        {tab === 'santri' && isAdmin && (
          <button
            type="button"
            onClick={openAddSantri}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F6B4B] hover:bg-[#0B533A] text-white whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Tambah Santri
          </button>
        )}
        {tab === 'pengajar' && isAdmin && (
          <button
            type="button"
            onClick={openAddPengajar}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F6B4B] hover:bg-[#0B533A] text-white whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Tambah Pengajar
          </button>
        )}
        {tab === 'halaqah' && canEditHalaqah && (
          <button
            type="button"
            onClick={openAddHalaqah}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F6B4B] hover:bg-[#0B533A] text-white whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Tambah Halaqah
          </button>
        )}
      </div>

      {/* Inline error banner */}
      {error && !santriModal && !pengajarModal && !halaqahModal && (
        <div role="alert" className="px-4 py-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-[#BE123C]">
          {error}
        </div>
      )}

      {/* Table Area */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {tab === 'santri' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70">
                  <th className="py-3 px-5 text-xs font-medium text-slate-500">NIS</th>
                  <th className="py-3 px-4 text-xs font-medium text-slate-500">Nama Lengkap</th>
                  <th className="py-3 px-4 text-xs font-medium text-slate-500">Kelas / Jenjang</th>
                  <th className="py-3 px-4 text-xs font-medium text-slate-500">Kelompok Halaqah</th>
                  <th className="py-3 px-4 text-xs font-medium text-slate-500">Wali</th>
                  <th className="py-3 px-4 text-xs font-medium text-slate-500">Status</th>
                  {(isAdmin || user.role === 'pengajar') && (
                    <th className="py-3 px-5 text-xs font-medium text-slate-500 text-right">Aksi</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSantri.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-sm text-slate-500">
                      Belum ada data santri.
                    </td>
                  </tr>
                ) : (
                  filteredSantri.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-5 text-xs font-mono tabular-nums text-slate-600">{s.nis}</td>
                      <td className="py-3 px-4">
                        <p className="text-sm font-medium text-slate-900">{s.namaLengkap}</p>
                        <p className="text-xs text-slate-400">{s.jenisKelamin}</p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {s.kelas} · {s.jenjang}
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-xs font-medium text-slate-800">{s.halaqahNama ?? '-'}</p>
                        {s.pengajarNama && (
                          <p className="text-[11px] text-slate-400">{s.pengajarNama}</p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">{s.waliNama || '-'}</td>
                      <td
                        className={`py-3 px-4 text-xs font-medium ${
                          s.status === 'aktif' ? 'text-[#0F6B4B]' : 'text-slate-400'
                        }`}
                      >
                        {s.status === 'aktif' ? 'Aktif' : 'Nonaktif'}
                      </td>
                      {(isAdmin || user.role === 'pengajar') && (
                        <td className="py-3 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditSantri(s)}
                              aria-label={`Edit santri ${s.namaLengkap}`}
                              className="p-1.5 text-slate-400 hover:text-[#0F6B4B] hover:bg-emerald-50 rounded"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => removeSantri(s.id)}
                                aria-label={`Hapus santri ${s.namaLengkap}`}
                                className="p-1.5 text-slate-400 hover:text-[#BE123C] hover:bg-rose-50 rounded"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'pengajar' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70">
                  <th className="py-3 px-5 text-xs font-medium text-slate-500">NIP</th>
                  <th className="py-3 px-4 text-xs font-medium text-slate-500">Nama Lengkap</th>
                  <th className="py-3 px-4 text-xs font-medium text-slate-500">Bidang / Spesialisasi</th>
                  <th className="py-3 px-4 text-xs font-medium text-slate-500">Telepon</th>
                  <th className="py-3 px-3 text-xs font-medium text-slate-500 text-right">Halaqah</th>
                  <th className="py-3 px-3 text-xs font-medium text-slate-500 text-right">Santri</th>
                  <th className="py-3 px-4 text-xs font-medium text-slate-500">Status</th>
                  {isAdmin && <th className="py-3 px-5 text-xs font-medium text-slate-500 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPengajar.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-sm text-slate-500">
                      Belum ada data pengajar.
                    </td>
                  </tr>
                ) : (
                  filteredPengajar.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-5 text-xs font-mono tabular-nums text-slate-600">{p.nip}</td>
                      <td className="py-3 px-4 text-sm font-medium text-slate-900">{p.namaLengkap}</td>
                      <td className="py-3 px-4 text-xs text-slate-600">{p.spesialisasi || '-'}</td>
                      <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-600">
                        {p.telepon || '-'}
                      </td>
                      <td className="py-3 px-3 text-xs font-mono tabular-nums text-slate-700 text-right">
                        {p.jumlahHalaqah ?? 0}
                      </td>
                      <td className="py-3 px-3 text-xs font-mono tabular-nums text-slate-700 text-right">
                        {p.jumlahSantri ?? 0}
                      </td>
                      <td
                        className={`py-3 px-4 text-xs font-medium ${
                          p.status === 'aktif' ? 'text-[#0F6B4B]' : 'text-slate-400'
                        }`}
                      >
                        {p.status === 'aktif' ? 'Aktif' : 'Nonaktif'}
                      </td>
                      {isAdmin && (
                        <td className="py-3 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditPengajar(p)}
                              aria-label={`Edit pengajar ${p.namaLengkap}`}
                              className="p-1.5 text-slate-400 hover:text-[#0F6B4B] hover:bg-emerald-50 rounded"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removePengajar(p.id)}
                              aria-label={`Hapus pengajar ${p.namaLengkap}`}
                              className="p-1.5 text-slate-400 hover:text-[#BE123C] hover:bg-rose-50 rounded"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'halaqah' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70">
                  <th className="py-3 px-5 text-xs font-medium text-slate-500">Nama Kelompok Halaqah</th>
                  <th className="py-3 px-4 text-xs font-medium text-slate-500">Jenjang</th>
                  <th className="py-3 px-4 text-xs font-medium text-slate-500">Penanggung Jawab Pengajar</th>
                  <th className="py-3 px-4 text-xs font-medium text-slate-500">Ruang / Jadwal</th>
                  <th className="py-3 px-3 text-xs font-medium text-slate-500 text-right">Jml Santri</th>
                  {canEditHalaqah && <th className="py-3 px-5 text-xs font-medium text-slate-500 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredHalaqah.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                      Belum ada kelompok halaqah.
                    </td>
                  </tr>
                ) : (
                  filteredHalaqah.map((h) => (
                    <tr key={h.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-5 text-sm font-medium text-slate-900">{h.nama}</td>
                      <td className="py-3 px-4 text-xs text-slate-700">{h.jenjang}</td>
                      <td className="py-3 px-4 text-xs text-slate-700">{h.pengajarNama ?? 'Belum ditentukan'}</td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {h.ruang || '-'}
                        {h.jadwal && <span className="block text-[11px] text-slate-400">{h.jadwal}</span>}
                      </td>
                      <td className="py-3 px-3 text-xs font-mono tabular-nums text-slate-800 font-medium text-right">
                        {h.jumlahSantri ?? 0}
                      </td>
                      {canEditHalaqah && (
                        <td className="py-3 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditHalaqah(h)}
                              aria-label={`Edit halaqah ${h.nama}`}
                              className="p-1.5 text-slate-400 hover:text-[#0F6B4B] hover:bg-emerald-50 rounded"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => removeHalaqah(h.id)}
                                aria-label={`Hapus halaqah ${h.nama}`}
                                className="p-1.5 text-slate-400 hover:text-[#BE123C] hover:bg-rose-50 rounded"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Santri */}
      <Modal
        open={santriModal}
        onClose={() => setSantriModal(false)}
        title={editSantri ? 'Edit Data Santri' : 'Tambah Data Santri'}
      >
        {error && <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-[#BE123C]">{error}</div>}
        <form onSubmit={saveSantri} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">NIS</label>
              <input
                type="text"
                required
                value={santriForm.nis}
                onChange={(e) => setSantriForm((f) => ({ ...f, nis: e.target.value }))}
                placeholder="2026011"
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Jenis Kelamin</label>
              <select
                value={santriForm.jenisKelamin}
                onChange={(e) =>
                  setSantriForm((f) => ({ ...f, jenisKelamin: e.target.value as 'Laki-laki' | 'Perempuan' }))
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
              >
                <option value="Laki-laki">Laki-laki</option>
                <option value="Perempuan">Perempuan</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Nama Lengkap</label>
            <input
              type="text"
              required
              value={santriForm.namaLengkap}
              onChange={(e) => setSantriForm((f) => ({ ...f, namaLengkap: e.target.value }))}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Kelas</label>
              <input
                type="text"
                required
                value={santriForm.kelas}
                onChange={(e) => setSantriForm((f) => ({ ...f, kelas: e.target.value }))}
                placeholder="VII-A / X-B"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Jenjang</label>
              <select
                value={santriForm.jenjang}
                onChange={(e) => setSantriForm((f) => ({ ...f, jenjang: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
              >
                {JENJANG_OPTIONS.map((j) => (
                  <option key={j} value={j}>
                    {j}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Kelompok Halaqah</label>
              <select
                value={santriForm.halaqahId}
                onChange={(e) => setSantriForm((f) => ({ ...f, halaqahId: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
              >
                <option value="">Belum ditempatkan</option>
                {halaqahList.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.nama}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Status</label>
              <select
                value={santriForm.status}
                onChange={(e) =>
                  setSantriForm((f) => ({ ...f, status: e.target.value as 'aktif' | 'nonaktif' }))
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
              >
                <option value="aktif">Aktif</option>
                <option value="nonaktif">Nonaktif</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Nama Wali Santri</label>
            <input
              type="text"
              value={santriForm.waliNama}
              onChange={(e) => setSantriForm((f) => ({ ...f, waliNama: e.target.value }))}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setSantriModal(false)} className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 text-slate-700">
              Batal
            </button>
            <button type="submit" disabled={saving} className="px-5 py-2 text-xs font-semibold rounded-lg bg-[#0F6B4B] hover:bg-[#0B533A] text-white disabled:opacity-60">
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Pengajar */}
      <Modal
        open={pengajarModal}
        onClose={() => setPengajarModal(false)}
        title={editPengajar ? 'Edit Data Pengajar' : 'Tambah Data Pengajar'}
      >
        {error && <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-[#BE123C]">{error}</div>}
        <form onSubmit={savePengajar} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">NIP / Kode</label>
              <input
                type="text"
                required
                value={pengajarForm.nip}
                onChange={(e) => setPengajarForm((f) => ({ ...f, nip: e.target.value }))}
                placeholder="PGJ-004"
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">No. Telepon</label>
              <input
                type="text"
                value={pengajarForm.telepon}
                onChange={(e) => setPengajarForm((f) => ({ ...f, telepon: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Nama Lengkap</label>
            <input
              type="text"
              required
              value={pengajarForm.namaLengkap}
              onChange={(e) => setPengajarForm((f) => ({ ...f, namaLengkap: e.target.value }))}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Spesialisasi</label>
              <input
                type="text"
                value={pengajarForm.spesialisasi}
                onChange={(e) => setPengajarForm((f) => ({ ...f, spesialisasi: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Status</label>
              <select
                value={pengajarForm.status}
                onChange={(e) =>
                  setPengajarForm((f) => ({ ...f, status: e.target.value as 'aktif' | 'nonaktif' }))
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
              >
                <option value="aktif">Aktif</option>
                <option value="nonaktif">Nonaktif</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setPengajarModal(false)} className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 text-slate-700">
              Batal
            </button>
            <button type="submit" disabled={saving} className="px-5 py-2 text-xs font-semibold rounded-lg bg-[#0F6B4B] hover:bg-[#0B533A] text-white disabled:opacity-60">
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Halaqah */}
      <Modal
        open={halaqahModal}
        onClose={() => setHalaqahModal(false)}
        title={editHalaqah ? 'Edit Kelompok Halaqah' : 'Tambah Kelompok Halaqah'}
      >
        {error && <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-[#BE123C]">{error}</div>}
        <form onSubmit={saveHalaqah} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Nama Kelompok Halaqah</label>
            <input
              type="text"
              required
              value={halaqahForm.nama}
              onChange={(e) => setHalaqahForm((f) => ({ ...f, nama: e.target.value }))}
              placeholder="Contoh: Halaqah Ali bin Abi Thalib"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Jenjang</label>
              <select
                value={halaqahForm.jenjang}
                onChange={(e) => setHalaqahForm((f) => ({ ...f, jenjang: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
              >
                {JENJANG_OPTIONS.map((j) => (
                  <option key={j} value={j}>
                    {j}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Penanggung Jawab</label>
              <select
                value={halaqahForm.pengajarId}
                onChange={(e) => setHalaqahForm((f) => ({ ...f, pengajarId: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
              >
                <option value="">Belum ditentukan</option>
                {pengajarList.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.namaLengkap}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Ruang / Lokasi</label>
              <input
                type="text"
                value={halaqahForm.ruang}
                onChange={(e) => setHalaqahForm((f) => ({ ...f, ruang: e.target.value }))}
                placeholder="Serambi Masjid"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Jadwal</label>
              <input
                type="text"
                value={halaqahForm.jadwal}
                onChange={(e) => setHalaqahForm((f) => ({ ...f, jadwal: e.target.value }))}
                placeholder="Ba’da Subuh & Maghrib"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setHalaqahModal(false)} className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 text-slate-700">
              Batal
            </button>
            <button type="submit" disabled={saving} className="px-5 py-2 text-xs font-semibold rounded-lg bg-[#0F6B4B] hover:bg-[#0B533A] text-white disabled:opacity-60">
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
