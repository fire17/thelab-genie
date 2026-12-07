import assert from 'node:assert/strict';
import { drawLayerFrames } from '../dist/layer-frames.js';

const near = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 1e-8,
  `${message}: ${actual} != ${expected}`);
const weights = [.47, .21, .13, .09, .06, .04];
const palette = ['#cfadff', '#a1d9f5', '#9de7d8'];
const labels = ['get a genie', 'make a wish', 'profit', 'create your reality', 'share the abundance', 'elevate & accend'];

// Capture final device-pixel locations rather than comparing the new helper's
// implementation to itself. The reference below is the former hero-local math.
function recordingContext(width, height) {
  let matrix = [1, 0, 0, 1, 0, 0], path = [];
  const strokes = [], text = [], clears = [];
  const point = (x, y) => [matrix[0] * x + matrix[2] * y + matrix[4],
    matrix[1] * x + matrix[3] * y + matrix[5]];
  return {
    canvas: {width, height}, strokes, text, clears,
    setTransform(...values) { matrix = values; },
    transform(a, b, c, d, e, f) {
      const [a0, b0, c0, d0, e0, f0] = matrix;
      matrix = [a0 * a + c0 * b, b0 * a + d0 * b,
        a0 * c + c0 * d, b0 * c + d0 * d, a0 * e + c0 * f + e0, b0 * e + d0 * f + f0];
    },
    clearRect(...rect) { clears.push({rect, matrix: [...matrix]}); },
    beginPath() { path = []; },
    moveTo(x, y) { path.push(point(x, y)); },
    lineTo(x, y) { path.push(point(x, y)); },
    stroke() { strokes.push({path: [...path], alpha: this.globalAlpha, color: this.strokeStyle, width: this.lineWidth}); },
    fillText(value, x, y) { text.push({value, point: point(x, y), alpha: this.globalAlpha,
      color: this.fillStyle, font: this.font, baseline: this.textBaseline}); },
  };
}

function oldHeroPoint(x, y, {width, height, pixelRatio, depth, separation, pointer}, index) {
  const d = index * depth;
  const cx = width * (width < 650 ? .56 : .73), cy = height * (width < 650 ? .66 : .50);
  const scale = 1 / (1 + d * .155), shear = separation * .075;
  const localX = x - cx, localY = y - cy;
  return [
    (cx - d * (width < 650 ? 5 : 12) + pointer.x * d * 5
      + scale * localX - shear * d * .36 * localY) * pixelRatio,
    (cy + d * 7 + pointer.y * d * 3
      - shear * d * .18 * localX + scale * localY) * pixelRatio,
  ];
}

for (const [width, height] of [[375, 780], [650, 610], [1348, 626], [1920, 730]]) {
  for (const depth of [0, .87, 1]) for (const separation of [.2, 1]) {
    for (const pointer of [{x: 0, y: 0}, {x: -1, y: 1}, {x: 1, y: -1}]) {
      const options = {width, height, pixelRatio: 2, layerCount: 6, depth, separation,
        pointer, brightness: .87, fade: .74, weights, palette, labels};
      const ctx = recordingContext(width * 2, height * 2);
      drawLayerFrames(ctx, options);
      assert.deepEqual(ctx.clears, [{rect: [0, 0, width * 2, height * 2], matrix: [1, 0, 0, 1, 0, 0]}]);
      assert.equal(ctx.strokes.length, 24, 'Four separate rectangle edges for each of six planes');
      assert.equal(ctx.text.length, 6);
      const x = width * (width < 650 ? .08 : .43), y = height * (width < 650 ? .43 : .12);
      const w = width * (width < 650 ? .83 : .5), h = height * (width < 650 ? .42 : .72);
      const points = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
      for (let drawOrder = 0; drawOrder < 6; drawOrder++) {
        const index = 5 - drawOrder;
        const opacity = weights[index] * options.brightness * 2.3 * options.fade;
        for (let edge = 0; edge < 4; edge++) {
          const stroke = ctx.strokes[drawOrder * 4 + edge];
          for (let end = 0; end < 2; end++) {
            const original = points[(edge + end) % 4];
            const expected = oldHeroPoint(...original, options, index);
            stroke.path[end].forEach((value, axis) => near(value, expected[axis], 'Original frame corner'));
          }
          near(stroke.alpha, separation * .32 * opacity, 'Original frame brightness');
          assert.equal(stroke.width, .65);
          assert.equal(stroke.color, palette[index % 3]);
        }
        const label = ctx.text[drawOrder];
        assert.equal(label.value, `step ${String(index + 1).padStart(2, '0')} / ${labels[index]}`);
        const expected = oldHeroPoint(x + 12, y + 17, options, index);
        label.point.forEach((value, axis) => near(value, expected[axis], 'Original label location'));
        near(label.alpha, separation * .85 * opacity, 'Original label brightness');
        assert.equal(label.color, palette[index % 3]);
        assert.equal(label.font, '8px "Genie Mono", monospace');
        assert.equal(label.baseline, 'alphabetic');
      }
    }
  }
}

for (const separation of [0, .01]) {
  const ctx = recordingContext(1348, 626);
  drawLayerFrames(ctx, {width: 1348, height: 626, pixelRatio: 1, layerCount: 6,
    depth: .87, separation, pointer: {x: 0, y: 0}, brightness: 1, fade: 1, weights, palette, labels});
  assert.equal(ctx.clears.length, 1, 'Reuniting still clears the former frames');
  assert.equal(ctx.strokes.length + ctx.text.length, 0, 'Reunited frames remain absent');
}

console.log('Hero frame geometry passed: exact original corners, labels, opacity, order and clearing on mobile/desktop, depth, separation and pointer movement.');
