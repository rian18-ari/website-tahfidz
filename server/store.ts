import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import type {
  AuthUser,
  DashboardData,
  Halaqah,
  JenisSetoran,
  NilaiHafalan,
  Pengajar,
  ReportFilter,
  Santri,
  SantriMonitoring,
  Setoran,
  TargetHafalan,
  TargetScopeType,
  UserRole,
} from '../src/types.ts';
import { NAMA_BULAN } from '../src/lib/quranData.ts';
import { createSessionToken, hashPassword, hashToken, verifyPassword, verifyEnvAdminPassword } from './auth.ts';
import { SAMPLE_HALAQAH, SAMPLE_PENGAJAR, SAMPLE_SANTRI, buildSampleSetoran } from './sampleData.ts';

const { Pool } = pg;

// Internal row shapes
interface DbUser {
  id: number;
  nama: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  pengajarId: number | null;
  isActive: boolean;
  createdAt: string;
}

interface DbSession {
  tokenHash: string;
  userId: number;
  expiresAt: string;
  createdAt: string;
}

interface DbPengajar {
  id: number;
  nip: string;
  namaLengkap: string;
  telepon: string;
  spesialisasi: string;
  status: 'aktif' | 'nonaktif';
  createdAt: string;
}

interface DbHalaqah {
  id: number;
  nama: string;
  jenjang: string;
  ruang: string;
  jadwal: string;
  pengajarId: number | null;
  createdAt: string;
}

interface DbSantri {
  id: number;
  nis: string;
  namaLengkap: string;
  kelas: string;
  jenjang: string;
  jenisKelamin: 'Laki-laki' | 'Perempuan';
  waliNama: string;
  status: 'aktif' | 'nonaktif';
  halaqahId: number | null;
  createdAt: string;
}

interface DbSetoran {
  id: number;
  tanggal: string;
  santriId: number;
  pengajarId: number | null;
  jenisSetoran: JenisSetoran;
  namaSurah: string;
  ayatAwal: number;
  ayatAkhir: number;
  juz: number;
  halaman: number;
  nilai: NilaiHafalan;
  catatan: string;
  createdBy: number | null;
  createdAt: string;
}

interface DbTarget {
  id: number;
  bulan: number;
  tahun: number;
  scopeType: TargetScopeType;
  scopeValue: string;
  targetJuz: number;
  targetHalaman: number;
  keterangan: string;
  createdBy: number | null;
  createdAt: string;
}

interface LocalSnapshot {
  nextIds: {
    users: number;
    pengajar: number;
    halaqah: number;
    santri: number;
    setoran: number;
    target: number;
  };
  users: DbUser[];
  sessions: DbSession[];
  pengajar: DbPengajar[];
  halaqah: DbHalaqah[];
  santri: DbSantri[];
  setoran: DbSetoran[];
  target: DbTarget[];
}

function emptySnapshot(): LocalSnapshot {
  return {
    nextIds: { users: 1, pengajar: 1, halaqah: 1, santri: 1, setoran: 1, target: 1 },
    users: [],
    sessions: [],
    pengajar: [],
    halaqah: [],
    santri: [],
    setoran: [],
    target: [],
  };
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS pengajar (
  id SERIAL PRIMARY KEY,
  nip VARCHAR(40) NOT NULL UNIQUE,
  nama_lengkap VARCHAR(120) NOT NULL,
  telepon VARCHAR(30) DEFAULT '',
  spesialisasi VARCHAR(120) DEFAULT 'Tahfidz & Tajwid',
  status VARCHAR(20) NOT NULL DEFAULT 'aktif' CHECK (status IN ('aktif', 'nonaktif')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  nama VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'pengajar', 'musyrif')),
  pengajar_id INTEGER REFERENCES pengajar(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS halaqah (
  id SERIAL PRIMARY KEY,
  nama VARCHAR(100) NOT NULL,
  jenjang VARCHAR(40) NOT NULL,
  ruang VARCHAR(80) DEFAULT '',
  jadwal VARCHAR(120) DEFAULT '',
  pengajar_id INTEGER REFERENCES pengajar(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS santri (
  id SERIAL PRIMARY KEY,
  nis VARCHAR(40) NOT NULL UNIQUE,
  nama_lengkap VARCHAR(120) NOT NULL,
  kelas VARCHAR(40) NOT NULL,
  jenjang VARCHAR(40) NOT NULL,
  jenis_kelamin VARCHAR(15) NOT NULL DEFAULT 'Laki-laki' CHECK (jenis_kelamin IN ('Laki-laki', 'Perempuan')),
  wali_nama VARCHAR(120) DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT 'aktif' CHECK (status IN ('aktif', 'nonaktif')),
  halaqah_id INTEGER REFERENCES halaqah(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS setoran (
  id SERIAL PRIMARY KEY,
  tanggal DATE NOT NULL,
  santri_id INTEGER NOT NULL REFERENCES santri(id) ON DELETE CASCADE,
  pengajar_id INTEGER REFERENCES pengajar(id) ON DELETE SET NULL,
  jenis_setoran VARCHAR(20) NOT NULL CHECK (jenis_setoran IN ('hafalan_baru', 'murojaah')),
  nama_surah VARCHAR(80) NOT NULL,
  ayat_awal INTEGER NOT NULL CHECK (ayat_awal >= 1),
  ayat_akhir INTEGER NOT NULL CHECK (ayat_akhir >= ayat_awal),
  juz INTEGER NOT NULL CHECK (juz BETWEEN 1 AND 30),
  halaman NUMERIC(5, 2) NOT NULL CHECK (halaman > 0),
  nilai VARCHAR(25) NOT NULL CHECK (nilai IN ('Mumtaz', 'Jayyid Jiddan', 'Jayyid', 'Perlu Perbaikan')),
  catatan TEXT DEFAULT '',
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS target_hafalan (
  id SERIAL PRIMARY KEY,
  bulan INTEGER NOT NULL CHECK (bulan BETWEEN 1 AND 12),
  tahun INTEGER NOT NULL CHECK (tahun BETWEEN 2020 AND 2100),
  scope_type VARCHAR(20) NOT NULL DEFAULT 'semua' CHECK (scope_type IN ('semua', 'jenjang', 'kelas', 'halaqah', 'santri')),
  scope_value VARCHAR(100) NOT NULL DEFAULT 'Semua Santri',
  target_juz NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK (target_juz >= 0),
  target_halaman NUMERIC(6, 2) NOT NULL DEFAULT 0 CHECK (target_halaman >= 0),
  keterangan TEXT DEFAULT '',
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash VARCHAR(64) PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_setoran_tanggal ON setoran(tanggal);
CREATE INDEX IF NOT EXISTS idx_setoran_santri ON setoran(santri_id);
CREATE INDEX IF NOT EXISTS idx_setoran_jenis ON setoran(jenis_setoran);
CREATE INDEX IF NOT EXISTS idx_santri_halaqah ON santri(halaqah_id);
CREATE INDEX IF NOT EXISTS idx_target_period ON target_hafalan(tahun, bulan);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
`;

function resolveDatabaseUrl(): string | null {
  const raw =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.DATABASE_URL_UNPOOLED ||
    '';
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function buildPgPool(rawUrl: string): pg.Pool {
  let connectionString = rawUrl;
  let isLocal = rawUrl.includes('localhost') || rawUrl.includes('127.0.0.1');

  try {
    const parsed = new URL(rawUrl);
    isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    // Prevent conflicting sslmode / SCRAM channel_binding options in node-postgres on Vercel
    parsed.searchParams.delete('sslmode');
    parsed.searchParams.delete('channel_binding');
    connectionString = parsed.toString();
  } catch {
    // Keep original connectionString if URL constructor cannot parse it
  }

  const pool = new Pool({
    connectionString,
    ssl: isLocal ? false : { rejectUnauthorized: true },
    max: process.env.VERCEL ? 3 : 10,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 15000,
  });

  pool.on('error', (err) => {
    console.error('Unexpected PostgreSQL pool error:', err);
  });

  return pool;
}

declare global {
  var _tahfidzPgPool: pg.Pool | undefined;
  var _tahfidzSchemaReady: Promise<void> | undefined;
}

class TahfidzStore {
  private pool: pg.Pool | null = null;
  private usePostgres = false;
  private configured = false;
  private dataFile = path.resolve(process.cwd(), '.data', 'tahfidz-db.json');
  private memory: LocalSnapshot = emptySnapshot();

  private configureIfNeeded(): void {
    if (this.configured) return;
    this.configured = true;

    const dbUrl = resolveDatabaseUrl();
    if (dbUrl) {
      this.usePostgres = true;
      if (!global._tahfidzPgPool) {
        global._tahfidzPgPool = buildPgPool(dbUrl);
      }
      this.pool = global._tahfidzPgPool;
    } else if (process.env.VERCEL) {
      this.configured = false;
      throw Object.assign(
        new Error(
          'Variabel lingkungan DATABASE_URL belum terbaca di Vercel. Pastikan connection string Neon sudah dipasang di Settings → Environment Variables lalu lakukan Redeploy.'
        ),
        { statusCode: 503 }
      );
    } else {
      this.loadLocal();
    }
  }

  private loadLocal(): void {
    try {
      if (fs.existsSync(this.dataFile)) {
        const raw = fs.readFileSync(this.dataFile, 'utf8');
        const parsed = JSON.parse(raw) as Partial<LocalSnapshot>;
        this.memory = {
          nextIds: {
            users: parsed.nextIds?.users ?? 1,
            pengajar: parsed.nextIds?.pengajar ?? 1,
            halaqah: parsed.nextIds?.halaqah ?? 1,
            santri: parsed.nextIds?.santri ?? 1,
            setoran: parsed.nextIds?.setoran ?? 1,
            target: parsed.nextIds?.target ?? 1,
          },
          users: Array.isArray(parsed.users) ? parsed.users : [],
          sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
          pengajar: Array.isArray(parsed.pengajar) ? parsed.pengajar : [],
          halaqah: Array.isArray(parsed.halaqah) ? parsed.halaqah : [],
          santri: Array.isArray(parsed.santri) ? parsed.santri : [],
          setoran: Array.isArray(parsed.setoran) ? parsed.setoran : [],
          target: Array.isArray(parsed.target) ? parsed.target : [],
        };
      }
    } catch (err) {
      console.error('Failed to load local store, starting fresh:', err);
      this.memory = emptySnapshot();
    }
  }

  private saveLocal(): void {
    if (process.env.VERCEL) return;
    const dir = path.dirname(this.dataFile);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(this.dataFile, JSON.stringify(this.memory, null, 2), 'utf8');
  }

  async ensureInitialized(): Promise<void> {
    this.configureIfNeeded();
    if (!this.usePostgres) return;
    if (!global._tahfidzSchemaReady) {
      global._tahfidzSchemaReady = this.initPostgresSchema();
    }
    return global._tahfidzSchemaReady;
  }

  private async initPostgresSchema(): Promise<void> {
    if (!this.pool) return;
    try {
      await this.pool.query(SCHEMA_SQL);
    } catch (err) {
      global._tahfidzSchemaReady = undefined;
      console.error('PostgreSQL schema initialization failed:', err);
      throw Object.assign(
        new Error('Gagal terhubung ke database Neon PostgreSQL. Periksa kembali connection string DATABASE_URL Anda.'),
        { statusCode: 503, cause: err }
      );
    }
  }

  private async queryAllRows(): Promise<{
    users: DbUser[];
    pengajar: DbPengajar[];
    halaqah: DbHalaqah[];
    santri: DbSantri[];
    setoran: DbSetoran[];
    target: DbTarget[];
  }> {
    await this.ensureInitialized();
    if (!this.usePostgres || !this.pool) {
      return {
        users: this.memory.users,
        pengajar: this.memory.pengajar,
        halaqah: this.memory.halaqah,
        santri: this.memory.santri,
        setoran: this.memory.setoran,
        target: this.memory.target,
      };
    }

    const [uRes, pRes, hRes, sRes, stRes, tRes] = await Promise.all([
      this.pool.query('SELECT id, nama, email, password_hash, role, pengajar_id, is_active, created_at FROM users ORDER BY id ASC'),
      this.pool.query('SELECT id, nip, nama_lengkap, telepon, spesialisasi, status, created_at FROM pengajar ORDER BY id ASC'),
      this.pool.query('SELECT id, nama, jenjang, ruang, jadwal, pengajar_id, created_at FROM halaqah ORDER BY id ASC'),
      this.pool.query('SELECT id, nis, nama_lengkap, kelas, jenjang, jenis_kelamin, wali_nama, status, halaqah_id, created_at FROM santri ORDER BY id ASC'),
      this.pool.query('SELECT id, tanggal::text, santri_id, pengajar_id, jenis_setoran, nama_surah, ayat_awal, ayat_akhir, juz, halaman::float8, nilai, catatan, created_by, created_at FROM setoran ORDER BY tanggal DESC, id DESC'),
      this.pool.query('SELECT id, bulan, tahun, scope_type, scope_value, target_juz::float8, target_halaman::float8, keterangan, created_by, created_at FROM target_hafalan ORDER BY tahun DESC, bulan DESC, id DESC'),
    ]);

    return {
      users: uRes.rows.map((r) => ({
        id: r.id,
        nama: r.nama,
        email: r.email,
        passwordHash: r.password_hash,
        role: r.role,
        pengajarId: r.pengajar_id,
        isActive: r.is_active,
        createdAt: new Date(r.created_at).toISOString(),
      })),
      pengajar: pRes.rows.map((r) => ({
        id: r.id,
        nip: r.nip,
        namaLengkap: r.nama_lengkap,
        telepon: r.telepon ?? '',
        spesialisasi: r.spesialisasi ?? '',
        status: r.status,
        createdAt: new Date(r.created_at).toISOString(),
      })),
      halaqah: hRes.rows.map((r) => ({
        id: r.id,
        nama: r.nama,
        jenjang: r.jenjang,
        ruang: r.ruang ?? '',
        jadwal: r.jadwal ?? '',
        pengajarId: r.pengajar_id,
        createdAt: new Date(r.created_at).toISOString(),
      })),
      santri: sRes.rows.map((r) => ({
        id: r.id,
        nis: r.nis,
        namaLengkap: r.nama_lengkap,
        kelas: r.kelas,
        jenjang: r.jenjang,
        jenisKelamin: r.jenis_kelamin,
        waliNama: r.wali_nama ?? '',
        status: r.status,
        halaqahId: r.halaqah_id,
        createdAt: new Date(r.created_at).toISOString(),
      })),
      setoran: stRes.rows.map((r) => ({
        id: r.id,
        tanggal: String(r.tanggal).slice(0, 10),
        santriId: r.santri_id,
        pengajarId: r.pengajar_id,
        jenisSetoran: r.jenis_setoran,
        namaSurah: r.nama_surah,
        ayatAwal: Number(r.ayat_awal),
        ayatAkhir: Number(r.ayat_akhir),
        juz: Number(r.juz),
        halaman: Number(r.halaman),
        nilai: r.nilai,
        catatan: r.catatan ?? '',
        createdBy: r.created_by,
        createdAt: new Date(r.created_at).toISOString(),
      })),
      target: tRes.rows.map((r) => ({
        id: r.id,
        bulan: Number(r.bulan),
        tahun: Number(r.tahun),
        scopeType: r.scope_type,
        scopeValue: r.scope_value,
        targetJuz: Number(r.target_juz),
        targetHalaman: Number(r.target_halaman),
        keterangan: r.keterangan ?? '',
        createdBy: r.created_by,
        createdAt: new Date(r.created_at).toISOString(),
      })),
    };
  }

  private toAuthUser(u: DbUser, pengajarMap: Map<number, DbPengajar>): AuthUser {
    return {
      id: u.id,
      nama: u.nama,
      email: u.email,
      role: u.role,
      pengajarId: u.pengajarId,
      pengajarNama: u.pengajarId ? pengajarMap.get(u.pengajarId)?.namaLengkap ?? null : null,
      isActive: u.isActive,
      createdAt: u.createdAt,
    };
  }

  // --- Auth & Setup ---

  async needsSetup(): Promise<boolean> {
    await this.ensureInitialized();
    if (!this.usePostgres || !this.pool) {
      return !this.memory.users.some((u) => u.role === 'admin');
    }
    const res = await this.pool.query("SELECT COUNT(*)::int AS cnt FROM users WHERE role = 'admin'");
    return Number(res.rows[0]?.cnt ?? 0) === 0;
  }

  async setupAdmin(input: {
    nama: string;
    email: string;
    password: string;
    loadSampleData?: boolean;
  }): Promise<{ user: AuthUser; token: string }> {
    await this.ensureInitialized();
    const alreadyExists = !(await this.needsSetup());
    if (alreadyExists) {
      throw Object.assign(new Error('Akun Admin sudah terdaftar.'), { statusCode: 409 });
    }

    const email = input.email.trim().toLowerCase();
    const passwordHash = hashPassword(input.password);
    const created = await this.createUser({
      nama: input.nama.trim(),
      email,
      passwordHash,
      role: 'admin',
      pengajarId: null,
      isActive: true,
    });

    if (input.loadSampleData) {
      await this.seedSampleData(created.id);
    }

    const { rawToken, tokenHash, expiresAt } = createSessionToken();
    await this.insertSession(tokenHash, created.id, expiresAt);
    return { user: created, token: rawToken };
  }

  private async seedSampleData(adminUserId: number): Promise<void> {
    const pengajarList = await this.listPengajar();
    if (pengajarList.length > 0) return; // avoid duplicate seed

    const pengajarIds: number[] = [];
    for (const p of SAMPLE_PENGAJAR) {
      const created = await this.createPengajar(p);
      pengajarIds.push(created.id);
    }

    const halaqahIds: number[] = [];
    for (const h of SAMPLE_HALAQAH) {
      const created = await this.createHalaqah({
        nama: h.nama,
        jenjang: h.jenjang,
        ruang: h.ruang,
        jadwal: h.jadwal,
        pengajarId: pengajarIds[h.pengajarIndex] ?? null,
      });
      halaqahIds.push(created.id);
    }

    const santriIds: number[] = [];
    for (const s of SAMPLE_SANTRI) {
      const created = await this.createSantri({
        nis: s.nis,
        namaLengkap: s.namaLengkap,
        kelas: s.kelas,
        jenjang: s.jenjang,
        jenisKelamin: s.jenisKelamin,
        waliNama: s.waliNama,
        status: 'aktif',
        halaqahId: halaqahIds[s.halaqahIndex] ?? null,
      });
      santriIds.push(created.id);
    }

    const sampleSetoran = buildSampleSetoran();
    for (const st of sampleSetoran) {
      await this.createSetoran({
        tanggal: st.tanggal,
        santriId: santriIds[st.santriIndex],
        pengajarId: pengajarIds[st.pengajarIndex] ?? null,
        jenisSetoran: st.jenisSetoran,
        namaSurah: st.namaSurah,
        ayatAwal: st.ayatAwal,
        ayatAkhir: st.ayatAkhir,
        juz: st.juz,
        halaman: st.halaman,
        nilai: st.nilai,
        catatan: st.catatan,
        createdBy: adminUserId,
      });
    }

    const now = new Date();
    const bulan = now.getMonth() + 1;
    const tahun = now.getFullYear();

    await this.createTarget({
      bulan,
      tahun,
      scopeType: 'semua',
      scopeValue: 'Semua Santri',
      targetJuz: 0.25,
      targetHalaman: 5,
      keterangan: 'Target standar hafalan baru bulanan santri reguler.',
      createdBy: adminUserId,
    });
    await this.createTarget({
      bulan,
      tahun,
      scopeType: 'jenjang',
      scopeValue: 'Takhassus',
      targetJuz: 0.5,
      targetHalaman: 10,
      keterangan: 'Target khusus program Takhassus Tahfidz.',
      createdBy: adminUserId,
    });
  }

  async login(emailRaw: string, password: string): Promise<{ user: AuthUser; token: string } | null> {
    await this.ensureInitialized();
    const email = emailRaw.trim().toLowerCase();
    const { users, pengajar } = await this.queryAllRows();
    const pengajarMap = new Map(pengajar.map((p) => [p.id, p]));
    const found = users.find((u) => u.email.toLowerCase() === email);
    if (!found || !found.isActive) return null;

    const validHash = verifyPassword(password, found.passwordHash);
    const validEnvOverride = found.role === 'admin' && verifyEnvAdminPassword(password);
    if (!validHash && !validEnvOverride) return null;

    const { rawToken, tokenHash, expiresAt } = createSessionToken();
    await this.insertSession(tokenHash, found.id, expiresAt);
    return { user: this.toAuthUser(found, pengajarMap), token: rawToken };
  }

  private async insertSession(tokenHash: string, userId: number, expiresAt: string): Promise<void> {
    await this.ensureInitialized();
    if (!this.usePostgres || !this.pool) {
      const now = Date.now();
      this.memory.sessions = this.memory.sessions.filter((s) => new Date(s.expiresAt).getTime() > now);
      this.memory.sessions.push({ tokenHash, userId, expiresAt, createdAt: new Date().toISOString() });
      this.saveLocal();
      return;
    }
    await this.pool.query('DELETE FROM sessions WHERE expires_at <= NOW()');
    await this.pool.query(
      'INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)',
      [tokenHash, userId, expiresAt]
    );
  }

  async getSessionUser(rawToken: string): Promise<{ user: AuthUser; tokenHash: string } | null> {
    await this.ensureInitialized();
    const tokenHash = hashToken(rawToken);
    if (!this.usePostgres || !this.pool) {
      const session = this.memory.sessions.find((s) => s.tokenHash === tokenHash);
      if (!session || new Date(session.expiresAt).getTime() <= Date.now()) return null;
      const u = this.memory.users.find((x) => x.id === session.userId && x.isActive);
      if (!u) return null;
      const pengajarMap = new Map(this.memory.pengajar.map((p) => [p.id, p]));
      return { user: this.toAuthUser(u, pengajarMap), tokenHash };
    }

    const res = await this.pool.query(
      `SELECT u.id, u.nama, u.email, u.password_hash, u.role, u.pengajar_id, u.is_active, u.created_at, p.nama_lengkap AS pengajar_nama
       FROM sessions s
       INNER JOIN users u ON u.id = s.user_id
       LEFT JOIN pengajar p ON p.id = u.pengajar_id
       WHERE s.token_hash = $1 AND s.expires_at > NOW() AND u.is_active = TRUE`,
      [tokenHash]
    );
    if (res.rows.length === 0) return null;
    const r = res.rows[0];
    return {
      tokenHash,
      user: {
        id: r.id,
        nama: r.nama,
        email: r.email,
        role: r.role,
        pengajarId: r.pengajar_id,
        pengajarNama: r.pengajar_nama ?? null,
        isActive: r.is_active,
        createdAt: new Date(r.created_at).toISOString(),
      },
    };
  }

  async deleteSession(tokenHash: string): Promise<void> {
    await this.ensureInitialized();
    if (!this.usePostgres || !this.pool) {
      this.memory.sessions = this.memory.sessions.filter((s) => s.tokenHash !== tokenHash);
      this.saveLocal();
      return;
    }
    await this.pool.query('DELETE FROM sessions WHERE token_hash = $1', [tokenHash]);
  }

  // --- Users ---

  async listUsers(): Promise<AuthUser[]> {
    const { users, pengajar } = await this.queryAllRows();
    const pengajarMap = new Map(pengajar.map((p) => [p.id, p]));
    return users.map((u) => this.toAuthUser(u, pengajarMap));
  }

  async createUser(input: {
    nama: string;
    email: string;
    passwordHash: string;
    role: UserRole;
    pengajarId: number | null;
    isActive: boolean;
  }): Promise<AuthUser> {
    await this.ensureInitialized();
    const email = input.email.trim().toLowerCase();
    if (!this.usePostgres || !this.pool) {
      if (this.memory.users.some((u) => u.email.toLowerCase() === email)) {
        throw Object.assign(new Error('Email sudah digunakan.'), { statusCode: 409 });
      }
      const user: DbUser = {
        id: this.memory.nextIds.users++,
        nama: input.nama,
        email,
        passwordHash: input.passwordHash,
        role: input.role,
        pengajarId: input.pengajarId,
        isActive: input.isActive,
        createdAt: new Date().toISOString(),
      };
      this.memory.users.push(user);
      this.saveLocal();
      const pengajarMap = new Map(this.memory.pengajar.map((p) => [p.id, p]));
      return this.toAuthUser(user, pengajarMap);
    }

    try {
      const res = await this.pool.query(
        `INSERT INTO users (nama, email, password_hash, role, pengajar_id, is_active)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, nama, email, password_hash, role, pengajar_id, is_active, created_at`,
        [input.nama, email, input.passwordHash, input.role, input.pengajarId, input.isActive]
      );
      const r = res.rows[0];
      let pengajarNama: string | null = null;
      if (r.pengajar_id) {
        const pRes = await this.pool.query('SELECT nama_lengkap FROM pengajar WHERE id = $1', [r.pengajar_id]);
        pengajarNama = pRes.rows[0]?.nama_lengkap ?? null;
      }
      return {
        id: r.id,
        nama: r.nama,
        email: r.email,
        role: r.role,
        pengajarId: r.pengajar_id,
        pengajarNama,
        isActive: r.is_active,
        createdAt: new Date(r.created_at).toISOString(),
      };
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === '23505') {
        throw Object.assign(new Error('Email sudah digunakan.'), { statusCode: 409 });
      }
      throw err;
    }
  }

  async updateUser(
    id: number,
    patch: {
      nama?: string;
      email?: string;
      passwordHash?: string;
      role?: UserRole;
      pengajarId?: number | null;
      isActive?: boolean;
    }
  ): Promise<AuthUser | null> {
    await this.ensureInitialized();
    if (!this.usePostgres || !this.pool) {
      const idx = this.memory.users.findIndex((u) => u.id === id);
      if (idx === -1) return null;
      const cur = this.memory.users[idx];
      const nextEmail = patch.email !== undefined ? patch.email.trim().toLowerCase() : cur.email;
      if (this.memory.users.some((u) => u.id !== id && u.email.toLowerCase() === nextEmail)) {
        throw Object.assign(new Error('Email sudah digunakan.'), { statusCode: 409 });
      }
      const updated: DbUser = {
        ...cur,
        nama: patch.nama !== undefined ? patch.nama : cur.nama,
        email: nextEmail,
        passwordHash: patch.passwordHash !== undefined ? patch.passwordHash : cur.passwordHash,
        role: patch.role !== undefined ? patch.role : cur.role,
        pengajarId: patch.pengajarId !== undefined ? patch.pengajarId : cur.pengajarId,
        isActive: patch.isActive !== undefined ? patch.isActive : cur.isActive,
      };
      this.memory.users[idx] = updated;
      if (!updated.isActive) {
        this.memory.sessions = this.memory.sessions.filter((s) => s.userId !== id);
      }
      this.saveLocal();
      const pengajarMap = new Map(this.memory.pengajar.map((p) => [p.id, p]));
      return this.toAuthUser(updated, pengajarMap);
    }

    const existing = await this.pool.query('SELECT * FROM users WHERE id = $1', [id]);
    if (existing.rows.length === 0) return null;
    const cur = existing.rows[0];
    const nextEmail = patch.email !== undefined ? patch.email.trim().toLowerCase() : cur.email;
    const res = await this.pool.query(
      `UPDATE users SET nama=$1, email=$2, password_hash=$3, role=$4, pengajar_id=$5, is_active=$6
       WHERE id=$7
       RETURNING id, nama, email, role, pengajar_id, is_active, created_at`,
      [
        patch.nama ?? cur.nama,
        nextEmail,
        patch.passwordHash ?? cur.password_hash,
        patch.role ?? cur.role,
        patch.pengajarId !== undefined ? patch.pengajarId : cur.pengajar_id,
        patch.isActive !== undefined ? patch.isActive : cur.is_active,
        id,
      ]
    );
    const r = res.rows[0];
    if (!r.is_active) {
      await this.pool.query('DELETE FROM sessions WHERE user_id = $1', [id]);
    }
    let pengajarNama: string | null = null;
    if (r.pengajar_id) {
      const pRes = await this.pool.query('SELECT nama_lengkap FROM pengajar WHERE id = $1', [r.pengajar_id]);
      pengajarNama = pRes.rows[0]?.nama_lengkap ?? null;
    }
    return {
      id: r.id,
      nama: r.nama,
      email: r.email,
      role: r.role,
      pengajarId: r.pengajar_id,
      pengajarNama,
      isActive: r.is_active,
      createdAt: new Date(r.created_at).toISOString(),
    };
  }

  async deleteUser(id: number): Promise<boolean> {
    await this.ensureInitialized();
    if (!this.usePostgres || !this.pool) {
      const before = this.memory.users.length;
      this.memory.users = this.memory.users.filter((u) => u.id !== id);
      this.memory.sessions = this.memory.sessions.filter((s) => s.userId !== id);
      this.saveLocal();
      return this.memory.users.length < before;
    }
    const res = await this.pool.query('DELETE FROM users WHERE id = $1', [id]);
    return (res.rowCount ?? 0) > 0;
  }

  // --- Pengajar ---

  async listPengajar(): Promise<Pengajar[]> {
    const { pengajar, halaqah, santri } = await this.queryAllRows();
    const halaqahByPengajar = new Map<number, number[]>();
    for (const h of halaqah) {
      if (!h.pengajarId) continue;
      const list = halaqahByPengajar.get(h.pengajarId) ?? [];
      list.push(h.id);
      halaqahByPengajar.set(h.pengajarId, list);
    }
    return pengajar.map((p) => {
      const hIds = halaqahByPengajar.get(p.id) ?? [];
      const santriCount = santri.filter((s) => s.halaqahId !== null && hIds.includes(s.halaqahId)).length;
      return {
        ...p,
        jumlahHalaqah: hIds.length,
        jumlahSantri: santriCount,
      };
    });
  }

  async createPengajar(input: Omit<DbPengajar, 'id' | 'createdAt'>): Promise<Pengajar> {
    await this.ensureInitialized();
    if (!this.usePostgres || !this.pool) {
      if (this.memory.pengajar.some((p) => p.nip === input.nip)) {
        throw Object.assign(new Error('NIP pengajar sudah terdaftar.'), { statusCode: 409 });
      }
      const p: DbPengajar = { ...input, id: this.memory.nextIds.pengajar++, createdAt: new Date().toISOString() };
      this.memory.pengajar.push(p);
      this.saveLocal();
      return { ...p, jumlahHalaqah: 0, jumlahSantri: 0 };
    }
    try {
      const res = await this.pool.query(
        `INSERT INTO pengajar (nip, nama_lengkap, telepon, spesialisasi, status)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, nip, nama_lengkap, telepon, spesialisasi, status, created_at`,
        [input.nip, input.namaLengkap, input.telepon, input.spesialisasi, input.status]
      );
      const r = res.rows[0];
      return {
        id: r.id,
        nip: r.nip,
        namaLengkap: r.nama_lengkap,
        telepon: r.telepon ?? '',
        spesialisasi: r.spesialisasi ?? '',
        status: r.status,
        jumlahHalaqah: 0,
        jumlahSantri: 0,
        createdAt: new Date(r.created_at).toISOString(),
      };
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === '23505') {
        throw Object.assign(new Error('NIP pengajar sudah terdaftar.'), { statusCode: 409 });
      }
      throw err;
    }
  }

  async updatePengajar(id: number, input: Partial<Omit<DbPengajar, 'id' | 'createdAt'>>): Promise<Pengajar | null> {
    await this.ensureInitialized();
    if (!this.usePostgres || !this.pool) {
      const idx = this.memory.pengajar.findIndex((p) => p.id === id);
      if (idx === -1) return null;
      const cur = this.memory.pengajar[idx];
      const nextNip = input.nip ?? cur.nip;
      if (this.memory.pengajar.some((p) => p.id !== id && p.nip === nextNip)) {
        throw Object.assign(new Error('NIP pengajar sudah terdaftar.'), { statusCode: 409 });
      }
      const updated: DbPengajar = { ...cur, ...input, nip: nextNip };
      this.memory.pengajar[idx] = updated;
      this.saveLocal();
      return updated;
    }
    const existing = await this.pool.query('SELECT * FROM pengajar WHERE id = $1', [id]);
    if (existing.rows.length === 0) return null;
    const cur = existing.rows[0];
    const res = await this.pool.query(
      `UPDATE pengajar SET nip=$1, nama_lengkap=$2, telepon=$3, spesialisasi=$4, status=$5
       WHERE id=$6 RETURNING id, nip, nama_lengkap, telepon, spesialisasi, status, created_at`,
      [
        input.nip ?? cur.nip,
        input.namaLengkap ?? cur.nama_lengkap,
        input.telepon ?? cur.telepon,
        input.spesialisasi ?? cur.spesialisasi,
        input.status ?? cur.status,
        id,
      ]
    );
    const r = res.rows[0];
    return {
      id: r.id,
      nip: r.nip,
      namaLengkap: r.nama_lengkap,
      telepon: r.telepon ?? '',
      spesialisasi: r.spesialisasi ?? '',
      status: r.status,
      createdAt: new Date(r.created_at).toISOString(),
    };
  }

  async deletePengajar(id: number): Promise<boolean> {
    await this.ensureInitialized();
    if (!this.usePostgres || !this.pool) {
      const before = this.memory.pengajar.length;
      this.memory.pengajar = this.memory.pengajar.filter((p) => p.id !== id);
      this.memory.halaqah = this.memory.halaqah.map((h) => (h.pengajarId === id ? { ...h, pengajarId: null } : h));
      this.memory.setoran = this.memory.setoran.map((s) => (s.pengajarId === id ? { ...s, pengajarId: null } : s));
      this.memory.users = this.memory.users.map((u) => (u.pengajarId === id ? { ...u, pengajarId: null } : u));
      this.saveLocal();
      return this.memory.pengajar.length < before;
    }
    const res = await this.pool.query('DELETE FROM pengajar WHERE id = $1', [id]);
    return (res.rowCount ?? 0) > 0;
  }

  // --- Halaqah ---

  async listHalaqah(): Promise<Halaqah[]> {
    const { halaqah, pengajar, santri } = await this.queryAllRows();
    const pengajarMap = new Map(pengajar.map((p) => [p.id, p]));
    return halaqah.map((h) => ({
      ...h,
      pengajarNama: h.pengajarId ? pengajarMap.get(h.pengajarId)?.namaLengkap ?? null : null,
      jumlahSantri: santri.filter((s) => s.halaqahId === h.id).length,
    }));
  }

  async createHalaqah(input: Omit<DbHalaqah, 'id' | 'createdAt'>): Promise<Halaqah> {
    await this.ensureInitialized();
    if (!this.usePostgres || !this.pool) {
      const h: DbHalaqah = { ...input, id: this.memory.nextIds.halaqah++, createdAt: new Date().toISOString() };
      this.memory.halaqah.push(h);
      this.saveLocal();
      const pNama = h.pengajarId ? this.memory.pengajar.find((p) => p.id === h.pengajarId)?.namaLengkap ?? null : null;
      return { ...h, pengajarNama: pNama, jumlahSantri: 0 };
    }
    const res = await this.pool.query(
      `INSERT INTO halaqah (nama, jenjang, ruang, jadwal, pengajar_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, nama, jenjang, ruang, jadwal, pengajar_id, created_at`,
      [input.nama, input.jenjang, input.ruang, input.jadwal, input.pengajarId]
    );
    const r = res.rows[0];
    let pNama: string | null = null;
    if (r.pengajar_id) {
      const pRes = await this.pool.query('SELECT nama_lengkap FROM pengajar WHERE id = $1', [r.pengajar_id]);
      pNama = pRes.rows[0]?.nama_lengkap ?? null;
    }
    return {
      id: r.id,
      nama: r.nama,
      jenjang: r.jenjang,
      ruang: r.ruang ?? '',
      jadwal: r.jadwal ?? '',
      pengajarId: r.pengajar_id,
      pengajarNama: pNama,
      jumlahSantri: 0,
      createdAt: new Date(r.created_at).toISOString(),
    };
  }

  async updateHalaqah(id: number, input: Partial<Omit<DbHalaqah, 'id' | 'createdAt'>>): Promise<Halaqah | null> {
    await this.ensureInitialized();
    if (!this.usePostgres || !this.pool) {
      const idx = this.memory.halaqah.findIndex((h) => h.id === id);
      if (idx === -1) return null;
      const updated: DbHalaqah = { ...this.memory.halaqah[idx], ...input };
      this.memory.halaqah[idx] = updated;
      this.saveLocal();
      const pNama = updated.pengajarId
        ? this.memory.pengajar.find((p) => p.id === updated.pengajarId)?.namaLengkap ?? null
        : null;
      return {
        ...updated,
        pengajarNama: pNama,
        jumlahSantri: this.memory.santri.filter((s) => s.halaqahId === id).length,
      };
    }
    const existing = await this.pool.query('SELECT * FROM halaqah WHERE id = $1', [id]);
    if (existing.rows.length === 0) return null;
    const cur = existing.rows[0];
    const res = await this.pool.query(
      `UPDATE halaqah SET nama=$1, jenjang=$2, ruang=$3, jadwal=$4, pengajar_id=$5
       WHERE id=$6 RETURNING id, nama, jenjang, ruang, jadwal, pengajar_id, created_at`,
      [
        input.nama ?? cur.nama,
        input.jenjang ?? cur.jenjang,
        input.ruang ?? cur.ruang,
        input.jadwal ?? cur.jadwal,
        input.pengajarId !== undefined ? input.pengajarId : cur.pengajar_id,
        id,
      ]
    );
    const r = res.rows[0];
    let pNama: string | null = null;
    if (r.pengajar_id) {
      const pRes = await this.pool.query('SELECT nama_lengkap FROM pengajar WHERE id = $1', [r.pengajar_id]);
      pNama = pRes.rows[0]?.nama_lengkap ?? null;
    }
    return {
      id: r.id,
      nama: r.nama,
      jenjang: r.jenjang,
      ruang: r.ruang ?? '',
      jadwal: r.jadwal ?? '',
      pengajarId: r.pengajar_id,
      pengajarNama: pNama,
      createdAt: new Date(r.created_at).toISOString(),
    };
  }

  async deleteHalaqah(id: number): Promise<boolean> {
    await this.ensureInitialized();
    if (!this.usePostgres || !this.pool) {
      const before = this.memory.halaqah.length;
      this.memory.halaqah = this.memory.halaqah.filter((h) => h.id !== id);
      this.memory.santri = this.memory.santri.map((s) => (s.halaqahId === id ? { ...s, halaqahId: null } : s));
      this.saveLocal();
      return this.memory.halaqah.length < before;
    }
    const res = await this.pool.query('DELETE FROM halaqah WHERE id = $1', [id]);
    return (res.rowCount ?? 0) > 0;
  }

  // --- Santri ---

  async listSantri(): Promise<Santri[]> {
    const { santri, halaqah, pengajar } = await this.queryAllRows();
    const halaqahMap = new Map(halaqah.map((h) => [h.id, h]));
    const pengajarMap = new Map(pengajar.map((p) => [p.id, p]));
    return santri.map((s) => {
      const h = s.halaqahId ? halaqahMap.get(s.halaqahId) : undefined;
      const p = h?.pengajarId ? pengajarMap.get(h.pengajarId) : undefined;
      return {
        ...s,
        halaqahNama: h?.nama ?? null,
        pengajarId: p?.id ?? null,
        pengajarNama: p?.namaLengkap ?? null,
      };
    });
  }

  async createSantri(input: Omit<DbSantri, 'id' | 'createdAt'>): Promise<Santri> {
    await this.ensureInitialized();
    if (!this.usePostgres || !this.pool) {
      if (this.memory.santri.some((s) => s.nis === input.nis)) {
        throw Object.assign(new Error('NIS santri sudah terdaftar.'), { statusCode: 409 });
      }
      const s: DbSantri = { ...input, id: this.memory.nextIds.santri++, createdAt: new Date().toISOString() };
      this.memory.santri.push(s);
      this.saveLocal();
      const h = s.halaqahId ? this.memory.halaqah.find((x) => x.id === s.halaqahId) : undefined;
      const p = h?.pengajarId ? this.memory.pengajar.find((x) => x.id === h.pengajarId) : undefined;
      return { ...s, halaqahNama: h?.nama ?? null, pengajarId: p?.id ?? null, pengajarNama: p?.namaLengkap ?? null };
    }
    try {
      const res = await this.pool.query(
        `INSERT INTO santri (nis, nama_lengkap, kelas, jenjang, jenis_kelamin, wali_nama, status, halaqah_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id, nis, nama_lengkap, kelas, jenjang, jenis_kelamin, wali_nama, status, halaqah_id, created_at`,
        [
          input.nis,
          input.namaLengkap,
          input.kelas,
          input.jenjang,
          input.jenisKelamin,
          input.waliNama,
          input.status,
          input.halaqahId,
        ]
      );
      const r = res.rows[0];
      const all = await this.listSantri();
      return all.find((x) => x.id === r.id)!;
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === '23505') {
        throw Object.assign(new Error('NIS santri sudah terdaftar.'), { statusCode: 409 });
      }
      throw err;
    }
  }

  async updateSantri(id: number, input: Partial<Omit<DbSantri, 'id' | 'createdAt'>>): Promise<Santri | null> {
    await this.ensureInitialized();
    if (!this.usePostgres || !this.pool) {
      const idx = this.memory.santri.findIndex((s) => s.id === id);
      if (idx === -1) return null;
      const cur = this.memory.santri[idx];
      const nextNis = input.nis ?? cur.nis;
      if (this.memory.santri.some((s) => s.id !== id && s.nis === nextNis)) {
        throw Object.assign(new Error('NIS santri sudah terdaftar.'), { statusCode: 409 });
      }
      const updated: DbSantri = { ...cur, ...input, nis: nextNis };
      this.memory.santri[idx] = updated;
      this.saveLocal();
      const all = await this.listSantri();
      return all.find((x) => x.id === id) ?? null;
    }
    const existing = await this.pool.query('SELECT * FROM santri WHERE id = $1', [id]);
    if (existing.rows.length === 0) return null;
    const cur = existing.rows[0];
    await this.pool.query(
      `UPDATE santri SET nis=$1, nama_lengkap=$2, kelas=$3, jenjang=$4, jenis_kelamin=$5, wali_nama=$6, status=$7, halaqah_id=$8
       WHERE id=$9`,
      [
        input.nis ?? cur.nis,
        input.namaLengkap ?? cur.nama_lengkap,
        input.kelas ?? cur.kelas,
        input.jenjang ?? cur.jenjang,
        input.jenisKelamin ?? cur.jenis_kelamin,
        input.waliNama ?? cur.wali_nama,
        input.status ?? cur.status,
        input.halaqahId !== undefined ? input.halaqahId : cur.halaqah_id,
        id,
      ]
    );
    const all = await this.listSantri();
    return all.find((x) => x.id === id) ?? null;
  }

  async deleteSantri(id: number): Promise<boolean> {
    await this.ensureInitialized();
    if (!this.usePostgres || !this.pool) {
      const before = this.memory.santri.length;
      this.memory.santri = this.memory.santri.filter((s) => s.id !== id);
      this.memory.setoran = this.memory.setoran.filter((st) => st.santriId !== id);
      this.saveLocal();
      return this.memory.santri.length < before;
    }
    const res = await this.pool.query('DELETE FROM santri WHERE id = $1', [id]);
    return (res.rowCount ?? 0) > 0;
  }

  // --- Setoran ---

  private hydrateSetoran(
    rows: DbSetoran[],
    santri: DbSantri[],
    halaqah: DbHalaqah[],
    pengajar: DbPengajar[]
  ): Setoran[] {
    const santriMap = new Map(santri.map((s) => [s.id, s]));
    const halaqahMap = new Map(halaqah.map((h) => [h.id, h]));
    const pengajarMap = new Map(pengajar.map((p) => [p.id, p]));
    return rows
      .map((r) => {
        const s = santriMap.get(r.santriId);
        const h = s?.halaqahId ? halaqahMap.get(s.halaqahId) : undefined;
        const pId = r.pengajarId ?? h?.pengajarId ?? null;
        const p = pId ? pengajarMap.get(pId) : undefined;
        return {
          ...r,
          santriNis: s?.nis ?? '-',
          santriNama: s?.namaLengkap ?? 'Santri Terhapus',
          santriKelas: s?.kelas ?? '-',
          santriJenjang: s?.jenjang ?? '-',
          halaqahId: h?.id ?? null,
          halaqahNama: h?.nama ?? null,
          pengajarId: pId,
          pengajarNama: p?.namaLengkap ?? null,
        };
      })
      .sort((a, b) => (a.tanggal === b.tanggal ? b.id - a.id : b.tanggal.localeCompare(a.tanggal)));
  }

  async listSetoran(filters?: {
    startDate?: string;
    endDate?: string;
    santriId?: number;
    jenisSetoran?: JenisSetoran;
    nilai?: NilaiHafalan;
    kelas?: string;
    pengajarId?: number;
    search?: string;
  }): Promise<Setoran[]> {
    const { setoran, santri, halaqah, pengajar } = await this.queryAllRows();
    let list = this.hydrateSetoran(setoran, santri, halaqah, pengajar);
    if (filters?.startDate) list = list.filter((x) => x.tanggal >= filters.startDate!);
    if (filters?.endDate) list = list.filter((x) => x.tanggal <= filters.endDate!);
    if (filters?.santriId) list = list.filter((x) => x.santriId === filters.santriId);
    if (filters?.jenisSetoran) list = list.filter((x) => x.jenisSetoran === filters.jenisSetoran);
    if (filters?.nilai) list = list.filter((x) => x.nilai === filters.nilai);
    if (filters?.kelas) list = list.filter((x) => x.santriKelas === filters.kelas);
    if (filters?.pengajarId) list = list.filter((x) => x.pengajarId === filters.pengajarId);
    if (filters?.search) {
      const q = filters.search.toLowerCase();
      list = list.filter(
        (x) =>
          x.santriNama.toLowerCase().includes(q) ||
          x.santriNis.toLowerCase().includes(q) ||
          x.namaSurah.toLowerCase().includes(q) ||
          x.catatan.toLowerCase().includes(q)
      );
    }
    return list;
  }

  async createSetoran(input: Omit<DbSetoran, 'id' | 'createdAt'>): Promise<Setoran> {
    await this.ensureInitialized();
    if (!this.usePostgres || !this.pool) {
      const st: DbSetoran = { ...input, id: this.memory.nextIds.setoran++, createdAt: new Date().toISOString() };
      this.memory.setoran.push(st);
      this.saveLocal();
      return this.hydrateSetoran([st], this.memory.santri, this.memory.halaqah, this.memory.pengajar)[0];
    }
    const res = await this.pool.query(
      `INSERT INTO setoran (tanggal, santri_id, pengajar_id, jenis_setoran, nama_surah, ayat_awal, ayat_akhir, juz, halaman, nilai, catatan, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING id`,
      [
        input.tanggal,
        input.santriId,
        input.pengajarId,
        input.jenisSetoran,
        input.namaSurah,
        input.ayatAwal,
        input.ayatAkhir,
        input.juz,
        input.halaman,
        input.nilai,
        input.catatan,
        input.createdBy,
      ]
    );
    const id = res.rows[0].id as number;
    const list = await this.listSetoran();
    return list.find((x) => x.id === id)!;
  }

  async updateSetoran(id: number, input: Partial<Omit<DbSetoran, 'id' | 'createdAt' | 'createdBy'>>): Promise<Setoran | null> {
    await this.ensureInitialized();
    if (!this.usePostgres || !this.pool) {
      const idx = this.memory.setoran.findIndex((s) => s.id === id);
      if (idx === -1) return null;
      const updated: DbSetoran = { ...this.memory.setoran[idx], ...input };
      this.memory.setoran[idx] = updated;
      this.saveLocal();
      return this.hydrateSetoran([updated], this.memory.santri, this.memory.halaqah, this.memory.pengajar)[0];
    }
    const existing = await this.pool.query('SELECT * FROM setoran WHERE id = $1', [id]);
    if (existing.rows.length === 0) return null;
    const cur = existing.rows[0];
    await this.pool.query(
      `UPDATE setoran SET tanggal=$1, santri_id=$2, pengajar_id=$3, jenis_setoran=$4, nama_surah=$5, ayat_awal=$6, ayat_akhir=$7, juz=$8, halaman=$9, nilai=$10, catatan=$11
       WHERE id=$12`,
      [
        input.tanggal ?? String(cur.tanggal).slice(0, 10),
        input.santriId ?? cur.santri_id,
        input.pengajarId !== undefined ? input.pengajarId : cur.pengajar_id,
        input.jenisSetoran ?? cur.jenis_setoran,
        input.namaSurah ?? cur.nama_surah,
        input.ayatAwal ?? cur.ayat_awal,
        input.ayatAkhir ?? cur.ayat_akhir,
        input.juz ?? cur.juz,
        input.halaman ?? cur.halaman,
        input.nilai ?? cur.nilai,
        input.catatan ?? cur.catatan,
        id,
      ]
    );
    const list = await this.listSetoran();
    return list.find((x) => x.id === id) ?? null;
  }

  async deleteSetoran(id: number): Promise<boolean> {
    await this.ensureInitialized();
    if (!this.usePostgres || !this.pool) {
      const before = this.memory.setoran.length;
      this.memory.setoran = this.memory.setoran.filter((s) => s.id !== id);
      this.saveLocal();
      return this.memory.setoran.length < before;
    }
    const res = await this.pool.query('DELETE FROM setoran WHERE id = $1', [id]);
    return (res.rowCount ?? 0) > 0;
  }

  // --- Target Hafalan ---

  async listTargets(): Promise<TargetHafalan[]> {
    const { target } = await this.queryAllRows();
    return [...target].sort((a, b) => (a.tahun === b.tahun ? b.bulan - a.bulan : b.tahun - a.tahun));
  }

  async createTarget(input: Omit<DbTarget, 'id' | 'createdAt'>): Promise<TargetHafalan> {
    await this.ensureInitialized();
    if (!this.usePostgres || !this.pool) {
      const t: DbTarget = { ...input, id: this.memory.nextIds.target++, createdAt: new Date().toISOString() };
      this.memory.target.push(t);
      this.saveLocal();
      return t;
    }
    const res = await this.pool.query(
      `INSERT INTO target_hafalan (bulan, tahun, scope_type, scope_value, target_juz, target_halaman, keterangan, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, bulan, tahun, scope_type, scope_value, target_juz::float8, target_halaman::float8, keterangan, created_by, created_at`,
      [
        input.bulan,
        input.tahun,
        input.scopeType,
        input.scopeValue,
        input.targetJuz,
        input.targetHalaman,
        input.keterangan,
        input.createdBy,
      ]
    );
    const r = res.rows[0];
    return {
      id: r.id,
      bulan: Number(r.bulan),
      tahun: Number(r.tahun),
      scopeType: r.scope_type,
      scopeValue: r.scope_value,
      targetJuz: Number(r.target_juz),
      targetHalaman: Number(r.target_halaman),
      keterangan: r.keterangan ?? '',
      createdBy: r.created_by,
      createdAt: new Date(r.created_at).toISOString(),
    };
  }

  async updateTarget(id: number, input: Partial<Omit<DbTarget, 'id' | 'createdAt' | 'createdBy'>>): Promise<TargetHafalan | null> {
    await this.ensureInitialized();
    if (!this.usePostgres || !this.pool) {
      const idx = this.memory.target.findIndex((t) => t.id === id);
      if (idx === -1) return null;
      const updated: DbTarget = { ...this.memory.target[idx], ...input };
      this.memory.target[idx] = updated;
      this.saveLocal();
      return updated;
    }
    const existing = await this.pool.query('SELECT * FROM target_hafalan WHERE id = $1', [id]);
    if (existing.rows.length === 0) return null;
    const cur = existing.rows[0];
    const res = await this.pool.query(
      `UPDATE target_hafalan SET bulan=$1, tahun=$2, scope_type=$3, scope_value=$4, target_juz=$5, target_halaman=$6, keterangan=$7
       WHERE id=$8
       RETURNING id, bulan, tahun, scope_type, scope_value, target_juz::float8, target_halaman::float8, keterangan, created_by, created_at`,
      [
        input.bulan ?? cur.bulan,
        input.tahun ?? cur.tahun,
        input.scopeType ?? cur.scope_type,
        input.scopeValue ?? cur.scope_value,
        input.targetJuz ?? cur.target_juz,
        input.targetHalaman ?? cur.target_halaman,
        input.keterangan ?? cur.keterangan,
        id,
      ]
    );
    const r = res.rows[0];
    return {
      id: r.id,
      bulan: Number(r.bulan),
      tahun: Number(r.tahun),
      scopeType: r.scope_type,
      scopeValue: r.scope_value,
      targetJuz: Number(r.target_juz),
      targetHalaman: Number(r.target_halaman),
      keterangan: r.keterangan ?? '',
      createdBy: r.created_by,
      createdAt: new Date(r.created_at).toISOString(),
    };
  }

  async deleteTarget(id: number): Promise<boolean> {
    await this.ensureInitialized();
    if (!this.usePostgres || !this.pool) {
      const before = this.memory.target.length;
      this.memory.target = this.memory.target.filter((t) => t.id !== id);
      this.saveLocal();
      return this.memory.target.length < before;
    }
    const res = await this.pool.query('DELETE FROM target_hafalan WHERE id = $1', [id]);
    return (res.rowCount ?? 0) > 0;
  }

  // --- Monitoring & Dashboard ---

  private resolveTargetForSantri(
    santri: Santri,
    targets: DbTarget[],
    bulan: number,
    tahun: number
  ): { targetHalaman: number; targetJuz: number } {
    const periodTargets = targets.filter((t) => t.bulan === bulan && t.tahun === tahun);
    const priorities: TargetScopeType[] = ['santri', 'halaqah', 'kelas', 'jenjang', 'semua'];
    for (const scope of priorities) {
      const match = periodTargets.find((t) => {
        if (t.scopeType !== scope) return false;
        if (scope === 'semua') return true;
        if (scope === 'santri') return t.scopeValue === String(santri.id) || t.scopeValue === santri.nis || t.scopeValue === santri.namaLengkap;
        if (scope === 'halaqah') return t.scopeValue === String(santri.halaqahId) || t.scopeValue === santri.halaqahNama;
        if (scope === 'kelas') return t.scopeValue.toLowerCase() === santri.kelas.toLowerCase();
        if (scope === 'jenjang') return t.scopeValue.toLowerCase() === santri.jenjang.toLowerCase();
        return false;
      });
      if (match) {
        return {
          targetHalaman: Number(match.targetHalaman) || Math.round(Number(match.targetJuz) * 20 * 100) / 100,
          targetJuz: Number(match.targetJuz) || Math.round((Number(match.targetHalaman) / 20) * 100) / 100,
        };
      }
    }
    return { targetHalaman: 5, targetJuz: 0.25 };
  }

  async getMonitoring(bulan: number, tahun: number, pengajarFilter?: number): Promise<SantriMonitoring[]> {
    const { santri, halaqah, pengajar, setoran, target } = await this.queryAllRows();
    const halaqahMap = new Map(halaqah.map((h) => [h.id, h]));
    const pengajarMap = new Map(pengajar.map((p) => [p.id, p]));
    const hydratedSetoran = this.hydrateSetoran(setoran, santri, halaqah, pengajar);

    const monthPrefix = `${tahun}-${String(bulan).padStart(2, '0')}`;
    const prevDate = new Date(tahun, bulan - 2, 1);
    const prevPrefix = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

    const santriHydrated: Santri[] = santri.map((s) => {
      const h = s.halaqahId ? halaqahMap.get(s.halaqahId) : undefined;
      const p = h?.pengajarId ? pengajarMap.get(h.pengajarId) : undefined;
      return {
        ...s,
        halaqahNama: h?.nama ?? null,
        pengajarId: p?.id ?? null,
        pengajarNama: p?.namaLengkap ?? null,
      };
    });

    const filteredSantri = pengajarFilter
      ? santriHydrated.filter((s) => s.pengajarId === pengajarFilter)
      : santriHydrated;

    return filteredSantri.map((s) => {
      const entries = hydratedSetoran.filter((st) => st.santriId === s.id);
      const totalHalamanBaru = entries
        .filter((e) => e.jenisSetoran === 'hafalan_baru')
        .reduce((sum, e) => sum + e.halaman, 0);
      const totalHalamanMurojaah = entries
        .filter((e) => e.jenisSetoran === 'murojaah')
        .reduce((sum, e) => sum + e.halaman, 0);
      const juzSet = Array.from(new Set(entries.map((e) => e.juz))).sort((a, b) => a - b);

      const monthEntries = entries.filter((e) => e.tanggal.startsWith(monthPrefix));
      const bulanHalamanBaru = monthEntries
        .filter((e) => e.jenisSetoran === 'hafalan_baru')
        .reduce((sum, e) => sum + e.halaman, 0);
      const bulanHalamanMurojaah = monthEntries
        .filter((e) => e.jenisSetoran === 'murojaah')
        .reduce((sum, e) => sum + e.halaman, 0);

      const prevBulanHalamanBaru = entries
        .filter((e) => e.tanggal.startsWith(prevPrefix) && e.jenisSetoran === 'hafalan_baru')
        .reduce((sum, e) => sum + e.halaman, 0);

      const { targetHalaman, targetJuz } = this.resolveTargetForSantri(s, target, bulan, tahun);
      const persentase = targetHalaman > 0 ? Math.min(200, Math.round((bulanHalamanBaru / targetHalaman) * 100)) : 100;

      const latest = entries[0] ?? null;
      let statusPerkembangan: SantriMonitoring['statusPerkembangan'] = 'stabil';
      if (monthEntries.length === 0) {
        statusPerkembangan = 'belum_setor';
      } else if (prevBulanHalamanBaru > 0 && bulanHalamanBaru < prevBulanHalamanBaru * 0.7) {
        statusPerkembangan = 'menurun';
      } else if (persentase >= 100 || bulanHalamanBaru > prevBulanHalamanBaru) {
        statusPerkembangan = 'aktif';
      }

      return {
        santriId: s.id,
        nis: s.nis,
        namaLengkap: s.namaLengkap,
        kelas: s.kelas,
        jenjang: s.jenjang,
        halaqahId: s.halaqahId,
        halaqahNama: s.halaqahNama ?? '-',
        pengajarId: s.pengajarId,
        pengajarNama: s.pengajarNama ?? '-',
        totalSetoran: entries.length,
        totalHalamanBaru: Math.round(totalHalamanBaru * 100) / 100,
        totalHalamanMurojaah: Math.round(totalHalamanMurojaah * 100) / 100,
        totalJuzTercakup: juzSet.length,
        juzTerdaftar: juzSet,
        bulanHalamanBaru: Math.round(bulanHalamanBaru * 100) / 100,
        bulanHalamanMurojaah: Math.round(bulanHalamanMurojaah * 100) / 100,
        bulanSetoranCount: monthEntries.length,
        prevBulanHalamanBaru: Math.round(prevBulanHalamanBaru * 100) / 100,
        targetBulanHalaman: targetHalaman,
        targetBulanJuz: targetJuz,
        persentaseTarget: persentase,
        tercapai: bulanHalamanBaru >= targetHalaman,
        setoranTerakhir: latest?.tanggal ?? null,
        nilaiTerakhir: latest?.nilai ?? null,
        statusPerkembangan,
      };
    });
  }

  async getDashboard(bulan: number, tahun: number): Promise<DashboardData> {
    const { pengajar, halaqah, santri, setoran } = await this.queryAllRows();
    const monitoring = await this.getMonitoring(bulan, tahun);
    const hydratedSetoran = this.hydrateSetoran(setoran, santri, halaqah, pengajar);

    const monthPrefix = `${tahun}-${String(bulan).padStart(2, '0')}`;
    const monthSetoran = hydratedSetoran.filter((st) => st.tanggal.startsWith(monthPrefix));
    const baruMonth = monthSetoran.filter((st) => st.jenisSetoran === 'hafalan_baru');
    const murojaahMonth = monthSetoran.filter((st) => st.jenisSetoran === 'murojaah');

    const totalHalamanBaruBulan = Math.round(baruMonth.reduce((a, b) => a + b.halaman, 0) * 100) / 100;
    const totalHalamanMurojaahBulan = Math.round(murojaahMonth.reduce((a, b) => a + b.halaman, 0) * 100) / 100;

    const avgPct =
      monitoring.length > 0
        ? Math.round(monitoring.reduce((acc, m) => acc + Math.min(100, m.persentaseTarget), 0) / monitoring.length)
        : 0;

    const belumTarget = monitoring
      .filter((m) => !m.tercapai)
      .sort((a, b) => a.persentaseTarget - b.persentaseTarget);

    // 14-day daily chart
    const grafikHarian: DashboardData['grafikHarian'] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const dayRows = hydratedSetoran.filter((s) => s.tanggal === iso);
      grafikHarian.push({
        tanggal: iso,
        label: `${d.getDate()} ${NAMA_BULAN[d.getMonth()].slice(0, 3)}`,
        hafalanBaru: Math.round(
          dayRows.filter((x) => x.jenisSetoran === 'hafalan_baru').reduce((a, b) => a + b.halaman, 0) * 100
        ) / 100,
        murojaah: Math.round(
          dayRows.filter((x) => x.jenisSetoran === 'murojaah').reduce((a, b) => a + b.halaman, 0) * 100
        ) / 100,
      });
    }

    // 6-month trend chart ending at selected period
    const grafikBulanan: DashboardData['grafikBulanan'] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(tahun, bulan - 1 - i, 1);
      const prefix = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const mRows = hydratedSetoran.filter((s) => s.tanggal.startsWith(prefix));
      grafikBulanan.push({
        bulan: `${NAMA_BULAN[d.getMonth()].slice(0, 3)} ${String(d.getFullYear()).slice(2)}`,
        hafalanBaru: Math.round(
          mRows.filter((x) => x.jenisSetoran === 'hafalan_baru').reduce((a, b) => a + b.halaman, 0) * 100
        ) / 100,
        murojaah: Math.round(
          mRows.filter((x) => x.jenisSetoran === 'murojaah').reduce((a, b) => a + b.halaman, 0) * 100
        ) / 100,
      });
    }

    const nilaiOrder: NilaiHafalan[] = ['Mumtaz', 'Jayyid Jiddan', 'Jayyid', 'Perlu Perbaikan'];
    const distribusiNilai = nilaiOrder.map((nilai) => ({
      nilai,
      jumlah: monthSetoran.filter((s) => s.nilai === nilai).length,
    }));

    return {
      bulan,
      tahun,
      kpi: {
        totalSantri: santri.length,
        santriAktif: santri.filter((s) => s.status === 'aktif').length,
        totalPengajar: pengajar.filter((p) => p.status === 'aktif').length,
        totalHalaqah: halaqah.length,
        totalSetoranBaruBulan: baruMonth.length,
        totalMurojaahBulan: murojaahMonth.length,
        totalHalamanBaruBulan,
        totalHalamanMurojaahBulan,
        rataRataPencapaian: avgPct,
        jumlahBelumTarget: belumTarget.length,
      },
      grafikHarian,
      grafikBulanan,
      distribusiNilai,
      belumTarget: belumTarget.slice(0, 8),
      setoranTerbaru: hydratedSetoran.slice(0, 8),
    };
  }

  // --- Reports ---

  async buildReport(filter: ReportFilter): Promise<{
    title: string;
    subtitle: string;
    columns: Array<{ key: string; header: string; width: number }>;
    rows: Array<Record<string, string | number>>;
    summary: Array<{ label: string; value: string }>;
  }> {
    const now = new Date();
    const bulan = filter.bulan ?? now.getMonth() + 1;
    const tahun = filter.tahun ?? now.getFullYear();
    const santriIdNum = filter.santriId ? Number(filter.santriId) : undefined;
    const pengajarIdNum = filter.pengajarId ? Number(filter.pengajarId) : undefined;

    const filterParts: string[] = [];
    if (filter.startDate || filter.endDate) {
      filterParts.push(`Rentang: ${filter.startDate || 'Awal'} s.d. ${filter.endDate || 'Akhir'}`);
    }
    if (filter.kelas) filterParts.push(`Kelas: ${filter.kelas}`);
    const subtitle = filterParts.length > 0 ? filterParts.join(' · ') : `Periode: ${NAMA_BULAN[bulan - 1]} ${tahun}`;

    if (filter.type === 'setoran') {
      const setoran = await this.listSetoran({
        startDate: filter.startDate,
        endDate: filter.endDate,
        santriId: santriIdNum,
        kelas: filter.kelas || undefined,
        pengajarId: pengajarIdNum,
      });
      const totalBaru = setoran.filter((s) => s.jenisSetoran === 'hafalan_baru').reduce((a, b) => a + b.halaman, 0);
      const totalMurojaah = setoran.filter((s) => s.jenisSetoran === 'murojaah').reduce((a, b) => a + b.halaman, 0);
      return {
        title: 'Laporan Hafalan Baru dan Murojaah',
        subtitle,
        columns: [
          { key: 'tanggal', header: 'Tanggal', width: 14 },
          { key: 'nis', header: 'NIS', width: 12 },
          { key: 'santri', header: 'Nama Santri', width: 24 },
          { key: 'kelas', header: 'Kelas', width: 12 },
          { key: 'halaqah', header: 'Halaqah', width: 18 },
          { key: 'jenis', header: 'Jenis', width: 14 },
          { key: 'surah', header: 'Surah / Ayat', width: 20 },
          { key: 'juz', header: 'Juz', width: 7 },
          { key: 'halaman', header: 'Halaman', width: 10 },
          { key: 'nilai', header: 'Nilai', width: 16 },
          { key: 'pengajar', header: 'Pengajar', width: 20 },
        ],
        rows: setoran.map((s) => ({
          tanggal: s.tanggal,
          nis: s.santriNis,
          santri: s.santriNama,
          kelas: s.santriKelas,
          halaqah: s.halaqahNama ?? '-',
          jenis: s.jenisSetoran === 'hafalan_baru' ? 'Hafalan Baru' : 'Murojaah',
          surah: `${s.namaSurah} (${s.ayatAwal}-${s.ayatAkhir})`,
          juz: s.juz,
          halaman: s.halaman,
          nilai: s.nilai,
          pengajar: s.pengajarNama ?? '-',
        })),
        summary: [
          { label: 'Total Setoran', value: `${setoran.length} kali` },
          { label: 'Halaman Baru', value: `${Math.round(totalBaru * 100) / 100} hlm` },
          { label: 'Halaman Murojaah', value: `${Math.round(totalMurojaah * 100) / 100} hlm` },
        ],
      };
    }

    if (filter.type === 'halaqah') {
      const halaqahList = await this.listHalaqah();
      const setoran = await this.listSetoran({
        startDate: filter.startDate,
        endDate: filter.endDate,
        kelas: filter.kelas || undefined,
        pengajarId: pengajarIdNum,
      });
      const filteredHalaqah = pengajarIdNum
        ? halaqahList.filter((h) => h.pengajarId === pengajarIdNum)
        : halaqahList;

      return {
        title: 'Laporan Setoran Berdasarkan Kelompok Halaqah',
        subtitle,
        columns: [
          { key: 'halaqah', header: 'Nama Halaqah', width: 22 },
          { key: 'jenjang', header: 'Jenjang', width: 12 },
          { key: 'pengajar', header: 'Penanggung Jawab', width: 24 },
          { key: 'santri', header: 'Jml Santri', width: 12 },
          { key: 'setoranBaru', header: 'Setoran Baru', width: 13 },
          { key: 'halBaru', header: 'Hlm Baru', width: 12 },
          { key: 'murojaah', header: 'Murojaah', width: 12 },
          { key: 'halMurojaah', header: 'Hlm Murojaah', width: 13 },
        ],
        rows: filteredHalaqah.map((h) => {
          const rows = setoran.filter((s) => s.halaqahId === h.id);
          const baru = rows.filter((s) => s.jenisSetoran === 'hafalan_baru');
          const mur = rows.filter((s) => s.jenisSetoran === 'murojaah');
          return {
            halaqah: h.nama,
            jenjang: h.jenjang,
            pengajar: h.pengajarNama ?? '-',
            santri: h.jumlahSantri ?? 0,
            setoranBaru: baru.length,
            halBaru: Math.round(baru.reduce((a, b) => a + b.halaman, 0) * 100) / 100,
            murojaah: mur.length,
            halMurojaah: Math.round(mur.reduce((a, b) => a + b.halaman, 0) * 100) / 100,
          };
        }),
        summary: [
          { label: 'Total Halaqah', value: `${filteredHalaqah.length} kelompok` },
          { label: 'Total Setoran', value: `${setoran.length} kali` },
        ],
      };
    }

    let monitoring = await this.getMonitoring(bulan, tahun, pengajarIdNum);
    if (santriIdNum) monitoring = monitoring.filter((m) => m.santriId === santriIdNum);
    if (filter.kelas) monitoring = monitoring.filter((m) => m.kelas === filter.kelas);

    if (filter.type === 'target') {
      const tercapaiCount = monitoring.filter((m) => m.tercapai).length;
      return {
        title: 'Rekap Pencapaian Target Bulanan',
        subtitle: `Periode: ${NAMA_BULAN[bulan - 1]} ${tahun}${filter.kelas ? ` · Kelas: ${filter.kelas}` : ''}`,
        columns: [
          { key: 'nis', header: 'NIS', width: 12 },
          { key: 'santri', header: 'Nama Santri', width: 24 },
          { key: 'kelas', header: 'Kelas', width: 12 },
          { key: 'halaqah', header: 'Halaqah', width: 18 },
          { key: 'targetHlm', header: 'Target (Hlm)', width: 13 },
          { key: 'capaianHlm', header: 'Capaian Baru', width: 14 },
          { key: 'murojaahHlm', header: 'Murojaah', width: 12 },
          { key: 'persen', header: 'Persentase', width: 12 },
          { key: 'status', header: 'Status', width: 16 },
        ],
        rows: monitoring.map((m) => ({
          nis: m.nis,
          santri: m.namaLengkap,
          kelas: m.kelas,
          halaqah: m.halaqahNama,
          targetHlm: m.targetBulanHalaman,
          capaianHlm: m.bulanHalamanBaru,
          murojaahHlm: m.bulanHalamanMurojaah,
          persen: `${m.persentaseTarget}%`,
          status: m.tercapai ? 'Tercapai' : 'Belum Tercapai',
        })),
        summary: [
          { label: 'Total Santri', value: `${monitoring.length} santri` },
          { label: 'Tercapai', value: `${tercapaiCount} santri` },
          { label: 'Belum Tercapai', value: `${monitoring.length - tercapaiCount} santri` },
        ],
      };
    }

    // Default: Laporan perkembangan per santri
    return {
      title: 'Laporan Perkembangan Hafalan Per Santri',
      subtitle,
      columns: [
        { key: 'nis', header: 'NIS', width: 12 },
        { key: 'santri', header: 'Nama Santri', width: 24 },
        { key: 'kelas', header: 'Kelas / Jenjang', width: 16 },
        { key: 'halaqah', header: 'Halaqah', width: 18 },
        { key: 'totalJuz', header: 'Juz Tercakup', width: 12 },
        { key: 'totalBaru', header: 'Total Hlm Baru', width: 14 },
        { key: 'totalMur', header: 'Total Murojaah', width: 14 },
        { key: 'terakhir', header: 'Setoran Terakhir', width: 15 },
        { key: 'nilai', header: 'Nilai Terakhir', width: 16 },
      ],
      rows: monitoring.map((m) => ({
        nis: m.nis,
        santri: m.namaLengkap,
        kelas: `${m.kelas} / ${m.jenjang}`,
        halaqah: m.halaqahNama,
        totalJuz: m.totalJuzTercakup,
        totalBaru: m.totalHalamanBaru,
        totalMur: m.totalHalamanMurojaah,
        terakhir: m.setoranTerakhir ?? '-',
        nilai: m.nilaiTerakhir ?? '-',
      })),
      summary: [
        { label: 'Total Santri', value: `${monitoring.length} santri` },
        {
          label: 'Total Hlm Baru',
          value: `${Math.round(monitoring.reduce((a, b) => a + b.totalHalamanBaru, 0) * 100) / 100} hlm`,
        },
      ],
    };
  }
}

export const store = new TahfidzStore();
