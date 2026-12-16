export const ROLES = {
  ADMIN: "ADMIN",
  KEPALA_SEKOLAH: "KEPALA_SEKOLAH",
  KOORDINATOR_EKSKUL: "KOORDINATOR_EKSKUL",
  GURU_MAPEL: "GURU_MAPEL",
  WALI_KELAS: "WALI_KELAS",
  GURU_WALI: "GURU_WALI",
  GURU_BK: "GURU_BK",
  PELATIH_EKSKUL: "PELATIH_EKSKUL",
  PETUGAS_TATIB: "PETUGAS_TATIB",
  SISWA: "SISWA",
} as const;

export type RoleType = (typeof ROLES)[keyof typeof ROLES];

export const ROLE_LABELS: Record<string, string> = {
  ADMIN: "Administrator",
  KEPALA_SEKOLAH: "Kepala Sekolah",
  KOORDINATOR_EKSKUL: "Koordinator Ekskul",
  GURU_MAPEL: "Guru Mata Pelajaran",
  WALI_KELAS: "Wali Kelas",
  GURU_WALI: "Guru Wali (7 Kebiasaan)",
  GURU_BK: "Guru BK",
  PELATIH_EKSKUL: "Pelatih Ekstrakurikuler",
  PETUGAS_TATIB: "Petugas Tata Tertib",
  SISWA: "Siswa & Orang Tua",
};

export const ROLE_HOME_PATH: Record<string, string> = {
  ADMIN: "/admin",
  KEPALA_SEKOLAH: "/kepsek",
  KOORDINATOR_EKSKUL: "/koordinator",
  GURU_MAPEL: "/guru",
  WALI_KELAS: "/walikelas",
  GURU_WALI: "/guru-wali",
  GURU_BK: "/bk",
  PELATIH_EKSKUL: "/pelatih",
  PETUGAS_TATIB: "/tatib",
  SISWA: "/siswa",
};

export const HABIT_7_ITEMS = [
  { key: "bangunPagi", label: "1. Bangun Pagi", desc: "Bangun tepat waktu sebelum subuh / pagi hari" },
  { key: "beribadah", label: "2. Beribadah", desc: "Menjalankan ibadah sesuai keyakinan dengan tertib" },
  { key: "berolahraga", label: "3. Berolahraga", desc: "Aktivitas fisik atau olahraga minimal 15-30 menit" },
  { key: "makanSehat", label: "4. Makan Sehat & Bergizi", desc: "Konsumsi makanan bergizi seimbang dan air putih" },
  { key: "gemarBelajar", label: "5. Gemar Belajar", desc: "Membaca buku, mengulang pelajaran, atau belajar mandiri" },
  { key: "bermasyarakat", label: "6. Bermasyarakat", desc: "Membantu orang tua, sopan santun, & peduli lingkungan" },
  { key: "tidurCepat", label: "7. Tidur Cepat", desc: "Istirahat malam tepat waktu agar segar esok hari" },
] as const;

export const JP_OPTIONS = [
  "JP 1-2",
  "JP 3-4",
  "JP 5-6",
  "JP 7-8",
  "JP 9-10",
  "JP 1",
  "JP 2",
  "JP 3",
  "JP 4",
  "JP 5",
  "JP 6",
  "JP 7",
  "JP 8",
  "JP 9",
  "JP 10",
];

export function getPredicate(score: number): string {
  if (score >= 90) return "Sangat Baik";
  if (score >= 75) return "Baik";
  if (score >= 61) return "Cukup";
  return "Perlu Bimbingan";
}

export function getEkskulPredicateSuggestion(pct: number): string {
  if (pct >= 90) return "Sangat Baik";
  if (pct >= 75) return "Baik";
  return "Cukup";
}

/**
 * Rubrik 4 Interval KKTP sesuai Panduan Pembelajaran & Asesmen Kurikulum Merdeka (Kemendikdasmen).
 */
export const MINISTRY_RUBRIC_LEVELS = [
  {
    code: "SB",
    predicate: "Sangat Baik",
    rangeLabel: "90–100",
    suggestedScore: 93,
    description: "Sudah mencapai ketuntasan, menguasai materi secara mendalam dan layak pengayaan.",
  },
  {
    code: "B",
    predicate: "Baik",
    rangeLabel: "75–89",
    suggestedScore: 82,
    description: "Sudah mencapai ketuntasan, menguasai kompetensi dengan baik.",
  },
  {
    code: "C",
    predicate: "Cukup",
    rangeLabel: "61–74",
    suggestedScore: 68,
    description: "Belum mencapai ketuntasan, memerlukan remedial pada bagian tertentu.",
  },
  {
    code: "PB",
    predicate: "Perlu Bimbingan",
    rangeLabel: "0–60",
    suggestedScore: 55,
    description: "Belum mencapai ketuntasan, memerlukan bimbingan menyeluruh pada konsep dasar.",
  },
] as const;

export function getMinistryRubricByScore(score: number) {
  if (score >= 90) return MINISTRY_RUBRIC_LEVELS[0];
  if (score >= 75) return MINISTRY_RUBRIC_LEVELS[1];
  if (score >= 61) return MINISTRY_RUBRIC_LEVELS[2];
  return MINISTRY_RUBRIC_LEVELS[3];
}
