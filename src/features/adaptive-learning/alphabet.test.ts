import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALPHABET_ITEMS,
  ALPHABET_STAGES,
  buildAlphabetStageQuiz,
  countCompletedReadingLetters,
  countCompletedWritingLetters,
  getAlphabetLetter,
  getStageLetters,
  mergeAlphabetProgress,
} from '../../content/alphabet';
import {
  LETTER_STROKES_LOWER,
  LETTER_STROKES_UPPER,
  computeStrokeCoverage,
  getLetterStrokes,
  glyphToCanvas,
  isDotStroke,
} from '../../content/alphabetStrokes';

test('ALPHABET_ITEMS contains all 26 unique sorted letters A-Z with valid Indonesian fields', () => {
  assert.equal(ALPHABET_ITEMS.length, 26);
  const expected = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  assert.deepEqual(
    ALPHABET_ITEMS.map((item) => item.upper),
    expected
  );

  for (let i = 0; i < ALPHABET_ITEMS.length; i += 1) {
    const item = ALPHABET_ITEMS[i];
    assert.equal(item.lower, item.upper.toLowerCase());
    assert.equal(item.index, i + 1);
    assert.ok(item.phonetic.length > 0, `phonetic missing for ${item.upper}`);
    assert.ok(item.audioText.length > 0, `audioText missing for ${item.upper}`);
    assert.ok(item.readingTip.length > 5, `readingTip missing for ${item.upper}`);
    assert.ok(item.writingTip.length > 5, `writingTip missing for ${item.upper}`);
    assert.ok(item.upperSteps.length >= 1, `upperSteps missing for ${item.upper}`);
    assert.ok(item.lowerSteps.length >= 1, `lowerSteps missing for ${item.upper}`);
    assert.equal(item.syllables.length, 5, `syllables length for ${item.upper}`);
    assert.equal(item.exampleWord[0].toLowerCase(), item.lower, `exampleWord mismatch for ${item.upper}`);
    for (const extra of item.extraWords) {
      assert.equal(extra[0].toLowerCase(), item.lower, `extraWord "${extra}" mismatch for ${item.upper}`);
    }
  }
});

test('ALPHABET_STAGES partition all 26 letters with no duplicates or gaps', () => {
  assert.equal(ALPHABET_STAGES.length, 5);
  const seen = new Set<string>();
  for (const stage of ALPHABET_STAGES) {
    assert.ok(stage.letters.length >= 5);
    for (const ch of stage.letters) {
      assert.equal(seen.has(ch), false, `duplicate letter ${ch} in stages`);
      seen.add(ch);
      assert.equal(getAlphabetLetter(ch).stageId, stage.id);
    }
    assert.equal(getStageLetters(stage.id).length, stage.letters.length);
  }
  assert.equal(seen.size, 26);
});

test('All 52 stroke definitions (A-Z and a-z) exist and stay inside clean notebook bounds', () => {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  assert.equal(Object.keys(LETTER_STROKES_UPPER).length, 26);
  assert.equal(Object.keys(LETTER_STROKES_LOWER).length, 26);

  const ascenders = new Set(['b', 'd', 'f', 'h', 'k', 'l']);
  const descenders = new Set(['g', 'j', 'p', 'q', 'y']);
  const shortBody = new Set(['a', 'c', 'e', 'i', 'm', 'n', 'o', 'r', 's', 'u', 'v', 'w', 'x', 'z']);

  for (const upper of letters) {
    const lower = upper.toLowerCase();
    for (const ch of [upper, lower]) {
      const strokes = getLetterStrokes(ch);
      assert.ok(strokes && strokes.length >= 1, `missing strokes for ${ch}`);
      let minY = Infinity;
      let maxY = -Infinity;
      let bodyMinY = Infinity;

      for (const stroke of strokes) {
        assert.ok(stroke.length >= 2, `stroke too short in ${ch}`);
        const isDot = isDotStroke(stroke);
        for (const pt of stroke) {
          assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.y), `non-finite point in ${ch}`);
          assert.ok(pt.x >= 0.08 && pt.x <= 0.92, `x out of bounds (${pt.x}) in ${ch}`);
          assert.ok(pt.y >= 0.14 && pt.y <= 0.92, `y out of bounds (${pt.y}) in ${ch}`);
          minY = Math.min(minY, pt.y);
          maxY = Math.max(maxY, pt.y);
          if (!isDot) {
            bodyMinY = Math.min(bodyMinY, pt.y);
          }
        }
      }

      if (ch === upper) {
        assert.ok(minY <= 0.22 && maxY >= 0.68, `uppercase ${ch} height [${minY}, ${maxY}]`);
      } else if (ascenders.has(ch)) {
        assert.ok(minY <= 0.22 && maxY >= 0.68, `ascender ${ch} height [${minY}, ${maxY}]`);
      } else if (ch === 't') {
        assert.ok(minY <= 0.3 && maxY >= 0.68, `t height [${minY}, ${maxY}]`);
      } else if (descenders.has(ch)) {
        assert.ok(maxY >= 0.82, `descender ${ch} maxY ${maxY}`);
      } else if (shortBody.has(ch)) {
        assert.ok(bodyMinY >= 0.4 && maxY <= 0.76, `short lowercase ${ch} [${bodyMinY}, ${maxY}]`);
      }
    }
  }
});

test('computeStrokeCoverage scores empty, exact, and far-off traces accurately', () => {
  const strokes = getLetterStrokes('A')!;
  const w = 640;
  const h = 360;

  assert.equal(computeStrokeCoverage(strokes, [], w, h), 0);

  const exactUser = strokes.map((stroke) =>
    stroke.map((pt) => {
      const cp = glyphToCanvas(pt, w, h);
      return { x: cp.x / w, y: cp.y / h };
    })
  );
  const exactScore = computeStrokeCoverage(strokes, exactUser, w, h);
  assert.ok(exactScore >= 0.95 && exactScore <= 1, `expected >= 0.95, got ${exactScore}`);

  const farOff = [
    [
      { x: 0.02, y: 0.05 },
      { x: 0.08, y: 0.08 },
    ],
  ];
  const farScore = computeStrokeCoverage(strokes, farOff, w, h);
  assert.ok(farScore >= 0 && farScore <= 0.1, `expected <= 0.1, got ${farScore}`);
});

test('mergeAlphabetProgress tracks reading and paired upper+lower writing without duplicates', () => {
  let prog = mergeAlphabetProgress(undefined, { type: 'mark_read', letters: ['a', 'A', 'I'] });
  assert.deepEqual(prog.readLetters, ['A', 'I']);
  assert.equal(countCompletedReadingLetters(prog), 2);

  prog = mergeAlphabetProgress(prog, { type: 'mark_written_upper', letter: 'a' });
  assert.equal(countCompletedWritingLetters(prog), 0);

  prog = mergeAlphabetProgress(prog, { type: 'mark_written_lower', letter: 'A' });
  assert.equal(countCompletedWritingLetters(prog), 1);

  prog = mergeAlphabetProgress(prog, { type: 'complete_stage_reading', stageId: 'stage-1' });
  assert.equal(countCompletedReadingLetters(prog), 5);
  assert.deepEqual(prog.completedStagesReading, ['stage-1']);
});

test('buildAlphabetStageQuiz produces 4 unambiguous questions per stage for both modes', () => {
  for (const stage of ALPHABET_STAGES) {
    for (const mode of ['reading', 'writing'] as const) {
      const quiz = buildAlphabetStageQuiz(stage, mode);
      assert.equal(quiz.length, 4);
      const ids = new Set<string>();
      for (const q of quiz) {
        assert.equal(ids.has(q.id), false);
        ids.add(q.id);
        if (q.kind === 'match_case') {
          assert.ok(q.pairs.length >= 2);
          for (const pair of q.pairs) {
            assert.equal(pair.right, pair.left.toLowerCase());
          }
        } else {
          assert.ok(q.options.length >= 3);
          assert.ok(q.options.some((o) => o.id === q.correctId));
          const optIds = new Set(q.options.map((o) => o.id));
          assert.equal(optIds.size, q.options.length);
          if (q.kind === 'shape_pick') {
            const targetGroup = getAlphabetLetter(q.targetUpper).heightGroup;
            const sameGroup = q.options.filter((o) => getAlphabetLetter(o.id).heightGroup === targetGroup);
            assert.equal(sameGroup.length, 1, `ambiguous shape_pick in ${stage.id}`);
          }
        }
      }
    }
  }
});
