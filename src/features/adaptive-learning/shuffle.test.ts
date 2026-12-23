import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_UNITS, getUnitById } from '../../content/index';
import { INITIAL_ASSESSMENT_ITEMS } from '../../content/assessment';
import { ALPHABET_STAGES, buildAlphabetStageQuiz } from '../../content/alphabet';
import {
  buildSessionQueue,
  checkQuestionAnswer,
  getVisibleOptions,
  normalizeAnswer,
} from './engine';
import {
  countOptionWords,
  createBalancedSlotPicker,
  shuffleLetterTiles,
  shuffleOptionsBalanced,
  shuffleSortItems,
  syncAudioChoiceList,
} from './shuffle';

// Soal ejaan/spasi bahasa Indonesia yang memang sengaja menguji perbedaan jumlah kata (mis. "di rumah" vs "dirumah")
const INTENTIONAL_SPACING_IDS = new Set(['write-b3-q5', 'write-b6-q5', 'write-b6-q6']);

const POSITIONAL_HINT_RE =
  /\b(gambar|pilihan|opsi)\s+(pertama|kedua|ketiga|keempat|terakhir|paling\s+atas|paling\s+bawah)\b/i;

test('buildSessionQueue distributes correct answer slots evenly and varies across seeds', () => {
  const counts: Record<number, number> = { 0: 0, 1: 0, 2: 0 };
  let totalThreeOpt = 0;

  for (const unit of ALL_UNITS) {
    const qA = buildSessionQueue(unit, unit.difficulty, 'early', 'seed-alpha');
    for (const q of qA) {
      if (!q.options || q.options.length !== 3) continue;
      const correctIdx = q.options.findIndex(
        (o) => o.id === q.correctAnswer || normalizeAnswer(o.label) === normalizeAnswer(q.correctAnswer),
      );
      assert.ok(correctIdx >= 0 && correctIdx < 3, `Correct option missing in ${q.id}`);
      assert.equal(checkQuestionAnswer(q, q.options[correctIdx].id), true, `Answer check failed in ${q.id}`);
      counts[correctIdx] += 1;
      totalThreeOpt += 1;
    }
  }

  assert.ok(totalThreeOpt > 100, `Expected >100 3-option questions, got ${totalThreeOpt}`);
  for (const slot of [0, 1, 2]) {
    const share = counts[slot] / totalThreeOpt;
    assert.ok(
      share >= 0.25 && share <= 0.42,
      `Slot ${slot} share ${(share * 100).toFixed(1)}% out of [25%, 42%] (${JSON.stringify(counts)})`,
    );
  }

  // Different seeds must produce distinct option orders on a real unit
  const readA0 = getUnitById('read-a0');
  assert.ok(readA0, 'read-a0 unit must exist');
  const seenOrders = new Set<string>();
  for (let i = 0; i < 12; i += 1) {
    const queue = buildSessionQueue(readA0, 1, 'early', `run-${i}`);
    const firstChoice = queue.find((q) => q.options && q.options.length >= 3);
    assert.ok(firstChoice?.options);
    seenOrders.add(firstChoice.options.map((o) => o.id).join(','));
  }
  assert.ok(seenOrders.size >= 3, `Expected >=3 distinct orders across 12 seeds, got ${seenOrders.size}`);
});

test('createBalancedSlotPicker never outputs 3 identical slots in a row', () => {
  for (const seed of ['s1', 's2', 's3', 's4', 's5']) {
    const pick = createBalancedSlotPicker(seed);
    const seq = Array.from({ length: 60 }, () => pick(3));
    for (let i = 2; i < seq.length; i += 1) {
      assert.ok(
        !(seq[i] === seq[i - 1] && seq[i] === seq[i - 2]),
        `Found 3-in-a-row (${seq[i]}) at index ${i} for seed ${seed}`,
      );
    }
  }
});

test('shuffleOptionsBalanced preserves sequential generic labels (Gambar A/B/C) while moving visual and id', () => {
  const readA3 = getUnitById('read-a3');
  assert.ok(readA3);
  const q5 = readA3.questions.find((q) => q.id === 'read-a3-q5');
  assert.ok(q5?.options && q5.options.length === 3);
  const opts = q5.options;
  const origCorrect = opts.find((o) => o.id === q5.correctAnswer);
  assert.ok(origCorrect);

  for (const targetSlot of [0, 1, 2]) {
    const shuffled: typeof opts = shuffleOptionsBalanced(
      opts,
      (o: (typeof opts)[number]) => o.id === q5.correctAnswer,
      `generic-${targetSlot}`,
      targetSlot,
    );
    assert.deepEqual(
      shuffled.map((o) => o.label),
      ['Gambar A', 'Gambar B', 'Gambar C'],
    );
    assert.equal(shuffled[targetSlot].id, origCorrect.id);
    assert.deepEqual(shuffled[targetSlot].visual, origCorrect.visual);
    assert.equal(checkQuestionAnswer({ ...q5, options: shuffled }, shuffled[targetSlot].id), true);
  }
});

test('syncAudioChoiceList rewrites trailing Pilihan list to match shuffled labels', () => {
  const updated = syncAudioChoiceList(
    'Mana kata dengan suku kata pi? Pilihan: buku, pi-sang, atau meja.',
    [{ label: 'Meja' }, { label: 'pi-sang' }, { label: 'Buku' }],
  );
  assert.equal(updated, 'Mana kata dengan suku kata pi? Pilihan: meja, pisang, atau buku.');

  const untouched = syncAudioChoiceList('Dengarkan kata ini: mangga.', [
    { label: 'Bola' },
    { label: 'Mangga' },
  ]);
  assert.equal(untouched, 'Dengarkan kata ini: mangga.');
});

test('getVisibleOptions picks a seeded distractor and preserves relative order when reduced', () => {
  const readA0 = getUnitById('read-a0')!;
  const q = buildSessionQueue(readA0, 1, 'early', 'reduce-seed').find((x) => (x.options?.length ?? 0) === 3)!;
  const fullOrder = q.options!.map((o) => o.id);
  const seenDistractors = new Set<string>();

  for (let i = 0; i < 12; i += 1) {
    const reduced = getVisibleOptions(q, true, `d-${i}`);
    assert.equal(reduced.length, 2);
    const ids = reduced.map((o) => o.id);
    assert.ok(fullOrder.indexOf(ids[0]) < fullOrder.indexOf(ids[1]), 'Relative order must stay intact');
    const dist = ids.find((id) => id !== q.correctAnswer && id !== q.options!.find((o) => normalizeAnswer(o.label) === normalizeAnswer(q.correctAnswer))?.id);
    if (dist) seenDistractors.add(dist);
  }
  assert.equal(seenDistractors.size, 2, 'Reduced options should vary distractors across seeds');
});

test('shuffleSortItems mixes grouped items and shuffleLetterTiles avoids pre-solved answers', () => {
  for (const unit of ALL_UNITS) {
    const queue = buildSessionQueue(unit, unit.difficulty, 'early', 'mix-check');
    for (const q of queue) {
      if (q.sortItems && q.sortItems.length >= 4) {
        const uniqueGroups = new Set(q.sortItems.map((i) => i.groupId)).size;
        let transitions = 0;
        for (let i = 1; i < q.sortItems.length; i += 1) {
          if (q.sortItems[i].groupId !== q.sortItems[i - 1].groupId) transitions += 1;
        }
        assert.ok(
          transitions >= uniqueGroups,
          `sort_group ${q.id} looks grouped (${transitions} transitions for ${uniqueGroups} groups)`,
        );
      }
      if ((q.type === 'arrange_letters' || q.type === 'build_word') && q.letters && q.letters.length >= 2) {
        const target = q.correctAnswer.replace(/\s+/g, '').toLowerCase();
        assert.notEqual(
          q.letters.join('').toLowerCase(),
          target,
          `Letter tiles in ${q.id} must not start already solved`,
        );
      }
    }
  }

  // Direct helper checks
  const tiles = shuffleLetterTiles(['B', 'O', 'L', 'A'], 'bola', 'tile-seed');
  assert.notEqual(tiles.join('').toLowerCase(), 'bola');
  assert.deepEqual([...tiles].sort(), ['A', 'B', 'L', 'O']);

  const grouped = [
    { id: '1', groupId: 'a' },
    { id: '2', groupId: 'a' },
    { id: '3', groupId: 'b' },
    { id: '4', groupId: 'b' },
  ];
  const mixed = shuffleSortItems(grouped, 'sort-seed');
  let t = 0;
  for (let i = 1; i < mixed.length; i += 1) if (mixed[i].groupId !== mixed[i - 1].groupId) t += 1;
  assert.ok(t >= 2);
});

test('buildAlphabetStageQuiz balances option positions and varies across runSeeds', () => {
  const counts: Record<number, number> = { 0: 0, 1: 0, 2: 0 };
  let total = 0;
  for (let r = 0; r < 10; r += 1) {
    for (const stage of ALPHABET_STAGES) {
      for (const mode of ['reading', 'writing'] as const) {
        const items = buildAlphabetStageQuiz(stage, mode, `alpha-${r}`);
        for (const item of items) {
          if (item.kind === 'match_case') continue;
          const idx = item.options.findIndex((o) => o.id === item.correctId);
          assert.ok(idx >= 0 && idx < 3, `Invalid correctId in ${item.id}`);
          counts[idx] += 1;
          total += 1;
        }
      }
    }
  }
  for (const slot of [0, 1, 2]) {
    const share = counts[slot] / total;
    assert.ok(share >= 0.25 && share <= 0.42, `Alphabet slot ${slot} skewed: ${JSON.stringify(counts)}`);
  }

  const stage1 = ALPHABET_STAGES[0];
  const orders = new Set<string>();
  for (let r = 0; r < 10; r += 1) {
    const q0 = buildAlphabetStageQuiz(stage1, 'reading', `vary-${r}`)[0];
    if (q0.kind !== 'match_case') orders.add(q0.options.map((o) => o.id).join(','));
  }
  assert.ok(orders.size >= 3, `Expected >=3 alphabet quiz option orders, got ${orders.size}`);
});

test('content audit: answer options have balanced word counts and no positional hints', () => {
  const uneven: string[] = [];
  const positional: string[] = [];
  let correctSum = 0;
  let correctCount = 0;
  let distractorSum = 0;
  let distractorCount = 0;

  const auditOptions = (
    id: string,
    options: readonly { id: string; label: string }[],
    correctAnswer: string,
  ) => {
    const wordCounts = options.map((o) => countOptionWords(o.label));
    if (!INTENTIONAL_SPACING_IDS.has(id)) {
      const min = Math.min(...wordCounts);
      const max = Math.max(...wordCounts);
      if (max - min > 1) {
        uneven.push(`${id}: [${options.map((o, i) => `${o.label}(${wordCounts[i]})`).join(' | ')}]`);
      }
      options.forEach((o, i) => {
        const isCorrect = o.id === correctAnswer || normalizeAnswer(o.label) === normalizeAnswer(correctAnswer);
        if (isCorrect) {
          correctSum += wordCounts[i];
          correctCount += 1;
        } else {
          distractorSum += wordCounts[i];
          distractorCount += 1;
        }
      });
    }
  };

  for (const unit of ALL_UNITS) {
    for (const q of unit.questions) {
      if (q.options && q.options.length >= 2) {
        auditOptions(q.id, q.options, q.correctAnswer);
      }
      for (const [field, text] of [
        ['hint', q.hint],
        ['stepHint', q.stepHint],
        ['explanation', q.explanation],
      ] as const) {
        if (text && POSITIONAL_HINT_RE.test(text)) {
          positional.push(`${q.id}.${field}: "${text}"`);
        }
      }
    }
  }

  for (const item of INITIAL_ASSESSMENT_ITEMS) {
    auditOptions(item.id, item.options, item.correctAnswer);
    if (item.hint && POSITIONAL_HINT_RE.test(item.hint)) {
      positional.push(`${item.id}.hint: "${item.hint}"`);
    }
  }

  assert.deepEqual(uneven, [], `Uneven option word counts:\n${uneven.join('\n')}`);
  assert.deepEqual(positional, [], `Positional hints/explanations found:\n${positional.join('\n')}`);

  const avgCorrect = correctSum / correctCount;
  const avgDistractor = distractorSum / distractorCount;
  assert.ok(
    Math.abs(avgCorrect - avgDistractor) <= 0.15,
    `Average option word counts skewed: correct=${avgCorrect.toFixed(2)}, distractor=${avgDistractor.toFixed(2)}`,
  );
});
