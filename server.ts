import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import {
  extractBearerToken,
  hashPassword,
  requireRole,
  type AuthRequest,
} from './server/auth.ts';
import { store } from './server/store.ts';
import { generateExcelBuffer, generatePdfBuffer } from './server/exports.ts';
import type { JenisSetoran, NilaiHafalan, ReportType } from './src/types.ts';

const app = express();
const PORT = Number(process.env.PORT ?? 3000);

app.use(express.json({ limit: '1mb' }));

// Disable client caching on API responses
app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

// Helper to handle errors safely without exposing internals
function sendError(res: Response, err: unknown, fallbackMessage = 'Terjadi kesalahan pada server.'): void {
  console.error('API Error:', err);
  const status = (err as { statusCode?: number })?.statusCode ?? 500;
  const message =
    status >= 400 && status < 500 && err instanceof Error
      ? err.message
      : fallbackMessage;
  res.status(status).json({ error: message });
}

function parseId(param: string | string[] | undefined): number | null {
  const raw = Array.isArray(param) ? param[0] : param;
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) return null;
  return num;
}

// Auth middleware attached per protected route
async function requireAuth(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const rawToken = extractBearerToken(req);
    if (!rawToken) {
      res.status(401).json({ error: 'Sesi tidak ditemukan. Silakan masuk kembali.' });
      return;
    }
    const result = await store.getSessionUser(rawToken);
    if (!result) {
      res.status(401).json({ error: 'Sesi telah berakhir. Silakan masuk kembali.' });
      return;
    }
    req.authUser = result.user;
    req.sessionTokenHash = result.tokenHash;
    next();
  } catch (err) {
    sendError(res, err, 'Gagal memverifikasi sesi pengguna.');
  }
}

// --- Schemas ---
const setupAdminSchema = z.object({
  nama: z.string().trim().min(2, 'Nama minimal 2 karakter.').max(120),
  email: z.string().trim().email('Format email tidak valid.').max(160),
  password: z.string().min(8, 'Kata sandi minimal 8 karakter.').max(120),
  loadSampleData: z.boolean().optional().default(true),
});

const loginSchema = z.object({
  email: z.string().trim().email('Format email tidak valid.'),
  password: z.string().min(1, 'Kata sandi wajib diisi.'),
});

const userCreateSchema = z.object({
  nama: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  password: z.string().min(8).max(120),
  role: z.enum(['admin', 'pengajar', 'musyrif']),
  pengajarId: z.number().int().positive().nullable().optional().default(null),
  isActive: z.boolean().optional().default(true),
});

const userUpdateSchema = z.object({
  nama: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().max(160).optional(),
  password: z.string().min(8).max(120).optional(),
  role: z.enum(['admin', 'pengajar', 'musyrif']).optional(),
  pengajarId: z.number().int().positive().nullable().optional(),
  isActive: z.boolean().optional(),
});

const pengajarSchema = z.object({
  nip: z.string().trim().min(2).max(40),
  namaLengkap: z.string().trim().min(2).max(120),
  telepon: z.string().trim().max(30).optional().default(''),
  spesialisasi: z.string().trim().max(120).optional().default('Tahfidz & Tajwid'),
  status: z.enum(['aktif', 'nonaktif']).optional().default('aktif'),
});

const halaqahSchema = z.object({
  nama: z.string().trim().min(2).max(100),
  jenjang: z.string().trim().min(1).max(40),
  ruang: z.string().trim().max(80).optional().default(''),
  jadwal: z.string().trim().max(120).optional().default(''),
  pengajarId: z.number().int().positive().nullable().optional().default(null),
});

const santriSchema = z.object({
  nis: z.string().trim().min(2).max(40),
  namaLengkap: z.string().trim().min(2).max(120),
  kelas: z.string().trim().min(1).max(40),
  jenjang: z.string().trim().min(1).max(40),
  jenisKelamin: z.enum(['Laki-laki', 'Perempuan']).optional().default('Laki-laki'),
  waliNama: z.string().trim().max(120).optional().default(''),
  status: z.enum(['aktif', 'nonaktif']).optional().default('aktif'),
  halaqahId: z.number().int().positive().nullable().optional().default(null),
});

const setoranSchema = z
  .object({
    tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD.'),
    santriId: z.number().int().positive(),
    pengajarId: z.number().int().positive().nullable().optional().default(null),
    jenisSetoran: z.enum(['hafalan_baru', 'murojaah']),
    namaSurah: z.string().trim().min(1).max(80),
    ayatAwal: z.number().int().min(1).max(286),
    ayatAkhir: z.number().int().min(1).max(286),
    juz: z.number().int().min(1).max(30),
    halaman: z.number().positive().max(100),
    nilai: z.enum(['Mumtaz', 'Jayyid Jiddan', 'Jayyid', 'Perlu Perbaikan']),
    catatan: z.string().trim().max(500).optional().default(''),
  })
  .refine((d) => d.ayatAkhir >= d.ayatAwal, {
    message: 'Ayat akhir tidak boleh lebih kecil dari ayat awal.',
    path: ['ayatAkhir'],
  });

const targetSchema = z.object({
  bulan: z.number().int().min(1).max(12),
  tahun: z.number().int().min(2020).max(2100),
  scopeType: z.enum(['semua', 'jenjang', 'kelas', 'halaqah', 'santri']),
  scopeValue: z.string().trim().min(1).max(100),
  targetJuz: z.number().min(0).max(30),
  targetHalaman: z.number().min(0).max(604),
  keterangan: z.string().trim().max(300).optional().default(''),
});

// ========================
// AUTH ROUTES
// ========================

app.get('/api/auth/status', async (_req: Request, res: Response) => {
  try {
    const needsSetup = await store.needsSetup();
    res.json({ needsSetup });
  } catch (err) {
    sendError(res, err, 'Gagal memeriksa status sistem.');
  }
});

app.post('/api/auth/setup-admin', async (req: Request, res: Response) => {
  try {
    const parsed = setupAdminSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data tidak valid.' });
      return;
    }
    const result = await store.setupAdmin(parsed.data);
    res.status(201).json(result);
  } catch (err) {
    sendError(res, err, 'Gagal membuat akun Admin awal.');
  }
});

app.post('/api/auth/login', async (req: Request, res: Response) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data masuk tidak valid.' });
      return;
    }
    const result = await store.login(parsed.data.email, parsed.data.password);
    if (!result) {
      res.status(401).json({ error: 'Email atau kata sandi salah, atau akun tidak aktif.' });
      return;
    }
    res.json(result);
  } catch (err) {
    sendError(res, err, 'Gagal memproses permintaan masuk.');
  }
});

app.post('/api/auth/logout', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    if (req.sessionTokenHash) {
      await store.deleteSession(req.sessionTokenHash);
    }
    res.json({ ok: true });
  } catch (err) {
    sendError(res, err, 'Gagal keluar dari sistem.');
  }
});

app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res: Response) => {
  res.json({ user: req.authUser });
});

// ========================
// DASHBOARD & MONITORING
// ========================

app.get('/api/dashboard', requireAuth, async (req: Request, res: Response) => {
  try {
    const now = new Date();
    const bulan = Math.min(12, Math.max(1, Number(req.query.bulan) || now.getMonth() + 1));
    const tahun = Math.min(2100, Math.max(2020, Number(req.query.tahun) || now.getFullYear()));
    const data = await store.getDashboard(bulan, tahun);
    res.json(data);
  } catch (err) {
    sendError(res, err, 'Gagal memuat data dashboard.');
  }
});

app.get('/api/monitoring', requireAuth, async (req: Request, res: Response) => {
  try {
    const now = new Date();
    const bulan = Math.min(12, Math.max(1, Number(req.query.bulan) || now.getMonth() + 1));
    const tahun = Math.min(2100, Math.max(2020, Number(req.query.tahun) || now.getFullYear()));
    const pengajarId = req.query.pengajarId ? Number(req.query.pengajarId) : undefined;
    const rows = await store.getMonitoring(bulan, tahun, pengajarId || undefined);
    res.json({ bulan, tahun, items: rows });
  } catch (err) {
    sendError(res, err, 'Gagal memuat data monitoring hafalan.');
  }
});

app.get('/api/monitoring/:santriId', requireAuth, async (req: Request, res: Response) => {
  try {
    const santriId = parseId(req.params.santriId);
    if (!santriId) {
      res.status(400).json({ error: 'ID santri tidak valid.' });
      return;
    }
    const riwayat = await store.listSetoran({ santriId });
    res.json({ riwayat });
  } catch (err) {
    sendError(res, err, 'Gagal memuat riwayat setoran santri.');
  }
});

// ========================
// USERS (ADMIN ONLY)
// ========================

app.get('/api/users', requireAuth, requireRole('admin'), async (_req: Request, res: Response) => {
  try {
    const items = await store.listUsers();
    res.json({ items });
  } catch (err) {
    sendError(res, err, 'Gagal memuat data pengguna.');
  }
});

app.post('/api/users', requireAuth, requireRole('admin'), async (req: Request, res: Response) => {
  try {
    const parsed = userCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data pengguna tidak valid.' });
      return;
    }
    const item = await store.createUser({
      nama: parsed.data.nama,
      email: parsed.data.email,
      passwordHash: hashPassword(parsed.data.password),
      role: parsed.data.role,
      pengajarId: parsed.data.role === 'pengajar' ? parsed.data.pengajarId : null,
      isActive: parsed.data.isActive,
    });
    res.status(201).json({ item });
  } catch (err) {
    sendError(res, err, 'Gagal menambah pengguna.');
  }
});

app.put('/api/users/:id', requireAuth, requireRole('admin'), async (req: Request, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID pengguna tidak valid.' });
      return;
    }
    const parsed = userUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data pengguna tidak valid.' });
      return;
    }
    const patch: {
      nama?: string;
      email?: string;
      passwordHash?: string;
      role?: 'admin' | 'pengajar' | 'musyrif';
      pengajarId?: number | null;
      isActive?: boolean;
    } = {};
    if (parsed.data.nama !== undefined) patch.nama = parsed.data.nama;
    if (parsed.data.email !== undefined) patch.email = parsed.data.email;
    if (parsed.data.password !== undefined) patch.passwordHash = hashPassword(parsed.data.password);
    if (parsed.data.role !== undefined) patch.role = parsed.data.role;
    if (parsed.data.pengajarId !== undefined) patch.pengajarId = parsed.data.pengajarId;
    if (parsed.data.isActive !== undefined) patch.isActive = parsed.data.isActive;

    const item = await store.updateUser(id, patch);
    if (!item) {
      res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
      return;
    }
    res.json({ item });
  } catch (err) {
    sendError(res, err, 'Gagal memperbarui pengguna.');
  }
});

app.delete('/api/users/:id', requireAuth, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID pengguna tidak valid.' });
      return;
    }
    if (req.authUser?.id === id) {
      res.status(400).json({ error: 'Anda tidak dapat menghapus akun sendiri.' });
      return;
    }
    const ok = await store.deleteUser(id);
    if (!ok) {
      res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    sendError(res, err, 'Gagal menghapus pengguna.');
  }
});

// ========================
// PENGAJAR
// ========================

app.get('/api/pengajar', requireAuth, async (_req: Request, res: Response) => {
  try {
    const items = await store.listPengajar();
    res.json({ items });
  } catch (err) {
    sendError(res, err, 'Gagal memuat data pengajar.');
  }
});

app.post('/api/pengajar', requireAuth, requireRole('admin'), async (req: Request, res: Response) => {
  try {
    const parsed = pengajarSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data pengajar tidak valid.' });
      return;
    }
    const item = await store.createPengajar(parsed.data);
    res.status(201).json({ item });
  } catch (err) {
    sendError(res, err, 'Gagal menambah pengajar.');
  }
});

app.put('/api/pengajar/:id', requireAuth, requireRole('admin'), async (req: Request, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID pengajar tidak valid.' });
      return;
    }
    const parsed = pengajarSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data pengajar tidak valid.' });
      return;
    }
    const item = await store.updatePengajar(id, parsed.data);
    if (!item) {
      res.status(404).json({ error: 'Pengajar tidak ditemukan.' });
      return;
    }
    res.json({ item });
  } catch (err) {
    sendError(res, err, 'Gagal memperbarui pengajar.');
  }
});

app.delete('/api/pengajar/:id', requireAuth, requireRole('admin'), async (req: Request, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID pengajar tidak valid.' });
      return;
    }
    const ok = await store.deletePengajar(id);
    if (!ok) {
      res.status(404).json({ error: 'Pengajar tidak ditemukan.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    sendError(res, err, 'Gagal menghapus pengajar.');
  }
});

// ========================
// HALAQAH
// ========================

app.get('/api/halaqah', requireAuth, async (_req: Request, res: Response) => {
  try {
    const items = await store.listHalaqah();
    res.json({ items });
  } catch (err) {
    sendError(res, err, 'Gagal memuat data kelompok halaqah.');
  }
});

app.post('/api/halaqah', requireAuth, requireRole('admin', 'pengajar'), async (req: AuthRequest, res: Response) => {
  try {
    const parsed = halaqahSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data halaqah tidak valid.' });
      return;
    }
    const payload = { ...parsed.data };
    if (req.authUser?.role === 'pengajar' && req.authUser.pengajarId) {
      payload.pengajarId = req.authUser.pengajarId;
    }
    const item = await store.createHalaqah(payload);
    res.status(201).json({ item });
  } catch (err) {
    sendError(res, err, 'Gagal menambah kelompok halaqah.');
  }
});

app.put('/api/halaqah/:id', requireAuth, requireRole('admin', 'pengajar'), async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID halaqah tidak valid.' });
      return;
    }
    const parsed = halaqahSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data halaqah tidak valid.' });
      return;
    }
    if (req.authUser?.role === 'pengajar' && req.authUser.pengajarId) {
      const list = await store.listHalaqah();
      const target = list.find((h) => h.id === id);
      if (target && target.pengajarId !== req.authUser.pengajarId) {
        res.status(403).json({ error: 'Pengajar hanya dapat mengubah kelompok halaqah yang diampu.' });
        return;
      }
    }
    const item = await store.updateHalaqah(id, parsed.data);
    if (!item) {
      res.status(404).json({ error: 'Kelompok halaqah tidak ditemukan.' });
      return;
    }
    res.json({ item });
  } catch (err) {
    sendError(res, err, 'Gagal memperbarui kelompok halaqah.');
  }
});

app.delete('/api/halaqah/:id', requireAuth, requireRole('admin'), async (req: Request, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID halaqah tidak valid.' });
      return;
    }
    const ok = await store.deleteHalaqah(id);
    if (!ok) {
      res.status(404).json({ error: 'Kelompok halaqah tidak ditemukan.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    sendError(res, err, 'Gagal menghapus kelompok halaqah.');
  }
});

// ========================
// SANTRI
// ========================

app.get('/api/santri', requireAuth, async (_req: Request, res: Response) => {
  try {
    const items = await store.listSantri();
    res.json({ items });
  } catch (err) {
    sendError(res, err, 'Gagal memuat data santri.');
  }
});

app.post('/api/santri', requireAuth, requireRole('admin'), async (req: Request, res: Response) => {
  try {
    const parsed = santriSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data santri tidak valid.' });
      return;
    }
    const item = await store.createSantri(parsed.data);
    res.status(201).json({ item });
  } catch (err) {
    sendError(res, err, 'Gagal menambah santri.');
  }
});

app.put('/api/santri/:id', requireAuth, requireRole('admin', 'pengajar'), async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID santri tidak valid.' });
      return;
    }
    const parsed = santriSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data santri tidak valid.' });
      return;
    }
    const item = await store.updateSantri(id, parsed.data);
    if (!item) {
      res.status(404).json({ error: 'Santri tidak ditemukan.' });
      return;
    }
    res.json({ item });
  } catch (err) {
    sendError(res, err, 'Gagal memperbarui santri.');
  }
});

app.delete('/api/santri/:id', requireAuth, requireRole('admin'), async (req: Request, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID santri tidak valid.' });
      return;
    }
    const ok = await store.deleteSantri(id);
    if (!ok) {
      res.status(404).json({ error: 'Santri tidak ditemukan.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    sendError(res, err, 'Gagal menghapus santri.');
  }
});

// ========================
// SETORAN
// ========================

app.get('/api/setoran', requireAuth, async (req: Request, res: Response) => {
  try {
    const jenisRaw = req.query.jenisSetoran as string | undefined;
    const nilaiRaw = req.query.nilai as string | undefined;
    const items = await store.listSetoran({
      startDate: (req.query.startDate as string) || undefined,
      endDate: (req.query.endDate as string) || undefined,
      santriId: req.query.santriId ? Number(req.query.santriId) : undefined,
      jenisSetoran:
        jenisRaw === 'hafalan_baru' || jenisRaw === 'murojaah'
          ? (jenisRaw as JenisSetoran)
          : undefined,
      nilai:
        nilaiRaw === 'Mumtaz' ||
        nilaiRaw === 'Jayyid Jiddan' ||
        nilaiRaw === 'Jayyid' ||
        nilaiRaw === 'Perlu Perbaikan'
          ? (nilaiRaw as NilaiHafalan)
          : undefined,
      kelas: (req.query.kelas as string) || undefined,
      pengajarId: req.query.pengajarId ? Number(req.query.pengajarId) : undefined,
      search: (req.query.search as string) || undefined,
    });
    res.json({ items });
  } catch (err) {
    sendError(res, err, 'Gagal memuat data setoran.');
  }
});

app.post('/api/setoran', requireAuth, requireRole('admin', 'pengajar'), async (req: AuthRequest, res: Response) => {
  try {
    const parsed = setoranSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data setoran tidak valid.' });
      return;
    }
    const pengajarId =
      parsed.data.pengajarId ?? (req.authUser?.role === 'pengajar' ? req.authUser.pengajarId : null);
    const item = await store.createSetoran({
      ...parsed.data,
      pengajarId,
      createdBy: req.authUser?.id ?? null,
    });
    res.status(201).json({ item });
  } catch (err) {
    sendError(res, err, 'Gagal mencatat setoran hafalan.');
  }
});

app.put('/api/setoran/:id', requireAuth, requireRole('admin', 'pengajar'), async (req: Request, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID setoran tidak valid.' });
      return;
    }
    const parsed = setoranSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data setoran tidak valid.' });
      return;
    }
    const item = await store.updateSetoran(id, parsed.data);
    if (!item) {
      res.status(404).json({ error: 'Data setoran tidak ditemukan.' });
      return;
    }
    res.json({ item });
  } catch (err) {
    sendError(res, err, 'Gagal memperbarui catatan setoran.');
  }
});

app.delete('/api/setoran/:id', requireAuth, requireRole('admin', 'pengajar'), async (req: Request, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID setoran tidak valid.' });
      return;
    }
    const ok = await store.deleteSetoran(id);
    if (!ok) {
      res.status(404).json({ error: 'Data setoran tidak ditemukan.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    sendError(res, err, 'Gagal menghapus catatan setoran.');
  }
});

// ========================
// TARGET HAFALAN
// ========================

app.get('/api/target', requireAuth, async (_req: Request, res: Response) => {
  try {
    const items = await store.listTargets();
    res.json({ items });
  } catch (err) {
    sendError(res, err, 'Gagal memuat target hafalan.');
  }
});

app.post('/api/target', requireAuth, requireRole('admin'), async (req: AuthRequest, res: Response) => {
  try {
    const parsed = targetSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data target tidak valid.' });
      return;
    }
    const item = await store.createTarget({
      ...parsed.data,
      createdBy: req.authUser?.id ?? null,
    });
    res.status(201).json({ item });
  } catch (err) {
    sendError(res, err, 'Gagal menyimpan target hafalan.');
  }
});

app.put('/api/target/:id', requireAuth, requireRole('admin'), async (req: Request, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID target tidak valid.' });
      return;
    }
    const parsed = targetSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data target tidak valid.' });
      return;
    }
    const item = await store.updateTarget(id, parsed.data);
    if (!item) {
      res.status(404).json({ error: 'Target tidak ditemukan.' });
      return;
    }
    res.json({ item });
  } catch (err) {
    sendError(res, err, 'Gagal memperbarui target hafalan.');
  }
});

app.delete('/api/target/:id', requireAuth, requireRole('admin'), async (req: Request, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID target tidak valid.' });
      return;
    }
    const ok = await store.deleteTarget(id);
    if (!ok) {
      res.status(404).json({ error: 'Target tidak ditemukan.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    sendError(res, err, 'Gagal menghapus target hafalan.');
  }
});

// ========================
// LAPORAN & EKSPOR
// ========================

function parseReportFilter(query: Request['query']) {
  const rawType = String(query.type ?? 'santri');
  const type: ReportType =
    rawType === 'halaqah' || rawType === 'setoran' || rawType === 'target' ? rawType : 'santri';
  const now = new Date();
  return {
    type,
    startDate: query.startDate ? String(query.startDate) : undefined,
    endDate: query.endDate ? String(query.endDate) : undefined,
    santriId: query.santriId ? String(query.santriId) : undefined,
    kelas: query.kelas ? String(query.kelas) : undefined,
    pengajarId: query.pengajarId ? String(query.pengajarId) : undefined,
    bulan: query.bulan ? Number(query.bulan) : now.getMonth() + 1,
    tahun: query.tahun ? Number(query.tahun) : now.getFullYear(),
  };
}

app.get('/api/laporan', requireAuth, async (req: Request, res: Response) => {
  try {
    const filter = parseReportFilter(req.query);
    const report = await store.buildReport(filter);
    res.json(report);
  } catch (err) {
    sendError(res, err, 'Gagal menyusun laporan.');
  }
});

app.get('/api/laporan/export/excel', requireAuth, async (req: Request, res: Response) => {
  try {
    const filter = parseReportFilter(req.query);
    const report = await store.buildReport(filter);
    const buffer = await generateExcelBuffer(report);
    const filename = `laporan-tahfidz-${filter.type}-${new Date().toISOString().slice(0, 10)}.xlsx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  } catch (err) {
    sendError(res, err, 'Gagal mengekspor laporan ke Excel.');
  }
});

app.get('/api/laporan/export/pdf', requireAuth, async (req: Request, res: Response) => {
  try {
    const filter = parseReportFilter(req.query);
    const report = await store.buildReport(filter);
    const buffer = await generatePdfBuffer(report);
    const filename = `laporan-tahfidz-${filter.type}-${new Date().toISOString().slice(0, 10)}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  } catch (err) {
    sendError(res, err, 'Gagal mengekspor laporan ke PDF.');
  }
});

// ========================
// VITE / STATIC SERVING
// ========================

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (isProd && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Endpoint tidak ditemukan.' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server Sistem Informasi Tahfidz Pesantren berjalan di port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
