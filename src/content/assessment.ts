import type { DomainId, QuestionOption, VisualSpec } from '../models/types';

export interface InitialAssessmentItem {
  id: string;
  domain: DomainId;
  level: string;
  promptEarly: string;
  promptTeen: string;
  audioText: string;
  visual?: VisualSpec;
  options: QuestionOption[];
  correctAnswer: string;
  hint: string;
}

export const INITIAL_ASSESSMENT_ITEMS: InitialAssessmentItem[] = [
  // Reading (4 stepped items: A0, A1, A2, A4)
  {
    id: 'assess-r0',
    domain: 'reading',
    level: 'A0',
    promptEarly: 'Kata mana yang bunyi akhirnya sama dengan "bola"?',
    promptTeen: 'Kata manakah yang memiliki bunyi akhir sama dengan "bola"?',
    audioText: 'Kata mana yang bunyi akhirnya sama dengan bola?',
    options: [
      { id: 'kola', label: 'kola' },
      { id: 'meja', label: 'meja' },
      { id: 'buku', label: 'buku' },
    ],
    correctAnswer: 'kola',
    hint: 'Perhatikan suku kata terakhir: bo-la dan ko-la.',
  },
  {
    id: 'assess-r1',
    domain: 'reading',
    level: 'A1',
    promptEarly: 'Huruf apa yang ada di awal kata "apel"?',
    promptTeen: 'Pilih huruf vokal pertama pada kata "apel".',
    audioText: 'Huruf apa yang ada di awal kata apel?',
    visual: { kind: 'object_single', objectKey: 'apel', label: 'apel' },
    options: [
      { id: 'a', label: 'a' },
      { id: 'm', label: 'm' },
      { id: 'u', label: 'u' },
    ],
    correctAnswer: 'a',
    hint: 'Ucapkan pelan: a-pel.',
  },
  {
    id: 'assess-r2',
    domain: 'reading',
    level: 'A2',
    promptEarly: 'Gabungan huruf "m" dan "a" dibaca ...',
    promptTeen: 'Jika huruf "m" digabung dengan "a", suku katanya adalah ...',
    audioText: 'Gabungan huruf m dan a dibaca apa?',
    options: [
      { id: 'ma', label: 'ma' },
      { id: 'mi', label: 'mi' },
      { id: 'mu', label: 'mu' },
    ],
    correctAnswer: 'ma',
    hint: 'Vokal yang digunakan adalah huruf a.',
  },
  {
    id: 'assess-r4',
    domain: 'reading',
    level: 'A4',
    promptEarly: 'Baca: "Sari membaca buku di taman." Apa yang dibaca Sari?',
    promptTeen: 'Kalimat: "Sari membawa catatan jadwal ke stasiun." Apa yang dibawa Sari?',
    audioText: 'Sari membaca buku di taman. Apa yang dibaca Sari?',
    options: [
      { id: 'a', label: 'Buku atau catatan' },
      { id: 'b', label: 'Sepeda atau helm' },
      { id: 'c', label: 'Payung atau jas' },
    ],
    correctAnswer: 'a',
    hint: 'Cari kata tepat setelah kata kerja membaca atau membawa.',
  },

  // Writing (3 stepped items: B0, B1, B2)
  {
    id: 'assess-w0',
    domain: 'writing',
    level: 'B0',
    promptEarly: 'Saat menulis huruf di buku, kita bergerak ke arah mana?',
    promptTeen: 'Arah penulisan kalimat bahasa Indonesia adalah ...',
    audioText: 'Saat menulis, kita bergerak dari kiri ke kanan atau kanan ke kiri?',
    options: [
      { id: 'lr', label: 'Dari kiri ke kanan' },
      { id: 'rl', label: 'Dari kanan ke kiri' },
      { id: 'bu', label: 'Dari bawah ke atas' },
    ],
    correctAnswer: 'lr',
    hint: 'Lihat awal baris tulisan ini di sisi kiri.',
  },
  {
    id: 'assess-w1',
    domain: 'writing',
    level: 'B1',
    promptEarly: 'Manakah pasangan huruf kecil dari huruf besar "B"?',
    promptTeen: 'Pilih bentuk huruf kecil dari "B".',
    audioText: 'Manakah huruf kecil dari B?',
    options: [
      { id: 'b', label: 'b' },
      { id: 'd', label: 'd' },
      { id: 'p', label: 'p' },
    ],
    correctAnswer: 'b',
    hint: 'Huruf b memiliki lengkungan di sebelah kanan bawah.',
  },
  {
    id: 'assess-w2',
    domain: 'writing',
    level: 'B2',
    promptEarly: 'Huruf apa yang hilang pada kata "b _ k u"?',
    promptTeen: 'Lengkapi huruf yang hilang: "b _ k u".',
    audioText: 'Huruf apa yang hilang pada kata buku?',
    visual: { kind: 'object_single', objectKey: 'buku' },
    options: [
      { id: 'u', label: 'u' },
      { id: 'o', label: 'o' },
      { id: 'i', label: 'i' },
    ],
    correctAnswer: 'u',
    hint: 'Suku kata pertamanya adalah "bu".',
  },

  // Numeracy (4 stepped items: C0, C1, C2, C4)
  {
    id: 'assess-n0',
    domain: 'numeracy',
    level: 'C0',
    promptEarly: 'Ada berapa buah mangga di bawah ini?',
    promptTeen: 'Hitung jumlah objek mangga berikut.',
    audioText: 'Ada berapa buah mangga di gambar ini?',
    visual: { kind: 'object_count', objectKey: 'mangga', count: 4 },
    options: [
      { id: '3', label: '3' },
      { id: '4', label: '4' },
      { id: '5', label: '5' },
    ],
    correctAnswer: '4',
    hint: 'Hitung satu per satu: 1, 2, 3, 4.',
  },
  {
    id: 'assess-n1',
    domain: 'numeracy',
    level: 'C1',
    promptEarly: 'Angka berapa yang datang tepat sesudah 9?',
    promptTeen: 'Bilangan bulat tepat sesudah 9 adalah ...',
    audioText: 'Angka berapa yang datang tepat sesudah sembilan?',
    options: [
      { id: '8', label: '8' },
      { id: '10', label: '10' },
      { id: '11', label: '11' },
    ],
    correctAnswer: '10',
    hint: '7, 8, 9, lalu ...',
  },
  {
    id: 'assess-n2',
    domain: 'numeracy',
    level: 'C2',
    promptEarly: 'Berapa hasil dari 5 + 3?',
    promptTeen: 'Hitung hasil 5 + 3.',
    audioText: 'Berapa hasil dari lima ditambah tiga?',
    options: [
      { id: '7', label: '7' },
      { id: '8', label: '8' },
      { id: '9', label: '9' },
    ],
    correctAnswer: '8',
    hint: 'Lanjutkan hitung dari 5: 6, 7, 8.',
  },
  {
    id: 'assess-n4',
    domain: 'numeracy',
    level: 'C4',
    promptEarly: 'Ada 3 kantong, tiap kantong isi 4 apel. Berapa semuanya?',
    promptTeen: 'Berapa hasil dari 3 × 4?',
    audioText: 'Tiga kali empat sama dengan berapa?',
    options: [
      { id: '7', label: '7' },
      { id: '12', label: '12' },
      { id: '16', label: '16' },
    ],
    correctAnswer: '12',
    hint: '4 + 4 + 4 = 12.',
  },
];
