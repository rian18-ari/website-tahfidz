import type { JenisSetoran, NilaiHafalan } from '../src/types.ts';

function dateDaysAgo(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

function dateInPrevMonth(monthsAgo: number, day: number): string {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - monthsAgo);
  const maxDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, maxDay));
  return d.toISOString().slice(0, 10);
}

export const SAMPLE_PENGAJAR = [
  {
    nip: 'PGJ-001',
    namaLengkap: 'Ustadz Ahmad Fauzi, Lc.',
    telepon: '081234567801',
    spesialisasi: 'Tahfidz 30 Juz & Sanad Qiraat',
    status: 'aktif' as const,
  },
  {
    nip: 'PGJ-002',
    namaLengkap: 'Ustadzah Siti Maryam, S.Pd.I',
    telepon: '081234567802',
    spesialisasi: 'Tahsin & Tahfidz Juz Amma',
    status: 'aktif' as const,
  },
  {
    nip: 'PGJ-003',
    namaLengkap: 'Ustadz Muhammad Ridwan, M.Ag.',
    telepon: '081234567803',
    spesialisasi: 'Murojaah & Mutqin',
    status: 'aktif' as const,
  },
];

export const SAMPLE_HALAQAH = [
  {
    nama: 'Halaqah Abu Bakar',
    jenjang: 'MA',
    ruang: 'Serambi Masjid Timur',
    jadwal: 'Ba’da Subuh & Maghrib',
    pengajarIndex: 0,
  },
  {
    nama: 'Halaqah Khadijah',
    jenjang: 'MTs',
    ruang: 'Ruang Tahfidz Putri 1',
    jadwal: 'Ba’da Subuh & Ashar',
    pengajarIndex: 1,
  },
  {
    nama: 'Halaqah Utsman',
    jenjang: 'Takhassus',
    ruang: 'Pendopo Al-Qur’an',
    jadwal: '05.30 & 16.00 WIB',
    pengajarIndex: 2,
  },
];

export const SAMPLE_SANTRI = [
  {
    nis: '2026001',
    namaLengkap: 'Muhammad Zaky Ramadhan',
    kelas: 'XI-A',
    jenjang: 'MA',
    jenisKelamin: 'Laki-laki' as const,
    waliNama: 'H. Bambang Suryono',
    halaqahIndex: 0,
  },
  {
    nis: '2026002',
    namaLengkap: 'Abdullah Azzam Hakim',
    kelas: 'XI-A',
    jenjang: 'MA',
    jenisKelamin: 'Laki-laki' as const,
    waliNama: 'Drs. Haryanto',
    halaqahIndex: 0,
  },
  {
    nis: '2026003',
    namaLengkap: 'Rayyan Al-Farizi',
    kelas: 'X-B',
    jenjang: 'MA',
    jenisKelamin: 'Laki-laki' as const,
    waliNama: 'Rahmat Hidayat',
    halaqahIndex: 0,
  },
  {
    nis: '2026004',
    namaLengkap: 'Aisyah Nurul Jannah',
    kelas: 'VIII-A',
    jenjang: 'MTs',
    jenisKelamin: 'Perempuan' as const,
    waliNama: 'Nurhadi Pratama',
    halaqahIndex: 1,
  },
  {
    nis: '2026005',
    namaLengkap: 'Fatimah Az-Zahra',
    kelas: 'IX-A',
    jenjang: 'MTs',
    jenisKelamin: 'Perempuan' as const,
    waliNama: 'M. Yusuf Effendi',
    halaqahIndex: 1,
  },
  {
    nis: '2026006',
    namaLengkap: 'Hafshah Karimah',
    kelas: 'VIII-B',
    jenjang: 'MTs',
    jenisKelamin: 'Perempuan' as const,
    waliNama: 'Abdul Karim',
    halaqahIndex: 1,
  },
  {
    nis: '2026007',
    namaLengkap: 'Salman Al-Mubarok',
    kelas: 'Takhassus 2',
    jenjang: 'Takhassus',
    jenisKelamin: 'Laki-laki' as const,
    waliNama: 'KH. Mansyur',
    halaqahIndex: 2,
  },
  {
    nis: '2026008',
    namaLengkap: 'Ibrahim Khalilullah',
    kelas: 'Takhassus 1',
    jenjang: 'Takhassus',
    jenisKelamin: 'Laki-laki' as const,
    waliNama: 'Slamet Riyadi',
    halaqahIndex: 2,
  },
  {
    nis: '2026009',
    namaLengkap: 'Maryam Salsabila',
    kelas: 'IX-B',
    jenjang: 'MTs',
    jenisKelamin: 'Perempuan' as const,
    waliNama: 'Agus Salim',
    halaqahIndex: 1,
  },
  {
    nis: '2026010',
    namaLengkap: 'Bilal Abdurrahman',
    kelas: 'X-A',
    jenjang: 'MA',
    jenisKelamin: 'Laki-laki' as const,
    waliNama: 'Dedi Kurniawan',
    halaqahIndex: 0,
  },
];

export interface SampleSetoranInput {
  tanggal: string;
  santriIndex: number;
  pengajarIndex: number;
  jenisSetoran: JenisSetoran;
  namaSurah: string;
  ayatAwal: number;
  ayatAkhir: number;
  juz: number;
  halaman: number;
  nilai: NilaiHafalan;
  catatan: string;
}

export function buildSampleSetoran(): SampleSetoranInput[] {
  return [
    // Current month entries
    { tanggal: dateDaysAgo(0), santriIndex: 0, pengajarIndex: 0, jenisSetoran: 'hafalan_baru', namaSurah: 'Al-Mulk', ayatAwal: 1, ayatAkhir: 14, juz: 29, halaman: 1.5, nilai: 'Mumtaz', catatan: 'Tajwid dan mad sangat rapi.' },
    { tanggal: dateDaysAgo(0), santriIndex: 6, pengajarIndex: 2, jenisSetoran: 'hafalan_baru', namaSurah: 'Ya-Sin', ayatAwal: 1, ayatAkhir: 27, juz: 22, halaman: 2.0, nilai: 'Mumtaz', catatan: 'Lancar tanpa jeda, siap lanjut.' },
    { tanggal: dateDaysAgo(1), santriIndex: 3, pengajarIndex: 1, jenisSetoran: 'hafalan_baru', namaSurah: "An-Naba'", ayatAwal: 1, ayatAkhir: 20, juz: 30, halaman: 1.5, nilai: 'Jayyid Jiddan', catatan: 'Perbaiki sedikit ghunnah pada ayat 12.' },
    { tanggal: dateDaysAgo(1), santriIndex: 4, pengajarIndex: 1, jenisSetoran: 'murojaah', namaSurah: 'Al-Mutaffifin', ayatAwal: 1, ayatAkhir: 36, juz: 30, halaman: 2.0, nilai: 'Mumtaz', catatan: 'Hafalan mutqin.' },
    { tanggal: dateDaysAgo(1), santriIndex: 1, pengajarIndex: 0, jenisSetoran: 'murojaah', namaSurah: 'Al-Kahf', ayatAwal: 1, ayatAkhir: 31, juz: 15, halaman: 3.0, nilai: 'Jayyid Jiddan', catatan: 'Irama bacaan terjaga baik.' },
    { tanggal: dateDaysAgo(2), santriIndex: 0, pengajarIndex: 0, jenisSetoran: 'murojaah', namaSurah: 'At-Tahrim', ayatAwal: 1, ayatAkhir: 12, juz: 28, halaman: 2.0, nilai: 'Mumtaz', catatan: 'Sangat baik.' },
    { tanggal: dateDaysAgo(2), santriIndex: 7, pengajarIndex: 2, jenisSetoran: 'hafalan_baru', namaSurah: 'Ar-Rahman', ayatAwal: 1, ayatAkhir: 40, juz: 27, halaman: 2.5, nilai: 'Jayyid Jiddan', catatan: 'Ulangi bagian ayat 29-33.' },
    { tanggal: dateDaysAgo(3), santriIndex: 6, pengajarIndex: 2, jenisSetoran: 'hafalan_baru', namaSurah: 'Ya-Sin', ayatAwal: 28, ayatAkhir: 54, juz: 22, halaman: 2.5, nilai: 'Mumtaz', catatan: 'Fashahah dan makhraj sangat mantap.' },
    { tanggal: dateDaysAgo(3), santriIndex: 2, pengajarIndex: 0, jenisSetoran: 'hafalan_baru', namaSurah: 'Al-Qalam', ayatAwal: 1, ayatAkhir: 15, juz: 29, halaman: 1.0, nilai: 'Jayyid', catatan: 'Perlu murojaah lebih rutin sebelum setor.' },
    { tanggal: dateDaysAgo(4), santriIndex: 5, pengajarIndex: 1, jenisSetoran: 'hafalan_baru', namaSurah: 'At-Takwir', ayatAwal: 1, ayatAkhir: 29, juz: 30, halaman: 1.0, nilai: 'Perlu Perbaikan', catatan: 'Masih ada beberapa ayat yang tertukar.' },
    { tanggal: dateDaysAgo(4), santriIndex: 4, pengajarIndex: 1, jenisSetoran: 'hafalan_baru', namaSurah: "An-Nazi'at", ayatAwal: 1, ayatAkhir: 26, juz: 30, halaman: 1.5, nilai: 'Jayyid Jiddan', catatan: 'Sudah lancar, perhatikan waqaf.' },
    { tanggal: dateDaysAgo(5), santriIndex: 1, pengajarIndex: 0, jenisSetoran: 'hafalan_baru', namaSurah: 'Al-Mulk', ayatAwal: 15, ayatAkhir: 30, juz: 29, halaman: 2.0, nilai: 'Mumtaz', catatan: 'Tuntas satu surah dengan sangat baik.' },
    { tanggal: dateDaysAgo(5), santriIndex: 3, pengajarIndex: 1, jenisSetoran: 'murojaah', namaSurah: 'Al-Infitar', ayatAwal: 1, ayatAkhir: 19, juz: 30, halaman: 1.5, nilai: 'Mumtaz', catatan: 'Konsisten.' },
    { tanggal: dateDaysAgo(6), santriIndex: 6, pengajarIndex: 2, jenisSetoran: 'hafalan_baru', namaSurah: 'Ya-Sin', ayatAwal: 55, ayatAkhir: 83, juz: 23, halaman: 2.5, nilai: 'Mumtaz', catatan: 'Surah Ya-Sin tuntas.' },
    { tanggal: dateDaysAgo(7), santriIndex: 0, pengajarIndex: 0, jenisSetoran: 'hafalan_baru', namaSurah: 'Al-Haqqah', ayatAwal: 1, ayatAkhir: 25, juz: 29, halaman: 2.0, nilai: 'Jayyid Jiddan', catatan: 'Pengucapan huruf tebal semakin baik.' },
    { tanggal: dateDaysAgo(8), santriIndex: 7, pengajarIndex: 2, jenisSetoran: 'hafalan_baru', namaSurah: "Al-Waqi'ah", ayatAwal: 1, ayatAkhir: 50, juz: 27, halaman: 2.0, nilai: 'Jayyid Jiddan', catatan: 'Tingkatkan kelancaran akhir ayat.' },
    { tanggal: dateDaysAgo(9), santriIndex: 4, pengajarIndex: 1, jenisSetoran: 'hafalan_baru', namaSurah: "'Abasa", ayatAwal: 1, ayatAkhir: 42, juz: 30, halaman: 2.0, nilai: 'Mumtaz', catatan: 'Bagus sekali.' },
    { tanggal: dateDaysAgo(10), santriIndex: 1, pengajarIndex: 0, jenisSetoran: 'hafalan_baru', namaSurah: 'Al-Qalam', ayatAwal: 16, ayatAkhir: 52, juz: 29, halaman: 2.5, nilai: 'Jayyid Jiddan', catatan: 'Terus jaga ritme hafalan.' },
    { tanggal: dateDaysAgo(11), santriIndex: 0, pengajarIndex: 0, jenisSetoran: 'hafalan_baru', namaSurah: "Al-Ma'arij", ayatAwal: 1, ayatAkhir: 44, juz: 29, halaman: 2.0, nilai: 'Mumtaz', catatan: 'Mutqin.' },
    { tanggal: dateDaysAgo(12), santriIndex: 8, pengajarIndex: 1, jenisSetoran: 'hafalan_baru', namaSurah: 'Al-Buruj', ayatAwal: 1, ayatAkhir: 22, juz: 30, halaman: 1.0, nilai: 'Jayyid', catatan: 'Perbanyak pengulangan di asrama.' },
    { tanggal: dateDaysAgo(13), santriIndex: 3, pengajarIndex: 1, jenisSetoran: 'hafalan_baru', namaSurah: "An-Naba'", ayatAwal: 21, ayatAkhir: 40, juz: 30, halaman: 1.5, nilai: 'Jayyid Jiddan', catatan: 'Lancar.' },

    // Previous 3 months for trend charts & declining-progress detection
    { tanggal: dateInPrevMonth(1, 5), santriIndex: 0, pengajarIndex: 0, jenisSetoran: 'hafalan_baru', namaSurah: 'Al-Jumuah', ayatAwal: 1, ayatAkhir: 11, juz: 28, halaman: 2.5, nilai: 'Mumtaz', catatan: 'Lancar.' },
    { tanggal: dateInPrevMonth(1, 10), santriIndex: 1, pengajarIndex: 0, jenisSetoran: 'hafalan_baru', namaSurah: 'As-Saff', ayatAwal: 1, ayatAkhir: 14, juz: 28, halaman: 3.0, nilai: 'Jayyid Jiddan', catatan: 'Stabil.' },
    { tanggal: dateInPrevMonth(1, 12), santriIndex: 2, pengajarIndex: 0, jenisSetoran: 'hafalan_baru', namaSurah: 'Al-Munafiqun', ayatAwal: 1, ayatAkhir: 11, juz: 28, halaman: 3.5, nilai: 'Jayyid Jiddan', catatan: 'Semangat sangat baik bulan lalu.' },
    { tanggal: dateInPrevMonth(1, 14), santriIndex: 4, pengajarIndex: 1, jenisSetoran: 'murojaah', namaSurah: 'Al-Gasyiyah', ayatAwal: 1, ayatAkhir: 26, juz: 30, halaman: 2.5, nilai: 'Mumtaz', catatan: 'Bagus.' },
    { tanggal: dateInPrevMonth(1, 16), santriIndex: 5, pengajarIndex: 1, jenisSetoran: 'hafalan_baru', namaSurah: 'Al-Insyiqaq', ayatAwal: 1, ayatAkhir: 25, juz: 30, halaman: 3.0, nilai: 'Jayyid', catatan: 'Perlu pendampingan mad.' },
    { tanggal: dateInPrevMonth(1, 18), santriIndex: 6, pengajarIndex: 2, jenisSetoran: 'hafalan_baru', namaSurah: 'Fatir', ayatAwal: 1, ayatAkhir: 45, juz: 22, halaman: 5.0, nilai: 'Mumtaz', catatan: 'Sangat produktif.' },
    { tanggal: dateInPrevMonth(1, 22), santriIndex: 7, pengajarIndex: 2, jenisSetoran: 'murojaah', namaSurah: 'Al-Hadid', ayatAwal: 1, ayatAkhir: 29, juz: 27, halaman: 4.5, nilai: 'Jayyid Jiddan', catatan: 'Mutqin.' },
    { tanggal: dateInPrevMonth(1, 24), santriIndex: 9, pengajarIndex: 0, jenisSetoran: 'hafalan_baru', namaSurah: 'At-Talaq', ayatAwal: 1, ayatAkhir: 12, juz: 28, halaman: 2.5, nilai: 'Jayyid', catatan: 'Perhatikan tempo bacaan.' },

    { tanggal: dateInPrevMonth(2, 6), santriIndex: 0, pengajarIndex: 0, jenisSetoran: 'hafalan_baru', namaSurah: 'Al-Hasyr', ayatAwal: 1, ayatAkhir: 24, juz: 28, halaman: 4.0, nilai: 'Mumtaz', catatan: 'Baik.' },
    { tanggal: dateInPrevMonth(2, 11), santriIndex: 3, pengajarIndex: 1, jenisSetoran: 'murojaah', namaSurah: 'Al-Fajr', ayatAwal: 1, ayatAkhir: 30, juz: 30, halaman: 3.0, nilai: 'Jayyid Jiddan', catatan: 'Baik.' },
    { tanggal: dateInPrevMonth(2, 15), santriIndex: 6, pengajarIndex: 2, jenisSetoran: 'hafalan_baru', namaSurah: "Saba'", ayatAwal: 1, ayatAkhir: 54, juz: 22, halaman: 6.0, nilai: 'Mumtaz', catatan: 'Target tercapai lebih awal.' },
    { tanggal: dateInPrevMonth(2, 19), santriIndex: 1, pengajarIndex: 0, jenisSetoran: 'murojaah', namaSurah: 'Al-Mujadilah', ayatAwal: 1, ayatAkhir: 22, juz: 28, halaman: 3.5, nilai: 'Jayyid Jiddan', catatan: 'Rutin.' },

    { tanggal: dateInPrevMonth(3, 8), santriIndex: 0, pengajarIndex: 0, jenisSetoran: 'hafalan_baru', namaSurah: 'Al-Mumtahanah', ayatAwal: 1, ayatAkhir: 13, juz: 28, halaman: 3.5, nilai: 'Jayyid Jiddan', catatan: 'Lancar.' },
    { tanggal: dateInPrevMonth(3, 14), santriIndex: 4, pengajarIndex: 1, jenisSetoran: 'hafalan_baru', namaSurah: "Al-A'la", ayatAwal: 1, ayatAkhir: 19, juz: 30, halaman: 3.0, nilai: 'Mumtaz', catatan: 'Lancar.' },
    { tanggal: dateInPrevMonth(3, 21), santriIndex: 6, pengajarIndex: 2, jenisSetoran: 'murojaah', namaSurah: 'Al-Ahzab', ayatAwal: 1, ayatAkhir: 73, juz: 21, halaman: 7.0, nilai: 'Mumtaz', catatan: 'Murojaah lancar.' },

    { tanggal: dateInPrevMonth(4, 9), santriIndex: 1, pengajarIndex: 0, jenisSetoran: 'hafalan_baru', namaSurah: 'At-Tagabun', ayatAwal: 1, ayatAkhir: 18, juz: 28, halaman: 3.0, nilai: 'Jayyid', catatan: 'Cukup baik.' },
    { tanggal: dateInPrevMonth(4, 17), santriIndex: 7, pengajarIndex: 2, jenisSetoran: 'hafalan_baru', namaSurah: 'Qaf', ayatAwal: 1, ayatAkhir: 45, juz: 26, halaman: 4.0, nilai: 'Jayyid Jiddan', catatan: 'Baik.' },
    { tanggal: dateInPrevMonth(4, 23), santriIndex: 3, pengajarIndex: 1, jenisSetoran: 'murojaah', namaSurah: 'Asy-Syams', ayatAwal: 1, ayatAkhir: 15, juz: 30, halaman: 2.5, nilai: 'Mumtaz', catatan: 'Bagus.' },
  ];
}
