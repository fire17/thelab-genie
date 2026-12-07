import assert from 'node:assert/strict';
import { recursive } from '../dist/effects-recursive.js';

const lattice = recursive.find(study => study.id === 8);
const hash = seed => {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return value - Math.floor(value);
};
const near = (a, b, message) => assert.ok(Math.abs(a - b) < 1e-9, message);

function capture(t, {w = 1348, h = 626, density = 1, layer = 0, depth = .87,
  characterTime = 17.3, lifecycleTime = 28.3, bounds} = {}) {
  const text = [], lines = [];
  lattice.render(null, {w, h, t, density, layer, depth, characterTime, lifecycleTime,
    bounds, hash, text: (...draw) => text.push(draw), line: (...line) => lines.push(line)});
  const glyphs = [];
  for (let i = 0; i < text.length; i += 2) {
    const a = text[i], b = text[i + 1];
    glyphs.push({x: a[1], y: a[2], alpha: a[3] + b[3], color: a[4], size: a[5],
      symbols: [a[0], b[0]], weights: [a[3], b[3]]});
  }
  return {glyphs, lines};
}

const results = [];
for (const w of [390, 1348]) {
  const bounds = {left: -w * .25, right: w * 1.25, width: w * 1.5};
  const settings = {w, bounds};
  const expanded = capture(12, settings);
  const legacy = capture(12, {w});
  const toRight = capture(15, settings);
  const legacyRight = capture(15, {w});
  const negative = expanded.glyphs.filter(glyph => glyph.x < 0 && glyph.alpha > .035);
  const beyond = expanded.glyphs.filter(glyph => glyph.x > w && glyph.alpha > .035);
  assert.ok(negative.length > 4, `${w}: no living instances before the left screen edge`);
  assert.ok(beyond.length > 4, `${w}: no living instances beyond the right screen edge`);
  assert.ok(expanded.glyphs.every(glyph => glyph.size === 8.5), 'Overscan resized the characters');
  // Both worlds now include fully populated invisible recycling margins. On a
  // narrow screen that fixed reserve makes the total-count ratio less than 1.5.
  assert.ok(expanded.glyphs.length / legacy.glyphs.length > 1.3,
    'Extended area did not receive enough instances to preserve density');
  assert.ok(expanded.glyphs.length / legacy.glyphs.length < 1.7,
    'Extended area added excessive density');

  // Original instances keep the same speed, drift, vertical geometry and glyph
  // clock. Only their wider world positions and offscreen boundaries change.
  let matchingTransport = 0;
  for (let id = 0; id < legacy.glyphs.length; id++) {
    const a = expanded.glyphs[id], b = toRight.glyphs[id];
    const oldA = legacy.glyphs[id], oldB = legacyRight.glyphs[id];
    const dx = b.x - a.x, oldDx = oldB.x - oldA.x;
    if (dx > 0 && oldDx > 0) {
      near(dx, oldDx, `${w}: extending the field changed motion speed`);
      matchingTransport++;
    }
    near(a.y, oldA.y, 'Overscan changed row motion');
    assert.deepEqual(a.symbols, oldA.symbols, 'Overscan changed the independent character clock');
  }
  assert.ok(matchingTransport > legacy.glyphs.length * .9, 'Transport comparison missed most instances');
  assert.deepEqual(capture(12, {w}), capture(12, {w, bounds: {left: 0, right: w, width: w}}),
    'No-overscan callers lost their previous field geometry');

  // Freeze lifecycle and character time to isolate transport. Screen crossings
  // must keep their current opacity; only the enlarged world's ends can wrap.
  let before = capture(0, settings);
  let leftEntries = 0, rightExits = 0, invisibleWraps = 0;
  for (let frame = 1; frame <= 3600; frame++) {
    const after = capture(frame * .25, settings);
    for (let id = 0; id < before.glyphs.length; id++) {
      const a = before.glyphs[id], b = after.glyphs[id];
      if (b.x - a.x < -bounds.width / 2) {
        assert.equal(a.alpha, 0, 'An instance recycled before fading out offscreen');
        assert.equal(b.alpha, 0, 'An instance reappeared visibly at its wrap point');
        invisibleWraps++;
      }
      for (const edge of [0, w]) {
        if (a.x < edge && b.x >= edge && a.alpha > .035) {
          near(a.alpha, b.alpha, 'The screen edge faded an already living instance');
          assert.deepEqual(a.symbols, b.symbols, 'Crossing the screen edge reseeded identity');
          near(a.weights[0], b.weights[0], 'The screen edge changed symbol blending');
          if (edge === 0) leftEntries++; else rightExits++;
        }
      }
    }
    before = after;
  }
  assert.ok(leftEntries > 10 && rightExits > 10, `${w}: insufficient continuous screen crossings`);
  assert.ok(invisibleWraps >= expanded.glyphs.length, `${w}: extended recycling was not exercised`);

  const coincident = capture(42, {...settings, depth: 0});
  for (let layer = 1; layer < 6; layer++) {
    assert.deepEqual(capture(42, {...settings, depth: 0, layer}), coincident,
      'Overscan broke exact registration when layers reunite');
  }
  const delay = 5 * .87 * 2.1;
  assert.deepEqual(capture(42, {...settings, layer: 5}), capture(42 - delay,
    {...settings, characterTime: 17.3 - delay, lifecycleTime: 28.3 - delay}),
  'Extended layers no longer sample the same earlier history');

  const symbolsChanged = capture(42, {...settings, characterTime: 35.7});
  const heldSymbols = capture(42, settings);
  heldSymbols.glyphs.forEach((a, id) => {
    const b = symbolsChanged.glyphs[id];
    assert.deepEqual([a.x, a.y, a.size], [b.x, b.y, b.size],
      'Character speed changed extended-field transport or lifetime');
    near(a.alpha, b.alpha, 'Character speed changed total instance opacity');
  });
  assert.deepEqual(heldSymbols.lines, symbolsChanged.lines,
    'Changing symbols changed extended-field connections');

  // Hold independent lifetimes fixed and follow the transport through several
  // complete circuits. Ignore opacity here to isolate a structurally unspawned
  // band from the intentional, independently fading sparse instances. The old
  // longer wrap period created 119px / 201px holes on mobile / desktop.
  const cell = w * .92 / Math.max(8, Math.floor(w * .92 / Math.max(23, w / 37)));
  let worstEmptyBand = 0;
  for (let motion = 0; motion <= 1000; motion += 5) {
    const points = [0, ...capture(motion, settings).glyphs.map(glyph => glyph.x)
      .filter(x => x > 0 && x < w), w].sort((a, b) => a - b);
    for (let i = 1; i < points.length; i++) {
      worstEmptyBand = Math.max(worstEmptyBand, points[i] - points[i - 1]);
    }
  }
  assert.ok(worstEmptyBand < cell * 2,
    `${w}: transport introduced an empty vertical band ${worstEmptyBand.toFixed(1)}px wide`);

  // Extending vertical world bounds adds rows instead of stretching 11 rows
  // across a taller page. Cover both limits, including the drifting edge rows.
  const h = 844, top = -250, bottom = h + 250;
  const fullField = capture(42, {w, h, bounds: {...bounds, top, bottom}});
  assert.ok(fullField.glyphs.some(glyph => glyph.y < top), 'No population above the vertical world');
  assert.ok(fullField.glyphs.some(glyph => glyph.y > bottom), 'No population below the vertical world');
  const ys = [top, ...fullField.glyphs.map(glyph => glyph.y)
    .filter(y => y > top && y < bottom), bottom].sort((a, b) => a - b);
  const largestRowGap = Math.max(...ys.slice(1).map((y, i) => y - ys[i]));
  assert.ok(largestRowGap < h * .74 / 10 * 1.2, 'Page-height coverage stretched or skipped rows');
  const noVerticalBounds = capture(42, {w, h, bounds});
  assert.ok(fullField.glyphs.length > noVerticalBounds.glyphs.length * 1.8,
    'Added vertical area lost character density');
  results.push({width: w, liveBeforeScreen: negative.length, liveAfterScreen: beyond.length,
    leftEntries, rightExits, invisibleWraps, worstEmptyBand: +worstEmptyBand.toFixed(2)});
}

console.table(results);
console.log('Overscan passed: seamless population across repeated wraps, full-height rows, continuous screen entry, invisible recycling, original motion/size/density, independent symbols and exact layer history.');
