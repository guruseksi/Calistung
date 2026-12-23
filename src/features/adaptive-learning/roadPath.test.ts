import test from 'node:test';
import assert from 'node:assert/strict';
import { UNITS_BY_DOMAIN } from '../../content/index';
import {
  MAP_WIDTH,
  buildCubicSegments,
  buildRoadFlowChevrons,
  buildSmoothRoadPath,
  computeRoadLayout,
  evalCubicPoint,
  evalCubicTangent,
} from './roadPath';

test('roadPath produces C1-continuous tangents on writing (9) and reading (11) roadmaps', () => {
  for (const domain of ['writing', 'reading', 'numeracy'] as const) {
    const units = UNITS_BY_DOMAIN[domain];
    const layout = computeRoadLayout(units);
    const segments = buildCubicSegments(layout.points);

    assert.equal(layout.points.length, units.length);
    assert.equal(segments.length, units.length - 1);

    for (let i = 1; i < segments.length; i++) {
      const prevEnd = evalCubicTangent(segments[i - 1], 1);
      const nextStart = evalCubicTangent(segments[i], 0);
      const dot = prevEnd.x * nextStart.x + prevEnd.y * nextStart.y;
      assert.ok(
        dot > 0.999,
        `${domain} junction ${i} tangent discontinuity: dot=${dot.toFixed(5)}`,
      );
    }
  }
});

test('roadPath keeps all sampled curve points strictly inside horizontal safe margin', () => {
  for (const domain of ['writing', 'reading', 'numeracy'] as const) {
    const layout = computeRoadLayout(UNITS_BY_DOMAIN[domain]);
    const segments = buildCubicSegments(layout.points);

    for (const seg of segments) {
      for (let step = 0; step <= 20; step++) {
        const pt = evalCubicPoint(seg, step / 20);
        assert.ok(
          pt.x >= 24 && pt.x <= MAP_WIDTH - 24,
          `${domain} point x=${pt.x.toFixed(2)} outside [24, ${MAP_WIDTH - 24}]`,
        );
        assert.ok(pt.y >= 0 && pt.y <= layout.height);
      }
    }
  }
});

test('roadPath handles 0, 1, and 2 node edge cases cleanly', () => {
  assert.deepEqual(buildCubicSegments([]), []);
  assert.equal(buildSmoothRoadPath([]), '');
  assert.deepEqual(buildRoadFlowChevrons([]), []);

  const one = computeRoadLayout(UNITS_BY_DOMAIN.writing.slice(0, 1));
  assert.equal(buildCubicSegments(one.points).length, 0);
  assert.ok(buildSmoothRoadPath(one.points).startsWith('M '));

  const two = computeRoadLayout(UNITS_BY_DOMAIN.writing.slice(0, 2));
  assert.equal(buildCubicSegments(two.points).length, 1);
  assert.ok(buildSmoothRoadPath(two.points).includes(' C '));
});

test('buildRoadFlowChevrons generates non-empty guides with >= 56px node clearance', () => {
  const layout = computeRoadLayout(UNITS_BY_DOMAIN.reading);
  const chevrons = buildRoadFlowChevrons(layout.points, 56);
  assert.ok(chevrons.length > 0, 'expected non-empty flow chevrons');

  for (const c of chevrons) {
    for (const node of layout.points) {
      const dist = Math.hypot(node.x - c.x, node.y - c.y);
      assert.ok(dist >= 56 - 1e-6, `chevron too close to node ${node.index}: ${dist.toFixed(2)}`);
    }
  }
});
