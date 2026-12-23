import type { AlphabetProgress, ObjectArtKey, PairItem } from '../models/types';
import {
  createBalancedSlotPicker,
  seededShuffle,
  shuffleOptionsBalanced,
} from '../features/adaptive-learning/shuffle';

export type AlphabetStageId = 'stage-1' | 'stage-2' | 'stage-3' | 'stage-4' | 'stage-5';
export type AlphabetHeightGroup = 'short' | 'ascender' | 'descender';

export interface AlphabetStage {
  id: AlphabetStageId;
  order: number;
  shortLabel: string;
  title: string;
  subtitle: string;
  letters: readonly string[];
}

export interface AlphabetLetterItem {
  upper: string;
  lower: string;
  index: number;
  stageId: AlphabetStageId;
  kind: 'vowel' | 'consonant';
  phonetic: string;
  exampleWord: string;
  syllableWord: string;
  objectKey?: ObjectArtKey;
  extraWords: readonly [string, string];
  syllables: readonly [string, string, string, string, string];
  heightGroup: AlphabetHeightGroup;
  heightLabel: string;
  readingTip: string;
  writingTip: string;
  upperSteps: readonly string[];
  lowerSteps: readonly string[];
  audioText: string;
}

export type AlphabetMiniQuizItem =
  | {
      id: string;
      kind: 'listen_pick';
      prompt: string;
      audioText: string;
      targetUpper: string;
      options: readonly { id: string; label: string; sub?: string }[];
      correctId: string;
      hint: string;
    }
  | {
      id: string;
      kind: 'word_start';
      prompt: string;
      audioText: string;
      word: string;
      targetUpper: string;
      options: readonly { id: string; label: string }[];
      correctId: string;
      hint: string;
    }
  | {
      id: string;
      kind: 'match_case';
      prompt: string;
      audioText: string;
      pairs: readonly PairItem[];
      hint: string;
    }
  | {
      id: string;
      kind: 'shape_pick';
      prompt: string;
      audioText: string;
      clue: string;
      targetUpper: string;
      options: readonly { id: string; label: string }[];
      correctId: string;
      hint: string;
    };

export const ALPHABET_STAGES: readonly AlphabetStage[] = [
  {
    id: 'stage-1',
    order: 1,
    shortLabel: 'Vokal',
    title: 'Vokal Inti',
    subtitle: 'Bunyi terbuka dasar',
    letters: ['A', 'I', 'U', 'E', 'O'],
  },
  {
    id: 'stage-2',
    order: 2,
    shortLabel: 'B–P',
    title: 'Konsonan Awal',
    subtitle: 'Beda b, d, p serta m dan n',
    letters: ['B', 'D', 'M', 'N', 'P'],
  },
  {
    id: 'stage-3',
    order: 3,
    shortLabel: 'K–T',
    title: 'Konsonan Harian',
    subtitle: 'Huruf yang paling sering dibaca',
    letters: ['K', 'L', 'R', 'S', 'T'],
  },
  {
    id: 'stage-4',
    order: 4,
    shortLabel: 'C–W',
    title: 'Konsonan Lanjut',
    subtitle: 'Bentuk lengkung dan berekor',
    letters: ['C', 'G', 'H', 'J', 'W'],
  },
  {
    id: 'stage-5',
    order: 5,
    shortLabel: 'F–Z',
    title: 'Konsonan Lengkap',
    subtitle: 'Tuntaskan seluruh abjad A–Z',
    letters: ['F', 'Q', 'V', 'X', 'Y', 'Z'],
  },
] as const;

const HEIGHT_LABELS: Record<AlphabetHeightGroup, string> = {
  short: 'Tinggi sedang (di garis tengah)',
  ascender: 'Bertiang ke atas',
  descender: 'Berekor ke bawah',
};

const HEIGHT_QUIZ_CLUES: Record<AlphabetHeightGroup, string> = {
  short: 'Huruf kecil ini tingginya sedang, rapi di antara garis tengah dan garis dasar.',
  ascender: 'Huruf kecil ini punya tiang tinggi yang naik melewati garis tengah.',
  descender: 'Huruf kecil ini punya ekor atau kaki yang turun melewati garis dasar.',
};

interface RawLetterSeed {
  upper: string;
  stageId: AlphabetStageId;
  kind: 'vowel' | 'consonant';
  phonetic: string;
  exampleWord: string;
  syllableWord: string;
  objectKey?: ObjectArtKey;
  extraWords: readonly [string, string];
  syllables: readonly [string, string, string, string, string];
  heightGroup: AlphabetHeightGroup;
  readingTip: string;
  writingTip: string;
  upperSteps: readonly string[];
  lowerSteps: readonly string[];
}

const RAW_LETTERS: readonly RawLetterSeed[] = [
  {
    upper: 'A',
    stageId: 'stage-1',
    kind: 'vowel',
    phonetic: 'a',
    exampleWord: 'Apel',
    syllableWord: 'a · pel',
    objectKey: 'apel',
    extraWords: ['air', 'ayam'],
    syllables: ['ba', 'ca', 'da', 'ka', 'ma'],
    heightGroup: 'short',
    readingTip: 'Buka mulut lebar dan ucapkan bunyi "a" dengan tenang dan jelas.',
    writingTip: 'Huruf a kecil dibuat satu lingkaran dulu, lalu garis lurus di sisi kanan.',
    upperSteps: ['Miring kiri dari puncak', 'Miring kanan dari puncak', 'Garis datar di tengah'],
    lowerSteps: ['Lingkaran penuh ke kiri', 'Garis tegak pendek di kanan'],
  },
  {
    upper: 'B',
    stageId: 'stage-2',
    kind: 'consonant',
    phonetic: 'be',
    exampleWord: 'Bola',
    syllableWord: 'bo · la',
    objectKey: 'bola',
    extraWords: ['buku', 'baju'],
    syllables: ['ba', 'bi', 'bu', 'be', 'bo'],
    heightGroup: 'ascender',
    readingTip: 'Rapatkan kedua bibir sebentar, lalu lepaskan lembut berbunyi "b" seperti pada bola.',
    writingTip: 'Ingat b kecil: tiang dulu baru perut gendut menghadap ke kanan.',
    upperSteps: ['Garis tegak turun', 'Perut atas ke kanan', 'Perut bawah ke kanan'],
    lowerSteps: ['Tiang tegak dari atas', 'Lingkaran perut di kanan'],
  },
  {
    upper: 'C',
    stageId: 'stage-4',
    kind: 'consonant',
    phonetic: 'ce',
    exampleWord: 'Cangkir',
    syllableWord: 'cang · kir',
    extraWords: ['cumi', 'cabe'],
    syllables: ['ca', 'ci', 'cu', 'ce', 'co'],
    heightGroup: 'short',
    readingTip: 'Tempelkan lidah sebentar di langit-langit, ucapkan ringan seperti pada cangkir.',
    writingTip: 'Mulai agak di atas kanan, lalu tarik lengkung seperti bulan sabit terbuka ke kanan.',
    upperSteps: ['Lengkung besar ke kiri bawah'],
    lowerSteps: ['Lengkung kecil ke kiri bawah'],
  },
  {
    upper: 'D',
    stageId: 'stage-2',
    kind: 'consonant',
    phonetic: 'de',
    exampleWord: 'Daun',
    syllableWord: 'da · un',
    objectKey: 'daun',
    extraWords: ['dadu', 'dasi'],
    syllables: ['da', 'di', 'du', 'de', 'do'],
    heightGroup: 'ascender',
    readingTip: 'Sentuh belakang gigi atas dengan ujung lidah, ucapkan mantap seperti pada daun.',
    writingTip: 'Bedakan dengan b: huruf d kecil mulai dari lingkaran (perut ke kiri), lalu tiang tinggi di kanan.',
    upperSteps: ['Garis tegak turun', 'Lengkung besar ke kanan'],
    lowerSteps: ['Lingkaran penuh di kiri', 'Tiang tinggi di kanan'],
  },
  {
    upper: 'E',
    stageId: 'stage-1',
    kind: 'vowel',
    phonetic: 'e',
    exampleWord: 'Ember',
    syllableWord: 'em · ber',
    extraWords: ['elang', 'es'],
    syllables: ['be', 'de', 'ke', 'me', 'se'],
    heightGroup: 'short',
    readingTip: 'Tarik sudut bibir sedikit dan ucapkan "e" yang jernih seperti pada ember.',
    writingTip: 'Untuk e kecil, tarik garis datar ke kanan dulu, lalu putar melengkung ke atas dan kiri.',
    upperSteps: ['Garis tegak turun', 'Garis datar atas', 'Garis datar tengah', 'Garis datar bawah'],
    lowerSteps: ['Datar kanan lalu lengkung melingkar'],
  },
  {
    upper: 'F',
    stageId: 'stage-5',
    kind: 'consonant',
    phonetic: 'ef',
    exampleWord: 'Foto',
    syllableWord: 'fo · to',
    extraWords: ['feri', 'fajar'],
    syllables: ['fa', 'fi', 'fu', 'fe', 'fo'],
    heightGroup: 'ascender',
    readingTip: 'Sentuhkan gigi atas pada bibir bawah, hembuskan udara lembut untuk bunyi "f".',
    writingTip: 'Huruf f kecil seperti gagang payung melengkung di atas, ditambah palang di garis tengah.',
    upperSteps: ['Garis tegak turun', 'Garis datar atas', 'Garis datar tengah'],
    lowerSteps: ['Kait atas lalu lurus turun', 'Garis palang di tengah'],
  },
  {
    upper: 'G',
    stageId: 'stage-4',
    kind: 'consonant',
    phonetic: 'ge',
    exampleWord: 'Gelas',
    syllableWord: 'ge · las',
    objectKey: 'gelas',
    extraWords: ['gula', 'gigi'],
    syllables: ['ga', 'gi', 'gu', 'ge', 'go'],
    heightGroup: 'descender',
    readingTip: 'Angkat bagian belakang lidah, bunyikan "g" yang hangat seperti pada gelas.',
    writingTip: 'Huruf g kecil dimulai seperti lingkaran a, lalu kakinya turun melengkung ke kiri.',
    upperSteps: ['Lengkung seperti C sampai tengah', 'Garis datar masuk ke dalam'],
    lowerSteps: ['Lingkaran penuh di tengah', 'Turun bawah lalu kait ke kiri'],
  },
  {
    upper: 'H',
    stageId: 'stage-4',
    kind: 'consonant',
    phonetic: 'ha',
    exampleWord: 'Hujan',
    syllableWord: 'hu · jan',
    objectKey: 'hujan',
    extraWords: ['hari', 'hati'],
    syllables: ['ha', 'hi', 'hu', 'he', 'ho'],
    heightGroup: 'ascender',
    readingTip: 'Hembuskan napas lembut dari tenggorokan seperti saat memulai kata hujan.',
    writingTip: 'Huruf h kecil seperti kursi: tiang tinggi di kiri, lalu satu lengkungan turun di kanan.',
    upperSteps: ['Tiang kiri turun', 'Tiang kanan turun', 'Jembatan datar di tengah'],
    lowerSteps: ['Tiang tinggi di kiri', 'Lengkung bukit lalu turun'],
  },
  {
    upper: 'I',
    stageId: 'stage-1',
    kind: 'vowel',
    phonetic: 'i',
    exampleWord: 'Ikan',
    syllableWord: 'i · kan',
    objectKey: 'ikan',
    extraWords: ['ibu', 'itik'],
    syllables: ['bi', 'di', 'ki', 'mi', 'si'],
    heightGroup: 'short',
    readingTip: 'Tersenyum tipis dan ucapkan bunyi "i" yang terang seperti pada ikan.',
    writingTip: 'Tarik garis lurus pendek dulu, lalu tambahkan satu titik rapi di atasnya.',
    upperSteps: ['Garis tegak turun', 'Topi datar atas', 'Alas datar bawah'],
    lowerSteps: ['Garis tegak pendek', 'Satu titik di atas'],
  },
  {
    upper: 'J',
    stageId: 'stage-4',
    kind: 'consonant',
    phonetic: 'je',
    exampleWord: 'Jam',
    syllableWord: 'jam',
    objectKey: 'jam',
    extraWords: ['jari', 'jeruk'],
    syllables: ['ja', 'ji', 'ju', 'je', 'jo'],
    heightGroup: 'descender',
    readingTip: 'Ucapkan bunyi "j" yang mantap di awal kata jam dan jari.',
    writingTip: 'Kaki j kecil turun melewati garis dasar lalu melengkung ke kiri, beri titik di atas.',
    upperSteps: ['Turun lalu kait ke kiri', 'Topi datar di atas'],
    lowerSteps: ['Turun melewati garis lalu kait', 'Satu titik di atas'],
  },
  {
    upper: 'K',
    stageId: 'stage-3',
    kind: 'consonant',
    phonetic: 'ka',
    exampleWord: 'Kotak',
    syllableWord: 'ko · tak',
    objectKey: 'kotak',
    extraWords: ['kaki', 'kuda'],
    syllables: ['ka', 'ki', 'ku', 'ke', 'ko'],
    heightGroup: 'ascender',
    readingTip: 'Bunyikan "k" singkat dan jelas dari pangkal lidah seperti pada kotak.',
    writingTip: 'Pada k kecil, tiangnya tetap tinggi tetapi dua garis miringnya berada di jalur tengah.',
    upperSteps: ['Tiang tegak turun', 'Miring masuk ke tengah', 'Miring keluar ke bawah'],
    lowerSteps: ['Tiang tinggi turun', 'Miring pendek masuk', 'Miring pendek keluar'],
  },
  {
    upper: 'L',
    stageId: 'stage-3',
    kind: 'consonant',
    phonetic: 'el',
    exampleWord: 'Lampu',
    syllableWord: 'lam · pu',
    extraWords: ['lima', 'laut'],
    syllables: ['la', 'li', 'lu', 'le', 'lo'],
    heightGroup: 'ascender',
    readingTip: 'Angkat ujung lidah ke atas belakang gigi dan tahan ringan seperti pada lampu.',
    writingTip: 'Huruf l kecil sangat sederhana: satu garis tegak lurus tinggi tanpa titik.',
    upperSteps: ['Garis tegak turun', 'Garis datar ke kanan'],
    lowerSteps: ['Satu garis tegak tinggi'],
  },
  {
    upper: 'M',
    stageId: 'stage-2',
    kind: 'consonant',
    phonetic: 'em',
    exampleWord: 'Mangga',
    syllableWord: 'mang · ga',
    objectKey: 'mangga',
    extraWords: ['mata', 'meja'],
    syllables: ['ma', 'mi', 'mu', 'me', 'mo'],
    heightGroup: 'short',
    readingTip: 'Tutup bibir dan rasakan getaran halus "mmm" seperti pada mangga.',
    writingTip: 'Ingat m kecil punya tiga kaki (dua bukit kecil), bukan satu seperti n.',
    upperSteps: ['Tiang kiri turun', 'Miring turun ke tengah', 'Miring dari kanan ke tengah', 'Tiang kanan turun'],
    lowerSteps: ['Tiang pendek turun', 'Bukit pertama turun', 'Bukit kedua turun'],
  },
  {
    upper: 'N',
    stageId: 'stage-2',
    kind: 'consonant',
    phonetic: 'en',
    exampleWord: 'Nanas',
    syllableWord: 'na · nas',
    extraWords: ['nasi', 'nila'],
    syllables: ['na', 'ni', 'nu', 'ne', 'no'],
    heightGroup: 'short',
    readingTip: 'Bibir sedikit terbuka, ujung lidah menempel di atas untuk bunyi "nnn".',
    writingTip: 'Huruf n kecil punya dua kaki (satu bukit kecil), rapi di garis tengah.',
    upperSteps: ['Tiang kiri turun', 'Miring turun ke kanan', 'Tiang kanan turun'],
    lowerSteps: ['Tiang pendek turun', 'Satu bukit lalu turun'],
  },
  {
    upper: 'O',
    stageId: 'stage-1',
    kind: 'vowel',
    phonetic: 'o',
    exampleWord: 'Obat',
    syllableWord: 'o · bat',
    extraWords: ['otak', 'ombak'],
    syllables: ['bo', 'do', 'ko', 'mo', 'to'],
    heightGroup: 'short',
    readingTip: 'Bulatkan bibir seperti huruf O dan ucapkan "o" yang lembut.',
    writingTip: 'Mulai dari titik paling atas, putar penuh ke kiri hingga bertemu kembali di atas.',
    upperSteps: ['Lingkaran besar mulai dari atas'],
    lowerSteps: ['Lingkaran kecil mulai dari atas'],
  },
  {
    upper: 'P',
    stageId: 'stage-2',
    kind: 'consonant',
    phonetic: 'pe',
    exampleWord: 'Pisang',
    syllableWord: 'pi · sang',
    objectKey: 'pisang',
    extraWords: ['pintu', 'pagi'],
    syllables: ['pa', 'pi', 'pu', 'pe', 'po'],
    heightGroup: 'descender',
    readingTip: 'Rapatkan bibir lalu keluarkan bunyi letupan ringan "p" seperti pada pisang.',
    writingTip: 'Bedakan dengan b: kaki p kecil turun ke bawah garis dasar, kepalanya di kanan.',
    upperSteps: ['Garis tegak turun', 'Lengkung kepala di kanan atas'],
    lowerSteps: ['Tiang turun melewati garis', 'Lingkaran kepala di kanan'],
  },
  {
    upper: 'Q',
    stageId: 'stage-5',
    kind: 'consonant',
    phonetic: 'ki',
    exampleWord: 'Qari',
    syllableWord: 'qa · ri',
    extraWords: ['qasidah', 'qariah'],
    syllables: ['qa', 'qi', 'qu', 'qe', 'qo'],
    heightGroup: 'descender',
    readingTip: 'Huruf Q dibaca "ki" dan berbunyi mantap seperti "k" dalam kata qari.',
    writingTip: 'Huruf q kecil kebalikan dari p: lingkaran dulu di kiri, lalu kaki lurus turun di kanan.',
    upperSteps: ['Lingkaran besar seperti O', 'Garis ekor pendek di kanan bawah'],
    lowerSteps: ['Lingkaran penuh di kiri', 'Tiang turun di kanan bawah'],
  },
  {
    upper: 'R',
    stageId: 'stage-3',
    kind: 'consonant',
    phonetic: 'er',
    exampleWord: 'Rumah',
    syllableWord: 'ru · mah',
    objectKey: 'rumah',
    extraWords: ['roti', 'roda'],
    syllables: ['ra', 'ri', 'ru', 're', 'ro'],
    heightGroup: 'short',
    readingTip: 'Getarkan ujung lidah dengan ringan di belakang gigi atas seperti pada rumah.',
    writingTip: 'Tarik tiang pendek dulu, lalu buat lengkung ranting kecil di kanan atas.',
    upperSteps: ['Garis tegak turun', 'Kepala melengkung kanan atas', 'Kaki miring ke kanan bawah'],
    lowerSteps: ['Tiang pendek turun', 'Lengkung kecil ke kanan'],
  },
  {
    upper: 'S',
    stageId: 'stage-3',
    kind: 'consonant',
    phonetic: 'es',
    exampleWord: 'Sepeda',
    syllableWord: 'se · pe · da',
    objectKey: 'sepeda',
    extraWords: ['susu', 'sapi'],
    syllables: ['sa', 'si', 'su', 'se', 'so'],
    heightGroup: 'short',
    readingTip: 'Hembuskan desis lembut "sss" di antara gigi seperti pada sepeda.',
    writingTip: 'Mulai di kanan atas, buat lengkung ke kiri seperti C, lalu belok ke kanan bawah.',
    upperSteps: ['Lengkung kiri atas lalu kanan bawah'],
    lowerSteps: ['Lengkung S kecil dalam satu tarikan'],
  },
  {
    upper: 'T',
    stageId: 'stage-3',
    kind: 'consonant',
    phonetic: 'te',
    exampleWord: 'Topi',
    syllableWord: 'to · pi',
    extraWords: ['tali', 'telur'],
    syllables: ['ta', 'ti', 'tu', 'te', 'to'],
    heightGroup: 'ascender',
    readingTip: 'Sentuh belakang gigi atas dengan lidah, lepaskan ringan seperti pada topi.',
    writingTip: 'Tiang t kecil naik sedikit melewati garis tengah, beri palang tepat di garis tengah.',
    upperSteps: ['Garis tegak turun', 'Garis atap datar di atas'],
    lowerSteps: ['Tiang turun dengan kait tipis', 'Palang datar di garis tengah'],
  },
  {
    upper: 'U',
    stageId: 'stage-1',
    kind: 'vowel',
    phonetic: 'u',
    exampleWord: 'Uang',
    syllableWord: 'u · ang',
    objectKey: 'uang',
    extraWords: ['ular', 'ubi'],
    syllables: ['bu', 'du', 'ku', 'mu', 'su'],
    heightGroup: 'short',
    readingTip: 'Majukan bibir membentuk lingkaran kecil untuk mengucapkan "u".',
    writingTip: 'Untuk u kecil, buat mangkuk ke kanan lalu tutup dengan garis tegak pendek di kanan.',
    upperSteps: ['Turun, melengkung, lalu naik'],
    lowerSteps: ['Mangkuk turun lalu naik', 'Garis tegak pendek di kanan'],
  },
  {
    upper: 'V',
    stageId: 'stage-5',
    kind: 'consonant',
    phonetic: 'fe',
    exampleWord: 'Vas',
    syllableWord: 'vas',
    extraWords: ['vila', 'vanila'],
    syllables: ['va', 'vi', 'vu', 've', 'vo'],
    heightGroup: 'short',
    readingTip: 'Hampir seperti F, sentuhkan gigi atas pada bibir bawah dengan lembut seperti pada vas.',
    writingTip: 'Pastikan bagian bawah V bertemu lancip di tengah, tidak membulat seperti U.',
    upperSteps: ['Miring turun ke tengah', 'Miring turun dari kanan ke tengah'],
    lowerSteps: ['Miring pendek ke tengah', 'Miring pendek dari kanan'],
  },
  {
    upper: 'W',
    stageId: 'stage-4',
    kind: 'consonant',
    phonetic: 'we',
    exampleWord: 'Wortel',
    syllableWord: 'wor · tel',
    extraWords: ['warna', 'wayang'],
    syllables: ['wa', 'wi', 'wu', 'we', 'wo'],
    heightGroup: 'short',
    readingTip: 'Bulatkan bibir sebentar seperti U lalu buka cepat saat membaca wortel.',
    writingTip: 'Huruf W seperti dua huruf V yang bergandengan: turun, naik, turun, naik.',
    upperSteps: ['Miring turun', 'Miring naik', 'Miring turun', 'Miring naik'],
    lowerSteps: ['Turun', 'Naik', 'Turun', 'Naik'],
  },
  {
    upper: 'X',
    stageId: 'stage-5',
    kind: 'consonant',
    phonetic: 'eks',
    exampleWord: 'Xilofon',
    syllableWord: 'xi · lo · fon',
    extraWords: ['xilem', 'xenon'],
    syllables: ['xa', 'xi', 'xu', 'xe', 'xo'],
    heightGroup: 'short',
    readingTip: 'Huruf X dibaca "eks", dan di awal kata seperti xilofon dilafalkan seperti "s".',
    writingTip: 'Buat dua garis miring yang saling menyilang tepat di bagian tengah.',
    upperSteps: ['Miring kiri atas ke kanan bawah', 'Miring kanan atas ke kiri bawah'],
    lowerSteps: ['Miring pendek ke kanan bawah', 'Miring pendek ke kiri bawah'],
  },
  {
    upper: 'Y',
    stageId: 'stage-5',
    kind: 'consonant',
    phonetic: 'ye',
    exampleWord: 'Yoyo',
    syllableWord: 'yo · yo',
    extraWords: ['yakin', 'yodium'],
    syllables: ['ya', 'yi', 'yu', 'ye', 'yo'],
    heightGroup: 'descender',
    readingTip: 'Mulai seperti bunyi i singkat lalu sambung ke vokal berikutnya seperti pada yoyo.',
    writingTip: 'Pada y kecil, garis miring kanan terus memanjang turun melewati garis dasar.',
    upperSteps: ['Miring kiri ke tengah', 'Miring kanan ke tengah', 'Tiang tegak turun'],
    lowerSteps: ['Miring pendek ke tengah', 'Miring panjang turun ke kiri bawah'],
  },
  {
    upper: 'Z',
    stageId: 'stage-5',
    kind: 'consonant',
    phonetic: 'zet',
    exampleWord: 'Zebra',
    syllableWord: 'ze · bra',
    extraWords: ['zaitun', 'zona'],
    syllables: ['za', 'zi', 'zu', 'ze', 'zo'],
    heightGroup: 'short',
    readingTip: 'Hampir seperti S, tetapi tambahkan sedikit getaran suara "zzz" seperti lebah.',
    writingTip: 'Ingat arah zig-zag: datar ke kanan, miring ke kiri bawah, lalu datar ke kanan.',
    upperSteps: ['Datar ke kanan atas', 'Miring ke kiri bawah', 'Datar ke kanan bawah'],
    lowerSteps: ['Datar pendek kanan', 'Miring ke kiri bawah', 'Datar pendek kanan'],
  },
];

export const ALPHABET_ITEMS: readonly AlphabetLetterItem[] = RAW_LETTERS.map((seed, idx) => {
  const lower = seed.upper.toLowerCase();
  return {
    ...seed,
    lower,
    index: idx + 1,
    heightLabel: HEIGHT_LABELS[seed.heightGroup],
    audioText: `Huruf ${seed.upper}, dibaca ${seed.phonetic}. Contohnya, ${seed.exampleWord}.`,
  };
});

const LETTER_MAP = new Map<string, AlphabetLetterItem>(ALPHABET_ITEMS.map((item) => [item.upper, item]));
const STAGE_MAP = new Map<AlphabetStageId, AlphabetStage>(ALPHABET_STAGES.map((stage) => [stage.id, stage]));

export const EMPTY_ALPHABET_PROGRESS: AlphabetProgress = {
  readLetters: [],
  writtenUpper: [],
  writtenLower: [],
  completedStagesReading: [],
  completedStagesWriting: [],
};

export function normalizeAlphabetProgress(raw?: AlphabetProgress): AlphabetProgress {
  if (!raw) {
    return {
      readLetters: [],
      writtenUpper: [],
      writtenLower: [],
      completedStagesReading: [],
      completedStagesWriting: [],
    };
  }
  return {
    readLetters: [...raw.readLetters],
    writtenUpper: [...raw.writtenUpper],
    writtenLower: [...raw.writtenLower],
    completedStagesReading: [...(raw.completedStagesReading ?? [])],
    completedStagesWriting: [...(raw.completedStagesWriting ?? [])],
  };
}

function addUniqueSorted(list: readonly string[], additions: readonly string[]): string[] {
  const set = new Set(list);
  for (const item of additions) {
    if (item) set.add(item);
  }
  return Array.from(set).sort();
}

export function mergeAlphabetProgress(
  prev: AlphabetProgress | undefined,
  action:
    | { type: 'mark_read'; letters: readonly string[] }
    | { type: 'mark_written_upper'; letter: string }
    | { type: 'mark_written_lower'; letter: string }
    | { type: 'complete_stage_reading'; stageId: AlphabetStageId }
    | { type: 'complete_stage_writing'; stageId: AlphabetStageId }
): AlphabetProgress {
  const next = normalizeAlphabetProgress(prev);
  switch (action.type) {
    case 'mark_read':
      next.readLetters = addUniqueSorted(
        next.readLetters,
        action.letters.map((c) => c.toUpperCase()).filter((c) => LETTER_MAP.has(c))
      );
      return next;
    case 'mark_written_upper': {
      const ch = action.letter.toUpperCase();
      if (LETTER_MAP.has(ch)) {
        next.writtenUpper = addUniqueSorted(next.writtenUpper, [ch]);
      }
      return next;
    }
    case 'mark_written_lower': {
      const ch = action.letter.toUpperCase();
      if (LETTER_MAP.has(ch)) {
        next.writtenLower = addUniqueSorted(next.writtenLower, [ch]);
      }
      return next;
    }
    case 'complete_stage_reading': {
      const stage = STAGE_MAP.get(action.stageId);
      if (stage) {
        next.completedStagesReading = addUniqueSorted(next.completedStagesReading ?? [], [stage.id]);
        next.readLetters = addUniqueSorted(next.readLetters, stage.letters);
      }
      return next;
    }
    case 'complete_stage_writing': {
      const stage = STAGE_MAP.get(action.stageId);
      if (stage) {
        next.completedStagesWriting = addUniqueSorted(next.completedStagesWriting ?? [], [stage.id]);
      }
      return next;
    }
  }
}

export function getAlphabetLetter(letter: string): AlphabetLetterItem {
  const found = LETTER_MAP.get(letter.trim().toUpperCase());
  return found ?? ALPHABET_ITEMS[0];
}

export function getAlphabetStage(stageId: AlphabetStageId): AlphabetStage {
  return STAGE_MAP.get(stageId) ?? ALPHABET_STAGES[0];
}

export function getStageLetters(stageId: AlphabetStageId): AlphabetLetterItem[] {
  const stage = getAlphabetStage(stageId);
  return stage.letters.map((ch) => getAlphabetLetter(ch));
}

export function countCompletedWritingLetters(progress?: AlphabetProgress): number {
  if (!progress) return 0;
  const lowerSet = new Set(progress.writtenLower);
  let count = 0;
  for (const ch of progress.writtenUpper) {
    if (lowerSet.has(ch)) count += 1;
  }
  return count;
}

export function countCompletedReadingLetters(progress?: AlphabetProgress): number {
  return progress ? new Set(progress.readLetters).size : 0;
}

export function isStageCompleted(
  stage: AlphabetStage,
  mode: 'reading' | 'writing',
  progress?: AlphabetProgress
): boolean {
  if (!progress) return false;
  if (mode === 'reading') {
    const readSet = new Set(progress.readLetters);
    return stage.letters.every((ch) => readSet.has(ch));
  }
  const upperSet = new Set(progress.writtenUpper);
  const lowerSet = new Set(progress.writtenLower);
  return stage.letters.every((ch) => upperSet.has(ch) && lowerSet.has(ch));
}

function pickUniqueDistractors(
  pool: readonly AlphabetLetterItem[],
  excludeUpper: string,
  count: number,
  seed: string,
  predicate?: (item: AlphabetLetterItem) => boolean
): AlphabetLetterItem[] {
  const filtered = pool.filter((item) => item.upper !== excludeUpper && (!predicate || predicate(item)));
  return seededShuffle(filtered, seed).slice(0, count);
}

/**
 * Menyusun 4 soal mini-kuis dengan posisi opsi jawaban yang teracak seimbang
 * untuk satu tahap belajar huruf (deterministik untuk runSeed yang sama).
 */
export function buildAlphabetStageQuiz(
  stage: AlphabetStage,
  mode: 'reading' | 'writing',
  runSeed: string | number = 0
): AlphabetMiniQuizItem[] {
  const letters = getStageLetters(stage.id);
  const baseSeed = `alpha::${mode}::${stage.id}::${runSeed}`;
  const pickSlot = createBalancedSlotPicker(baseSeed);

  const makeListen = (idx: number, qNum: number): AlphabetMiniQuizItem => {
    const target = letters[idx % letters.length];
    const distractors = pickUniqueDistractors(letters, target.upper, 2, `${baseSeed}::ld${qNum}`);
    const rawOptions = [target, ...distractors].map((item) => ({
      id: item.upper,
      label: `${item.upper} ${item.lower}`,
      sub: item.phonetic,
    }));
    const options = shuffleOptionsBalanced(
      rawOptions,
      (o) => o.id === target.upper,
      `${baseSeed}::lo${qNum}`,
      pickSlot(rawOptions.length)
    );
    return {
      id: `${mode}-${stage.id}-q${qNum}`,
      kind: 'listen_pick',
      prompt: 'Dengar bunyinya, lalu pilih huruf yang tepat.',
      audioText: `Pilih huruf ${target.upper}, dibaca ${target.phonetic}, seperti pada ${target.exampleWord}.`,
      targetUpper: target.upper,
      options,
      correctId: target.upper,
      hint: `Ingat kata ${target.exampleWord} dimulai dari huruf ${target.upper}.`,
    };
  };

  const makeWordStart = (idx: number, qNum: number): AlphabetMiniQuizItem => {
    const target = letters[idx % letters.length];
    const distractors = pickUniqueDistractors(letters, target.upper, 2, `${baseSeed}::wd${qNum}`);
    const rawOptions = [target, ...distractors].map((item) => ({
      id: item.upper,
      label: `${item.upper} ${item.lower}`,
    }));
    const options = shuffleOptionsBalanced(
      rawOptions,
      (o) => o.id === target.upper,
      `${baseSeed}::wo${qNum}`,
      pickSlot(rawOptions.length)
    );
    return {
      id: `${mode}-${stage.id}-q${qNum}`,
      kind: 'word_start',
      prompt: `Kata "${target.exampleWord}" diawali huruf apa?`,
      audioText: `Kata ${target.exampleWord} diawali huruf apa?`,
      word: target.exampleWord,
      targetUpper: target.upper,
      options,
      correctId: target.upper,
      hint: `Ucapkan pelan: ${target.syllableWord}. Bunyi pertamanya adalah "${target.phonetic}".`,
    };
  };

  const makeMatch = (slice: readonly AlphabetLetterItem[], qNum: number): AlphabetMiniQuizItem => ({
    id: `${mode}-${stage.id}-q${qNum}`,
    kind: 'match_case',
    prompt: 'Pasangkan huruf besar dengan huruf kecilnya.',
    audioText: 'Pasangkan huruf besar di kiri dengan huruf kecilnya di kanan.',
    pairs: slice.map((item) => ({
      id: `pair-${item.upper}`,
      left: item.upper,
      right: item.lower,
    })),
    hint: 'Cocokkan nama hurufnya, misalnya A dengan a.',
  });

  const makeShape = (qNum: number): AlphabetMiniQuizItem => {
    // Pilih huruf bertiang/berekor bila tersedia di tahap ini agar ciri bentuk jelas
    const preferred = letters.find((item) => item.heightGroup !== 'short') ?? letters[0];
    const distractors = pickUniqueDistractors(
      ALPHABET_ITEMS,
      preferred.upper,
      2,
      `${baseSeed}::sd${qNum}`,
      (item) => item.heightGroup !== preferred.heightGroup
    );
    const rawOptions = [preferred, ...distractors].map((item) => ({
      id: item.upper,
      label: item.lower,
    }));
    const options = shuffleOptionsBalanced(
      rawOptions,
      (o) => o.id === preferred.upper,
      `${baseSeed}::so${qNum}`,
      pickSlot(rawOptions.length)
    );
    return {
      id: `${mode}-${stage.id}-q${qNum}`,
      kind: 'shape_pick',
      prompt: 'Pilih huruf kecil yang sesuai ciri bentuknya.',
      audioText: `Pilih huruf kecil yang tepat. ${HEIGHT_QUIZ_CLUES[preferred.heightGroup]}`,
      clue: HEIGHT_QUIZ_CLUES[preferred.heightGroup],
      targetUpper: preferred.upper,
      options,
      correctId: preferred.upper,
      hint: `Perhatikan tinggi huruf kecil ${preferred.lower}: ${preferred.heightLabel.toLowerCase()}.`,
    };
  };

  if (mode === 'reading') {
    const matchSlice = letters.slice(0, Math.min(4, letters.length));
    return [
      makeListen(0, 1),
      makeWordStart(1, 2),
      makeMatch(matchSlice, 3),
      makeListen(letters.length - 1, 4),
    ];
  }

  const firstSlice = letters.slice(0, 3);
  const restSlice = letters.length >= 6 ? letters.slice(3, 6) : [letters[0], ...letters.slice(3)];
  return [
    makeMatch(firstSlice, 1),
    makeShape(2),
    makeWordStart(2, 3),
    makeMatch(restSlice.slice(0, 3), 4),
  ];
}
