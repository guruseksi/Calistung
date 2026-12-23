import type { DomainId, GradeLevel, LearningUnit, MasteryStatus } from '../../models/types';

export type KurikulumFase = 'A' | 'B' | 'C';

export interface FaseInfo {
  fase: KurikulumFase;
  label: string;
  gradeRange: string;
}

export type KktpTierId = 'perlu_bimbingan' | 'cukup' | 'baik' | 'sangat_baik';

export interface KktpEvaluation {
  id: KktpTierId;
  interval: string;
  predikat: string;
  rubrik: string;
  tindakLanjut: string;
  /** Hex fill/text tokens matching PPA 2024 calm visual styling (no leading #). */
  excelFill: string;
  excelText: string;
}

/**
 * Acuan 4 interval KKTP sesuai Panduan Pembelajaran dan Asesmen (PPA) Edisi
 * Revisi 2024 (BSKAP Kemendikbudristek / Kemendikdasmen) & Permendikbudristek
 * No. 21 Tahun 2022 tentang Standar Penilaian Pendidikan.
 */
export const KKTP_RUBRIC_LEVELS: readonly KktpEvaluation[] = [
  {
    id: 'perlu_bimbingan',
    interval: '0% – 40%',
    predikat: 'Perlu Bimbingan',
    rubrik: 'Baru Berkembang',
    tindakLanjut: 'Ulangi dari langkah dasar dengan pendampingan intensif dan contoh konkret.',
    excelFill: 'FEE2E2',
    excelText: '991B1B',
  },
  {
    id: 'cukup',
    interval: '41% – 65%',
    predikat: 'Cukup',
    rubrik: 'Layak',
    tindakLanjut: 'Berikan penguatan terarah pada bagian yang masih keliru dengan petunjuk bertahap.',
    excelFill: 'FEF3C7',
    excelText: '92400E',
  },
  {
    id: 'baik',
    interval: '66% – 85%',
    predikat: 'Baik',
    rubrik: 'Cakap',
    tindakLanjut: 'Capaian sudah baik; lanjutkan ke level berikutnya dan jaga ritme ulang berjarak.',
    excelFill: 'EDE9FE',
    excelText: '4C1D95',
  },
  {
    id: 'sangat_baik',
    interval: '86% – 100%',
    predikat: 'Sangat Baik',
    rubrik: 'Mahir',
    tindakLanjut: 'Pertahankan penguasaan melalui pengayaan bacaan/soal kontekstual sehari-hari.',
    excelFill: 'DCFCE7',
    excelText: '166534',
  },
] as const;

export const NATIONAL_STANDARD_REFS = {
  kurikulum: 'Permendikbudristek No. 12 Tahun 2024 (Kurikulum Merdeka)',
  cp: 'Keputusan Kepala BSKAP No. 032/H/KR/2024 (Capaian Pembelajaran PAUD–Dikdasmen)',
  penilaian: 'Permendikbudristek No. 21 Tahun 2022 & PPA Edisi Revisi 2024',
  pembelajaranMendalam: 'Kerangka Pembelajaran Mendalam (Berkesadaran, Bermakna, Menggembirakan)',
  privasi: 'UU No. 27 Tahun 2022 (UU PDP) & PP No. 17 Tahun 2025 (Pelindungan Anak)',
} as const;

export const DOMAIN_SUBJECT_CP: Record<DomainId, { mapel: string; elemen: string; dimensi: string }> = {
  reading: {
    mapel: 'Bahasa Indonesia',
    elemen: 'Menyimak, Membaca dan Memirsa',
    dimensi: 'Komunikasi & Penalaran Kritis',
  },
  writing: {
    mapel: 'Bahasa Indonesia',
    elemen: 'Menulis (Grafomotor hingga Teks)',
    dimensi: 'Kreativitas & Komunikasi',
  },
  numeracy: {
    mapel: 'Matematika',
    elemen: 'Bilangan, Pengukuran, Geometri & Data',
    dimensi: 'Penalaran Kritis & Kemandirian',
  },
};

const UNIT_CP_ELEMENT_MAP: Record<string, string> = {
  'read-a0': 'Menyimak — Kesadaran Fonem & Bunyi',
  'read-a1': 'Membaca & Memirsa — Pengenalan Huruf',
  'read-a2': 'Membaca & Memirsa — Suku Kata Terbuka',
  'read-a3': 'Membaca & Memirsa — Kosakata Sehari-hari',
  'read-a4': 'Membaca & Memirsa — Kalimat Sederhana',
  'read-a5': 'Membaca & Memirsa — Kelancaran Paragraf',
  'read-a6': 'Membaca & Memirsa — Ide Pokok & Detail',
  'read-a7': 'Membaca & Memirsa — Teks Informasi & Jadwal',
  'read-a8': 'Membaca & Memirsa — Fakta dan Opini',
  'read-a9': 'Membaca & Memirsa — Inferensi & Makna Tersirat',
  'read-a10': 'Membaca & Memirsa — Teks Eksplanasi',
  'write-b0': 'Menulis — Kesiapan Grafomotor & Arah Garis',
  'write-b1': 'Menulis — Pembentukan Huruf',
  'write-b2': 'Menulis — Ejaan Suku Kata & Kata',
  'write-b3': 'Menulis — Menyusun Kalimat Utuh',
  'write-b4': 'Menulis — Pesan & Catatan Fungsional',
  'write-b5': 'Menulis — Paragraf Deskripsi',
  'write-b6': 'Menulis — EYD V & Tanda Baca',
  'write-b7': 'Menulis — Teks Prosedur',
  'write-b8': 'Menulis — Ringkasan & Surat Sederhana',
  'num-c0': 'Bilangan — Membilang & Korespondensi 1–1',
  'num-c1': 'Bilangan — Lambang & Urutan Bilangan Cacah',
  'num-c2': 'Bilangan — Penjumlahan & Pengurangan',
  'num-c3': 'Bilangan — Nilai Tempat (Ratusan/Puluhan/Satuan)',
  'num-c4': 'Bilangan — Perkalian & Pembagian',
  'num-c5': 'Bilangan — Pecahan & Desimal',
  'num-c6': 'Pengukuran — Uang Rupiah & Waktu',
  'num-c7': 'Geometri & Pengukuran — Bangun Datar & Luas',
  'num-c8': 'Analisis Data & Peluang — Rasio & Rata-rata',
};

export function getFaseForGrade(grade: GradeLevel = 1): FaseInfo {
  if (grade <= 2) {
    return { fase: 'A', label: 'Fase A', gradeRange: 'Kelas 1–2 SD' };
  }
  if (grade <= 4) {
    return { fase: 'B', label: 'Fase B', gradeRange: 'Kelas 3–4 SD' };
  }
  return { fase: 'C', label: 'Fase C', gradeRange: 'Kelas 5–6 SD' };
}

export function getCpElementForUnit(unit: Pick<LearningUnit, 'id' | 'domain'>): string {
  return UNIT_CP_ELEMENT_MAP[unit.id] ?? DOMAIN_SUBJECT_CP[unit.domain].elemen;
}

export function evaluateKktp(accuracyPercent: number): KktpEvaluation {
  const clamped = Math.min(100, Math.max(0, Math.round(accuracyPercent)));
  if (clamped <= 40) return KKTP_RUBRIC_LEVELS[0];
  if (clamped <= 65) return KKTP_RUBRIC_LEVELS[1];
  if (clamped <= 85) return KKTP_RUBRIC_LEVELS[2];
  return KKTP_RUBRIC_LEVELS[3];
}

export function getKktpForUnit(
  status: MasteryStatus,
  sessionsCompleted: number,
  bestAccuracy: number,
): KktpEvaluation | null {
  if (status === 'not_started' || sessionsCompleted <= 0) return null;
  return evaluateKktp(bestAccuracy);
}

/**
 * Generates concise, non-stigmatizing Indonesian achievement prose aligned with
 * PPA Revisi 2024 reporting conventions.
 */
export function buildDomainAchievementNarrative(params: {
  domain: DomainId;
  mastered: number;
  inProgress: number;
  total: number;
  avgAccuracy: number | null;
}): string {
  const { domain, mastered, inProgress, total, avgAccuracy } = params;
  const domainName =
    domain === 'reading' ? 'membaca' : domain === 'writing' ? 'menulis' : 'berhitung';

  if (mastered === 0 && inProgress === 0) {
    return `Belum ada sesi ${domainName} yang tercatat. Mulai dari Level 1 secara bertahap dan santai.`;
  }
  if (mastered >= total) {
    return `Seluruh ${total} unit ${domainName} telah dikuasai dengan sangat baik. Lanjutkan pengayaan kontekstual secara berkala.`;
  }
  if (avgAccuracy !== null) {
    const kktp = evaluateKktp(avgAccuracy);
    if (kktp.id === 'sangat_baik') {
      return `Menunjukkan penguasaan sangat baik pada ${mastered} dari ${total} unit ${domainName} (rata-rata ${avgAccuracy}%). Siap melanjutkan ke tahap berikutnya.`;
    }
    if (kktp.id === 'baik') {
      return `Berkembang baik pada bidang ${domainName} (${mastered}/${total} unit dikuasai, rata-rata ${avgAccuracy}%). Pertahankan latihan singkat rutin.`;
    }
    if (kktp.id === 'cukup') {
      return `Menunjukkan kemajuan pada ${mastered + inProgress} unit ${domainName} (rata-rata ${avgAccuracy}%). Perlu penguatan bertahap pada bagian yang keliru.`;
    }
    return `Sedang membangun fondasi ${domainName} (${inProgress} unit dilatih, rata-rata ${avgAccuracy}%). Dampingi dengan contoh konkret dan jeda nyaman.`;
  }
  return `Telah menyelesaikan ${mastered} dari ${total} unit ${domainName}; ${inProgress} unit lainnya sedang dilatih.`;
}
