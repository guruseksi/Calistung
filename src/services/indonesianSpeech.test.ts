import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INDONESIAN_LETTER_NAMES,
  buildSpeechSegments,
  normalizeIndonesianSpeechText,
  scoreIndonesianVoice,
  selectBestIndonesianVoice,
} from './indonesianSpeech';
import { evaluateUpdateReload } from './pwaUpdate';
import { ALL_UNITS } from '../content';
import { ALPHABET_ITEMS } from '../content/alphabet';
import { INITIAL_ASSESSMENT_ITEMS } from '../content/assessment';

test('INDONESIAN_LETTER_NAMES covers all 26 Latin letters with standard Indonesian ejaan', () => {
  const keys = Object.keys(INDONESIAN_LETTER_NAMES);
  assert.equal(keys.length, 26);
  assert.equal(INDONESIAN_LETTER_NAMES.A, 'a');
  assert.equal(INDONESIAN_LETTER_NAMES.B, 'be');
  assert.equal(INDONESIAN_LETTER_NAMES.C, 'ce');
  assert.equal(INDONESIAN_LETTER_NAMES.F, 'ef');
  assert.equal(INDONESIAN_LETTER_NAMES.L, 'el');
  assert.equal(INDONESIAN_LETTER_NAMES.Q, 'ki');
  assert.equal(INDONESIAN_LETTER_NAMES.R, 'er');
  assert.equal(INDONESIAN_LETTER_NAMES.V, 'fe');
  assert.equal(INDONESIAN_LETTER_NAMES.W, 'we');
  assert.equal(INDONESIAN_LETTER_NAMES.X, 'eks');
  assert.equal(INDONESIAN_LETTER_NAMES.Y, 'ye');
  assert.equal(INDONESIAN_LETTER_NAMES.Z, 'zet');
});

test('normalizes standalone single Latin letters to Indonesian abjad and deduplicates dibaca phrasing', () => {
  assert.equal(normalizeIndonesianSpeechText('A'), 'a');
  assert.equal(normalizeIndonesianSpeechText('B'), 'be');
  assert.equal(normalizeIndonesianSpeechText('n y'), 'en ye');
  assert.equal(
    normalizeIndonesianSpeechText('B besar dan b kecil dibaca sama.'),
    'Be besar dan be kecil dibaca sama.',
  );
  assert.equal(
    normalizeIndonesianSpeechText('Pasangkan huruf besar B, D, dan R dengan huruf kecilnya.'),
    'Pasangkan huruf besar be, de, dan er dengan huruf kecilnya.',
  );
  assert.equal(
    normalizeIndonesianSpeechText('Lengkapi huruf yang hilang untuk kata bola: b, titik-titik, l, a.'),
    'Lengkapi huruf yang hilang untuk kata bola: be, titik-titik, el, a.',
  );
  assert.equal(
    normalizeIndonesianSpeechText('Huruf B, dibaca be. Contohnya, Buku.'),
    'Huruf be. Contohnya, Buku.',
  );
  assert.equal(
    normalizeIndonesianSpeechText('Pilih huruf C, dibaca ce, seperti pada Ceri.'),
    'Pilih huruf ce, seperti pada Ceri.',
  );
  assert.equal(
    normalizeIndonesianSpeechText('Kata mana yang mengandung gabungan bunyi ng?'),
    'Kata mana yang mengandung gabungan bunyi eng?',
  );
  assert.equal(
    normalizeIndonesianSpeechText('Dengarkan bunyi ny pada kata nyamuk.'),
    'Dengarkan bunyi enye pada kata nyamuk.',
  );
});

test('splits hyphenated syllable breakdowns while preserving Indonesian reduplications', () => {
  assert.equal(normalizeIndonesianSpeechText('se-pe-da'), 'se, pe, da');
  assert.equal(normalizeIndonesianSpeechText('bu-ku'), 'bu, ku');
  assert.equal(normalizeIndonesianSpeechText('pi-sang'), 'pi, sang');
  assert.equal(normalizeIndonesianSpeechText('ma-ta-ha-ri'), 'ma, ta, ha, ri');

  const reduplications = [
    'anak-anak',
    'alun-alun',
    'berakit-rakit',
    'berenang-renang',
    'erat-erat',
    'layang-layang',
    'pelan-pelan',
    'rata-rata',
    'rata-ratanya',
    'sehari-hari',
    'siku-siku',
    'titik-titik',
    'Titik-titik',
  ];
  for (const word of reduplications) {
    assert.equal(normalizeIndonesianSpeechText(word), word, `Expected reduplication kept: ${word}`);
  }
});

test('normalizes decimals, currency, thousands, fractions, math operators, ranges, and abbreviations', () => {
  assert.equal(
    normalizeIndonesianSpeechText('0,2; 0,7; atau 0,5?'),
    '0 koma 2, 0 koma 7, atau 0 koma 5?',
  );
  assert.equal(normalizeIndonesianSpeechText('Harga Rp 5.000 dan Rp5.000'), 'Harga 5000 rupiah dan 5000 rupiah');
  assert.equal(normalizeIndonesianSpeechText('Total 12.500 buku.'), 'Total 12500 buku.');
  assert.equal(normalizeIndonesianSpeechText('Pecahan 3/4 bagian.'), 'Pecahan 3 per 4 bagian.');
  assert.equal(normalizeIndonesianSpeechText('10 - 4 = 6'), '10 kurang 4 sama dengan 6');
  assert.equal(normalizeIndonesianSpeechText('12 : 3 = 4'), '12 bagi 3 sama dengan 4');
  assert.equal(normalizeIndonesianSpeechText('3 × 4 = 12'), '3 kali 4 sama dengan 12');
  assert.equal(normalizeIndonesianSpeechText('5 + 2 = 7'), '5 tambah 2 sama dengan 7');
  assert.equal(normalizeIndonesianSpeechText('Bel masuk pukul 07:30 pagi.'), 'Bel masuk pukul 07:30 pagi.');
  assert.equal(normalizeIndonesianSpeechText('Huruf A–Z untuk kelas 1–6.'), 'Huruf a sampai zet untuk kelas 1 sampai 6.');
  assert.equal(
    normalizeIndonesianSpeechText('Panjang 5 cm, diskon 50%, waktu ±10 mnt, No. 1 s.d. 3.'),
    'Panjang 5 sentimeter, diskon 50 persen, waktu sekitar 10 menit, nomor 1 sampai dengan 3.',
  );
  assert.equal(normalizeIndonesianSpeechText('Isi ___ berikut.'), 'Isi titik-titik berikut.');
  assert.equal(normalizeIndonesianSpeechText('🎉 Hebat!'), 'Hebat!');
  assert.equal(normalizeIndonesianSpeechText('   '), '');
});

test('buildSpeechSegments applies slower phonics cadence, natural intonation, and safe chunk lengths', () => {
  const apel = buildSpeechSegments('Apel. a,pel.', 0.95, 'ceria', 'early');
  assert.equal(apel.length, 3);
  assert.equal(apel[0].text, 'Apel.');
  assert.equal(apel[0].rate, 0.95);
  assert.equal(apel[1].text, 'a');
  assert.equal(apel[2].text, 'pel');
  assert.ok(apel[1].rate < apel[0].rate);
  assert.ok(apel[2].rate < apel[0].rate);

  const drill = buildSpeechSegments('ba, bi, bu, be, bo', 1.0, 'ceria', 'early');
  assert.equal(drill.length, 5);
  assert.deepEqual(
    drill.map((s) => s.text),
    ['ba', 'bi', 'bu', 'be', 'bo'],
  );
  assert.ok(drill.every((s) => s.rate <= 0.85));

  const stmt = buildSpeechSegments('Ini buku Budi.', 0.95, 'ceria', 'early')[0];
  const question = buildSpeechSegments('Apakah ini buku Budi?', 0.95, 'ceria', 'early')[0];
  assert.ok(question.pitch > stmt.pitch);
  assert.ok(question.rate < stmt.rate);

  const longText =
    'Pagi ini Siti berjalan kaki menuju pasar tradisional bersama ibunya, membawa keranjang anyaman bambu, mencatat daftar belanja sayur segar, lalu menghitung uang kembalian dengan teliti.';
  const chunks = buildSpeechSegments(longText, 0.95, 'ramah', 'teen');
  assert.ok(chunks.length >= 2);
  assert.ok(chunks.every((c) => c.text.length <= 140));
});

test('every curriculum, alphabet, and assessment audioText produces valid bounded speech segments', () => {
  const samples: string[] = [];
  for (const unit of ALL_UNITS) {
    for (const q of unit.questions) {
      if (q.audioText) samples.push(q.audioText);
    }
  }
  for (const item of ALPHABET_ITEMS) {
    samples.push(item.audioText);
  }
  for (const item of INITIAL_ASSESSMENT_ITEMS) {
    if (item.audioText) samples.push(item.audioText);
  }

  assert.ok(samples.length > 200, `Expected >200 audio samples, got ${samples.length}`);
  for (const sample of samples) {
    const segs = buildSpeechSegments(sample, 0.95, 'ceria', 'early');
    assert.ok(segs.length >= 1, `Empty segments for: ${sample}`);
    for (const seg of segs) {
      assert.ok(seg.text.trim().length > 0, `Blank segment for: ${sample}`);
      assert.ok(seg.rate >= 0.65 && seg.rate <= 1.25, `Rate out of range (${seg.rate}) for: ${sample}`);
      assert.ok(seg.pitch >= 0.8 && seg.pitch <= 1.2, `Pitch out of range (${seg.pitch}) for: ${sample}`);
    }
  }
});

test('ranks and selects Indonesian voices accurately across locale and persona preferences', () => {
  const en = { lang: 'en-US', name: 'Google US English', localService: true };
  const ms = { lang: 'ms-MY', name: 'Google Bahasa Melayu', localService: false };
  const idGoogle = { lang: 'id-ID', name: 'Google Bahasa Indonesia', localService: false };
  const idUnderscore = { lang: 'id_ID', name: 'Damayanti', localService: true };
  const idGadis = { lang: 'id-ID', name: 'Microsoft Gadis Online (Natural) - Indonesian', localService: false };
  const idArdi = { lang: 'id-ID', name: 'Microsoft Ardi Online (Natural) - Indonesian', localService: false };
  const idFemale = { lang: 'id-ID', name: 'Indonesian Female', localService: true };
  const idMale = { lang: 'id-ID', name: 'Indonesian Male', localService: true };

  assert.equal(scoreIndonesianVoice(en, 'ceria'), -1);
  assert.ok(scoreIndonesianVoice(idGoogle, 'ceria') > scoreIndonesianVoice(ms, 'ceria'));
  assert.ok(scoreIndonesianVoice(idUnderscore, 'ceria') > scoreIndonesianVoice(ms, 'ceria'));
  assert.equal(selectBestIndonesianVoice([en], 'ceria'), undefined);
  assert.equal(selectBestIndonesianVoice([en, ms, idGoogle], 'ceria')?.name, idGoogle.name);
  assert.equal(selectBestIndonesianVoice([idArdi, idGadis], 'ceria')?.name, idGadis.name);
  assert.equal(selectBestIndonesianVoice([idArdi, idGadis], 'ramah')?.name, idArdi.name);
  // Ensure "female" does not match "male" substring
  assert.equal(selectBestIndonesianVoice([idFemale, idMale], 'ramah')?.name, idMale.name);
  assert.equal(selectBestIndonesianVoice([idFemale, idMale], 'ceria')?.name, idFemale.name);
});

test('evaluateUpdateReload prevents reload loops and defers during active learning sessions', () => {
  assert.equal(
    evaluateUpdateReload({ hadController: false, activeSession: false, nowMs: 100_000, lastReloadMs: null }),
    'ignore',
  );
  assert.equal(
    evaluateUpdateReload({ hadController: true, activeSession: false, nowMs: 100_000, lastReloadMs: 95_000 }),
    'ignore',
  );
  assert.equal(
    evaluateUpdateReload({ hadController: true, activeSession: true, nowMs: 100_000, lastReloadMs: null }),
    'defer',
  );
  assert.equal(
    evaluateUpdateReload({ hadController: true, activeSession: false, nowMs: 100_000, lastReloadMs: 50_000 }),
    'reload',
  );
  assert.equal(
    evaluateUpdateReload({ hadController: true, activeSession: false, nowMs: 100_000, lastReloadMs: null }),
    'reload',
  );
});
