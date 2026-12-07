import assert from 'node:assert/strict';
import { fieldGeometry, layerTransform } from '../dist/field-geometry.js';

// A separated back plane must cover every canvas corner even at maximum depth,
// pointer displacement, and shear. Test intermediate settings too: bounds stay
// fixed while the controls animate, so cells cannot be reseeded on each frame.
for (const [width, height] of [[320, 740], [390, 844], [1348, 926], [1920, 1080]]) {
  const geometry = fieldGeometry(width, height);
  assert.equal(geometry.canvasWidth, width * 1.5);
  const {left, right, top, bottom} = geometry.bounds;
  for (let layer = 0; layer < 6; layer++) for (const depth of [0, .13, .37, .59, .87, 1]) {
    for (const separation of [0, .19, .51, .83, 1]) for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) {
      const m = layerTransform(width, height, layer * depth, separation, {x, y});
      const determinant = m.a * m.d - m.b * m.c;
      for (const screenX of [-width * .25, width * 1.25]) for (const screenY of [0, height]) {
        const dx = screenX - m.e, dy = screenY - m.f;
        const wx = (m.d * dx - m.c * dy) / determinant;
        const wy = (-m.b * dx + m.a * dy) / determinant;
        assert.ok(wx >= left + 38 && wx <= right - 38, 'Horizontal edge fade entered the drawing surface');
        assert.ok(wy >= top + 4 && wy <= bottom - 4, 'A transformed plane failed to cover the page vertically');
      }
    }
  }
  const identity = layerTransform(width, height, 0, 1, {x: 1, y: -1});
  assert.deepEqual([identity.a, identity.d, identity.e, identity.f], [1, 1, 0, 0]);
}
console.log('Field geometry passed: full six-plane coverage, offscreen fades, stable domains, and 150% canvas width on mobile and desktop.');
