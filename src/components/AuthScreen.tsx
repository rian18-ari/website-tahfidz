import { useState, type FormEvent } from 'react';
import { BookOpen, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { apiRequest, setAuthToken } from '../lib/api.ts';
import type { AuthUser } from '../types.ts';

interface AuthScreenProps {
  needsSetup: boolean;
  startupError?: string | null;
  onAuthenticated: (user: AuthUser) => void;
}

const LOGIN_IMAGE_URL = '/src/assets/images/tahfidz_login_courtyard_1797920452024.jpg';

export function AuthScreen({ needsSetup, startupError, onAuthenticated }: AuthScreenProps) {
  const [nama, setNama] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loadSampleData, setLoadSampleData] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (needsSetup && password !== confirmPassword) {
      setError('Konfirmasi kata sandi tidak sama.');
      return;
    }

    setSubmitting(true);
    try {
      if (needsSetup) {
        const res = await apiRequest<{ user: AuthUser; token: string }>('/api/auth/setup-admin', {
          method: 'POST',
          body: JSON.stringify({
            nama: nama.trim(),
            email: email.trim(),
            password,
            loadSampleData,
          }),
        });
        setAuthToken(res.token);
        onAuthenticated(res.user);
      } else {
        const res = await apiRequest<{ user: AuthUser; token: string }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({
            email: email.trim(),
            password,
          }),
        });
        setAuthToken(res.token);
        onAuthenticated(res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk ke sistem.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#F8FAFC]">
      {/* Editorial Photo Panel */}
      <div className="hidden lg:block lg:col-span-6 xl:col-span-5 relative overflow-hidden bg-[#0F3D2E]">
        {!imgFailed ? (
          <img
            src={LOGIN_IMAGE_URL}
            alt="Ruang belajar dan mushaf Al-Qur'an di lingkungan pesantren"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#0F6B4B] to-[#082E21]">
            <BookOpen className="w-24 h-24 text-white/25" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-slate-950/15" />
        <div className="absolute inset-x-0 bottom-0 p-10 text-white">
          <p className="text-xs font-medium tracking-wide text-emerald-200">
            Sistem Informasi Tahfidz Pesantren
          </p>
          <h2 className="mt-2 text-2xl font-semibold leading-snug text-balance max-w-md">
            Kelola setoran hafalan, murojaah, dan target santri secara tertib dan terukur.
          </h2>
          <p className="mt-3 text-sm text-slate-200/90 max-w-md leading-relaxed">
            Satu ruang kerja terpadu untuk Admin, Pengajar, dan Musyrif dalam memantau perkembangan hafalan Al-Qur’an setiap halaqah.
          </p>
        </div>
      </div>

      {/* Form Panel */}
      <div className="lg:col-span-6 xl:col-span-7 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-10 h-10 rounded-lg bg-[#0F6B4B] flex items-center justify-center text-white shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-slate-900">
                Tahfidz Pesantren
              </h1>
              <p className="text-xs text-slate-500">Portal Manajemen Hafalan Al-Qur’an</p>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-7 sm:p-8">
            <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
              {needsSetup ? 'Pengaturan Awal Akun Admin' : 'Masuk ke Akun'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-500 leading-relaxed">
              {needsSetup
                ? 'Buat akun Admin utama untuk mulai mengelola data santri, pengajar, halaqah, dan pencatatan setoran.'
                : 'Masukkan email dan kata sandi akun Admin, Pengajar, atau Musyrif Anda.'}
            </p>

            {(error || startupError) && (
              <div
                role="alert"
                className="mt-5 px-4 py-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-[#BE123C]"
              >
                {error || startupError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {needsSetup && (
                <div>
                  <label htmlFor="setup-nama" className="block text-sm font-medium text-slate-700 mb-1.5">
                    Nama Lengkap Admin
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="setup-nama"
                      type="text"
                      required
                      value={nama}
                      onChange={(e) => setNama(e.target.value)}
                      placeholder="Contoh: Ustadz H. Abdul Rahman"
                      className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F6B4B]/25 focus:border-[#0F6B4B]"
                    />
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@pesantren.id"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F6B4B]/25 focus:border-[#0F6B4B]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Kata Sandi
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={needsSetup ? 8 : 1}
                    autoComplete={needsSetup ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={needsSetup ? 'Minimal 8 karakter' : 'Masukkan kata sandi'}
                    className="w-full pl-10 pr-10 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F6B4B]/25 focus:border-[#0F6B4B]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className="p-1.5 text-slate-400 hover:text-slate-600 absolute right-2 top-1/2 -translate-y-1/2 rounded"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {needsSetup && (
                <>
                  <div>
                    <label htmlFor="auth-confirm" className="block text-sm font-medium text-slate-700 mb-1.5">
                      Konfirmasi Kata Sandi
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="auth-confirm"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Ulangi kata sandi"
                        className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F6B4B]/25 focus:border-[#0F6B4B]"
                      />
                    </div>
                  </div>

                  <label className="flex items-start gap-2.5 pt-1 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={loadSampleData}
                      onChange={(e) => setLoadSampleData(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#0F6B4B] focus:ring-[#0F6B4B]"
                    />
                    <span className="text-xs text-slate-600 leading-relaxed">
                      Isi data awal pesantren (contoh santri, pengajar, halaqah, setoran, dan target bulanan) agar dashboard langsung siap ditinjau. Anda dapat mengedit atau menghapusnya kapan saja.
                    </span>
                  </label>
                </>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full mt-2 py-2.5 px-4 rounded-lg bg-[#0F6B4B] hover:bg-[#0B533A] disabled:opacity-60 text-white text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6B4B] focus-visible:ring-offset-2"
              >
                {submitting
                  ? 'Memproses...'
                  : needsSetup
                  ? 'Buat Akun Admin & Mulai'
                  : 'Masuk'}
              </button>
            </form>
          </div>

          <p className="mt-6 text-center text-xs text-slate-500">
            Hak akses: Admin · Pengajar · Musyrif
          </p>
        </div>
      </div>
    </div>
  );
}
