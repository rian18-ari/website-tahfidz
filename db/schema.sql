-- Skema Database PostgreSQL (Neon Database)
-- Sistem Informasi Tahfidz Pesantren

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
