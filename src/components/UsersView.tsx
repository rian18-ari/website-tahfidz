import { useEffect, useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Modal } from './Modal.tsx';
import { apiRequest } from '../lib/api.ts';
import { labelRole } from '../lib/quranData.ts';
import type { AuthUser, Pengajar, UserRole } from '../types.ts';

interface UsersViewProps {
  currentUser: AuthUser;
  pengajarList: Pengajar[];
}

export function UsersView({ currentUser, pengajarList }: UsersViewProps) {
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AuthUser | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    nama: '',
    email: '',
    password: '',
    role: 'pengajar' as UserRole,
    pengajarId: '',
    isActive: true,
  });

  async function loadUsers() {
    setLoading(true);
    try {
      const res = await apiRequest<{ items: AuthUser[] }>('/api/users');
      setUsers(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat pengguna.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, []);

  function openCreate() {
    setEditing(null);
    setForm({
      nama: '',
      email: '',
      password: '',
      role: 'pengajar',
      pengajarId: pengajarList[0] ? String(pengajarList[0].id) : '',
      isActive: true,
    });
    setError(null);
    setModalOpen(true);
  }

  function openEdit(u: AuthUser) {
    setEditing(u);
    setForm({
      nama: u.nama,
      email: u.email,
      password: '',
      role: u.role,
      pengajarId: u.pengajarId ? String(u.pengajarId) : '',
      isActive: u.isActive,
    });
    setError(null);
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        const payload: Record<string, unknown> = {
          nama: form.nama.trim(),
          email: form.email.trim(),
          role: form.role,
          pengajarId: form.role === 'pengajar' && form.pengajarId ? Number(form.pengajarId) : null,
          isActive: form.isActive,
        };
        if (form.password.trim()) payload.password = form.password;
        await apiRequest(`/api/users/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/api/users', {
          method: 'POST',
          body: JSON.stringify({
            nama: form.nama.trim(),
            email: form.email.trim(),
            password: form.password,
            role: form.role,
            pengajarId: form.role === 'pengajar' && form.pengajarId ? Number(form.pengajarId) : null,
            isActive: form.isActive,
          }),
        });
      }
      await loadUsers();
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengguna.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    setError(null);
    try {
      await apiRequest(`/api/users/${id}`, { method: 'DELETE' });
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus pengguna.');
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-slate-500">
          Kelola akun dan pembatasan hak akses untuk Admin, Pengajar, dan Musyrif.
        </p>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F6B4B] hover:bg-[#0B533A] text-white whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Tambah Pengguna
        </button>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-[#BE123C]">
          {error}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-10 rounded bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70">
                  <th className="py-3 px-5 text-xs font-medium text-slate-500">Nama</th>
                  <th className="py-3 px-4 text-xs font-medium text-slate-500">Email</th>
                  <th className="py-3 px-4 text-xs font-medium text-slate-500">Peran</th>
                  <th className="py-3 px-4 text-xs font-medium text-slate-500">Tautan Pengajar</th>
                  <th className="py-3 px-4 text-xs font-medium text-slate-500">Status</th>
                  <th className="py-3 px-5 text-xs font-medium text-slate-500 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-5 text-sm font-medium text-slate-900">
                      {u.nama}
                      {u.id === currentUser.id && (
                        <span className="ml-2 text-[11px] font-normal text-[#0F6B4B]">(Anda)</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs font-mono text-slate-600">{u.email}</td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-700">{labelRole(u.role)}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">{u.pengajarNama ?? '-'}</td>
                    <td
                      className={`py-3 px-4 text-xs font-medium ${
                        u.isActive ? 'text-[#0F6B4B]' : 'text-slate-400'
                      }`}
                    >
                      {u.isActive ? 'Aktif' : 'Nonaktif'}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          aria-label={`Edit pengguna ${u.nama}`}
                          className="p-1.5 text-slate-400 hover:text-[#0F6B4B] hover:bg-emerald-50 rounded"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {u.id !== currentUser.id && (
                          <button
                            type="button"
                            onClick={() => handleDelete(u.id)}
                            aria-label={`Hapus pengguna ${u.nama}`}
                            className="p-1.5 text-slate-400 hover:text-[#BE123C] hover:bg-rose-50 rounded"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Perbarui Akun Pengguna' : 'Tambah Akun Pengguna'}
      >
        {error && <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-[#BE123C]">{error}</div>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Nama Lengkap</label>
            <input
              type="text"
              required
              value={form.nama}
              onChange={(e) => setForm((f) => ({ ...f, nama: e.target.value }))}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Email</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Kata Sandi {editing ? '(kosongkan jika tidak diubah)' : '(minimal 8 karakter)'}
            </label>
            <input
              type="password"
              required={!editing}
              minLength={editing ? 0 : 8}
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Peran</label>
              <select
                value={form.role}
                onChange={(e) => setForm((f) => ({ ...f, role: e.target.value as UserRole }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
              >
                <option value="admin">Admin</option>
                <option value="pengajar">Pengajar</option>
                <option value="musyrif">Musyrif</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Status Akun</label>
              <select
                value={form.isActive ? 'aktif' : 'nonaktif'}
                onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.value === 'aktif' }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
              >
                <option value="aktif">Aktif</option>
                <option value="nonaktif">Nonaktif</option>
              </select>
            </div>
          </div>
          {form.role === 'pengajar' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Tautkan ke Data Pengajar
              </label>
              <select
                value={form.pengajarId}
                onChange={(e) => setForm((f) => ({ ...f, pengajarId: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
              >
                <option value="">Tidak ditautkan</option>
                {pengajarList.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.namaLengkap}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 text-slate-700">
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
