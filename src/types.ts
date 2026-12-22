export type UserRole = 'admin' | 'pengajar' | 'musyrif';

export type JenisSetoran = 'hafalan_baru' | 'murojaah';

export type NilaiHafalan = 'Mumtaz' | 'Jayyid Jiddan' | 'Jayyid' | 'Perlu Perbaikan';

export type TargetScopeType = 'semua' | 'jenjang' | 'kelas' | 'halaqah' | 'santri';

export interface AuthUser {
  id: number;
  nama: string;
  email: string;
  role: UserRole;
  pengajarId: number | null;
  pengajarNama: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface Pengajar {
  id: number;
  nip: string;
  namaLengkap: string;
  telepon: string;
  spesialisasi: string;
  status: 'aktif' | 'nonaktif';
  jumlahHalaqah?: number;
  jumlahSantri?: number;
  createdAt: string;
}

export interface Halaqah {
  id: number;
  nama: string;
  jenjang: string;
  ruang: string;
  jadwal: string;
  pengajarId: number | null;
  pengajarNama: string | null;
  jumlahSantri?: number;
  createdAt: string;
}

export interface Santri {
  id: number;
  nis: string;
  namaLengkap: string;
  kelas: string;
  jenjang: string;
  jenisKelamin: 'Laki-laki' | 'Perempuan';
  waliNama: string;
  status: 'aktif' | 'nonaktif';
  halaqahId: number | null;
  halaqahNama: string | null;
  pengajarId: number | null;
  pengajarNama: string | null;
  createdAt: string;
}

export interface Setoran {
  id: number;
  tanggal: string;
  santriId: number;
  santriNis: string;
  santriNama: string;
  santriKelas: string;
  santriJenjang: string;
  halaqahId: number | null;
  halaqahNama: string | null;
  pengajarId: number | null;
  pengajarNama: string | null;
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

export interface TargetHafalan {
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

export interface SantriMonitoring {
  santriId: number;
  nis: string;
  namaLengkap: string;
  kelas: string;
  jenjang: string;
  halaqahId: number | null;
  halaqahNama: string;
  pengajarId: number | null;
  pengajarNama: string;
  totalSetoran: number;
  totalHalamanBaru: number;
  totalHalamanMurojaah: number;
  totalJuzTercakup: number;
  juzTerdaftar: number[];
  bulanHalamanBaru: number;
  bulanHalamanMurojaah: number;
  bulanSetoranCount: number;
  prevBulanHalamanBaru: number;
  targetBulanHalaman: number;
  targetBulanJuz: number;
  persentaseTarget: number;
  tercapai: boolean;
  setoranTerakhir: string | null;
  nilaiTerakhir: NilaiHafalan | null;
  statusPerkembangan: 'aktif' | 'stabil' | 'menurun' | 'belum_setor';
}

export interface DashboardData {
  bulan: number;
  tahun: number;
  kpi: {
    totalSantri: number;
    santriAktif: number;
    totalPengajar: number;
    totalHalaqah: number;
    totalSetoranBaruBulan: number;
    totalMurojaahBulan: number;
    totalHalamanBaruBulan: number;
    totalHalamanMurojaahBulan: number;
    rataRataPencapaian: number;
    jumlahBelumTarget: number;
  };
  grafikHarian: Array<{
    tanggal: string;
    label: string;
    hafalanBaru: number;
    murojaah: number;
  }>;
  grafikBulanan: Array<{
    bulan: string;
    hafalanBaru: number;
    murojaah: number;
  }>;
  distribusiNilai: Array<{
    nilai: NilaiHafalan;
    jumlah: number;
  }>;
  belumTarget: SantriMonitoring[];
  setoranTerbaru: Setoran[];
}

export type ReportType = 'santri' | 'halaqah' | 'setoran' | 'target';

export interface ReportFilter {
  type: ReportType;
  startDate?: string;
  endDate?: string;
  santriId?: string;
  kelas?: string;
  pengajarId?: string;
  bulan?: number;
  tahun?: number;
}
