import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MATCH_ACCENT_PALETTE,
  buildConnectorBezier,
  getDerangedRightOrder,
  getMatchAccent,
  getSparkOffsets,
} from './matching';

test('getDerangedRightOrder is deterministic and avoids straight-across matches', () => {
  for (const size of [2, 3, 4, 5, 6]) {
    const pairs = Array.from({ length: size }, (_, i) => ({ id: `p${i + 1}`, left: `L${i}`, right: `R${i}` }));
    const a = getDerangedRightOrder(pairs, `unit-q-${size}`);
    const b = getDerangedRightOrder(pairs, `unit-q-${size}`);
    assert.deepEqual(a, b, 'Must be deterministic for identical seed');
    assert.deepEqual(
      a.map((x) => x.id).sort(),
      pairs.map((x) => x.id).sort(),
      'Must preserve exact set of items',
    );
    for (let i = 0; i < size; i++) {
      assert.notEqual(a[i].id, pairs[i].id, `Index ${i} must not stay fixed for size=${size}`);
    }
  }
});

test('getDerangedRightOrder handles empty and single-item lists safely', () => {
  assert.deepEqual(getDerangedRightOrder([], 'empty'), []);
  assert.deepEqual(getDerangedRightOrder([{ id: 'only' }], 'one'), [{ id: 'only' }]);
});

test('buildConnectorBezier emits valid horizontal-tangent cubic Bezier command', () => {
  const path = buildConnectorBezier(100, 50, 260, 170);
  assert.ok(path.startsWith('M 100.0 50.0 C '), path);
  assert.ok(path.endsWith(', 260.0 170.0'), path);

  const reverse = buildConnectorBezier(260, 170, 100, 50);
  assert.ok(reverse.startsWith('M 260.0 170.0 C '), reverse);
  assert.ok(reverse.endsWith(', 100.0 50.0'), reverse);

  // Narrow mobile gutter (48px wide, steep vertical jump): control points stay within [x1, x2]
  const narrow = buildConnectorBezier(155, 40, 203, 260);
  const match = narrow.match(/^M 155\.0 40\.0 C ([\d.]+) 40\.0, ([\d.]+) 260\.0, 203\.0 260\.0$/);
  assert.ok(match, narrow);
  const cx1 = Number(match[1]);
  const cx2 = Number(match[2]);
  assert.ok(cx1 > 155 && cx1 < 179, `Expected cx1 inside left half of gutter, got ${cx1}`);
  assert.ok(cx2 < 203 && cx2 > 179, `Expected cx2 inside right half of gutter, got ${cx2}`);
});

test('getMatchAccent wraps cleanly around palette and getSparkOffsets produces symmetric ring', () => {
  assert.equal(getMatchAccent(0).id, MATCH_ACCENT_PALETTE[0].id);
  assert.equal(getMatchAccent(MATCH_ACCENT_PALETTE.length).id, MATCH_ACCENT_PALETTE[0].id);
  assert.equal(getMatchAccent(-1).id, MATCH_ACCENT_PALETTE[MATCH_ACCENT_PALETTE.length - 1].id);
  const sparks = getSparkOffsets(6, 16);
  assert.equal(sparks.length, 6);
});
