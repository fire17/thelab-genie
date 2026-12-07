import assert from 'node:assert/strict';
import { recursive } from '../dist/effects-recursive.js';

const lattice = recursive.find(study => study.id === 8);
const hash = seed => {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return value - Math.floor(value);
};
const dt = 1.5 / 40; // Fine temporal sampling; a separate scenario covers 10× playback.

function capture(t, { w = 1348, h = 626, density = .45, layer = 0, depth = .32,
  characterTime, lifecycleTime } = {}) {
  const draws = [], glyphs = [], lines = [];
  lattice.render(null, {
    w, h, t, characterTime, lifecycleTime, density, layer, layerCount: 6, depth,
    pointer: { x: 0, y: 0 }, intensity: .65, hash,
    text: (glyph, x, y, alpha, color, size) => draws.push({ glyph, x, y, alpha, color, size }),
    line: (...line) => lines.push(line)
  });
  for (const glyph of draws) {
    assert.ok([glyph.x, glyph.y, glyph.alpha].every(Number.isFinite), 'Non-finite glyph');
    assert.ok(glyph.alpha >= 0 && glyph.alpha <= 1, 'Invalid opacity');
  }
  assert.equal(draws.length % 2, 0, 'A glyph crossfade lost one of its two components');
  for (let i = 0; i < draws.length; i += 2) {
    const a = draws[i], b = draws[i + 1];
    assert.deepEqual([a.x, a.y, a.color, a.size], [b.x, b.y, b.color, b.size],
      'Crossfade components must share the same geometry');
    const alpha = a.alpha + b.alpha;
    assert.ok(alpha <= 1 + 1e-12, 'Crossfade exceeded the instance opacity budget');
    const mix = {};
    if (alpha > 1e-12) {
      mix[a.glyph] = (mix[a.glyph] || 0) + a.alpha / alpha;
      mix[b.glyph] = (mix[b.glyph] || 0) + b.alpha / alpha;
    }
    glyphs.push({ x: a.x, y: a.y, color: a.color, size: a.size, alpha, mix });
  }
  for (const line of lines) assert.ok(line.every(Number.isFinite), 'Non-finite connection');
  return { glyphs, lines };
}

function mixDistance(a, b) {
  return [...new Set([...Object.keys(a), ...Object.keys(b)])]
    .reduce((sum, glyph) => sum + Math.abs((a[glyph] || 0) - (b[glyph] || 0)), 0);
}

function checkStep(before, after, label, relocations, step = dt, lifecycleStep = step) {
  assert.equal(after.glyphs.length, before.glyphs.length, `${label}: instance count changed`);
  let maxAlphaStep = 0, births = 0;
  for (let i = 0; i < before.glyphs.length; i++) {
    const a = before.glyphs[i], b = after.glyphs[i];
    const travel = Math.hypot(a.x - b.x, a.y - b.y);
    const alphaStep = Math.abs(a.alpha - b.alpha);
    maxAlphaStep = Math.max(maxAlphaStep, alphaStep);
    if (a.alpha <= .001 && b.alpha > .001) births++;
    if (travel > 20 * step || a.color !== b.color) {
      assert.ok(a.alpha < 1e-7 && b.alpha < 1e-7,
        `${label}: visible instance ${i} jumped or changed row`);
      relocations?.add(i);
    }
    assert.ok(alphaStep < 1.1 * lifecycleStep + .2 * step,
      `${label}: instance ${i} changed opacity abruptly`);
  }
  assert.ok(births < Math.max(4, before.glyphs.length * .07), `${label}: coordinated births`);
  return maxAlphaStep;
}

const results = [];
for (const scenario of [
  { name: 'desktop', w: 1348, h: 626, density: .45, seconds: 240 },
  { name: 'mobile', w: 390, h: 780, density: .45, seconds: 120 },
  { name: 'sparse', w: 1348, h: 626, density: .10, seconds: 70 },
  { name: 'dense', w: 1348, h: 626, density: 1, seconds: 70 },
  { name: '10x speed', w: 1348, h: 626, density: .45, seconds: 120, step: 10 / 40 }
]) {
  let previous = capture(0, scenario);
  let minVisible = Infinity, maxVisible = 0, maxAlphaStep = 0;
  const relocated = new Set();
  const step = scenario.step || dt;
  for (let frame = 1; frame <= Math.ceil(scenario.seconds / step); frame++) {
    const t = frame * step;
    const current = capture(t, scenario);
    maxAlphaStep = Math.max(maxAlphaStep,
      checkStep(previous, current, `${scenario.name} at ${t.toFixed(3)}s`, relocated, step));
    const visible = current.glyphs.filter(glyph => glyph.alpha > .035).length;
    minVisible = Math.min(minVisible, visible);
    maxVisible = Math.max(maxVisible, visible);
    assert.ok(visible > current.glyphs.length * .20, `${scenario.name}: the field emptied`);
    previous = current;
  }
  assert.ok(relocated.size > previous.glyphs.length * .90,
    `${scenario.name}: instances did not independently find new positions`);
  results.push({ scenario: scenario.name, minVisible, maxVisible,
    independentlyRelocated: relocated.size, maxOpacityStep: +maxAlphaStep.toFixed(5) });
}

// The old shared drift jumped at every cell / 4.2 seconds. Probe those exact
// moments independently of the new lifetimes so the original regression is caught.
for (const w of [390, 1348, 1920]) {
  const oldPeriod = Math.max(23, w / 37) / 4.2;
  for (let wrap = 1; wrap <= 40; wrap++) {
    const t = wrap * oldPeriod;
    checkStep(capture(t - .0001, { w }), capture(t + .0001, { w }),
      `old wrap ${w}/${wrap}`, undefined, .0002);
  }
}

for (const t of [0, 12, 49.125, 182.8]) {
  assert.deepEqual(capture(t), capture(t, { characterTime: t, lifecycleTime: t }),
    'Omitted character/lifecycle clocks no longer fall back to motion time');
  const clocks = { characterTime: t * .31 + 9, lifecycleTime: t * .7 + 12 };
  const coincident = capture(t, { ...clocks, depth: 0 });
  for (let layer = 1; layer < 6; layer++) {
    assert.deepEqual(capture(t, { ...clocks, depth: 0, layer }), coincident, 'Coincident layers diverged');
  }
  const delay = 5 * .8 * 2.1;
  assert.deepEqual(capture(t, { ...clocks, depth: .8, layer: 5 }),
    capture(t - delay, { depth: .8, characterTime: clocks.characterTime - delay,
      lifecycleTime: clocks.lifecycleTime - delay }), 'Layer history changed');
}

// Smoothness alone can pass a visually stationary field. Require readable travel
// even at the former slow playback speed, while proving symbol speed is independent.
for (const w of [390, 1348]) {
  for (const t of [12, 45, 180, 360]) {
    const clocks = { w, characterTime: 17.3, lifecycleTime: 27.25 };
    const a = capture(t, clocks), b = capture(t + 3 * .65, clocks);
    const movements = a.glyphs.flatMap((glyph, i) => {
      const next = b.glyphs[i];
      if (glyph.alpha > .001 && next.alpha > .001) {
        assert.ok(mixDistance(glyph.mix, next.mix) < 1e-10,
          'Moving the lattice also changed its symbol mix');
      }
      const dx = next.x - glyph.x;
      return glyph.alpha > .08 && next.alpha > .08
        && dx > 0 && dx < w / 2 ? [dx] : [];
    }).sort((x, y) => x - y);
    assert.ok(movements.length > a.glyphs.length * .20, 'Too few moving visible glyphs');
    assert.ok(movements[Math.floor(movements.length / 2)] > 5,
      `Memory lattice looks stationary at ${w}px / ${t}s`);
  }
}

// Advance only the character clock: the exact same field should morph in place.
for (const w of [390, 1348]) {
  for (const t of [12, 49.125, 182.8]) {
    const a = capture(t, { w, characterTime: 11.3, lifecycleTime: 31.7 });
    const b = capture(t, { w, characterTime: 28.3, lifecycleTime: 31.7 });
    let changed = 0;
    for (let i = 0; i < a.glyphs.length; i++) {
      const first = a.glyphs[i], next = b.glyphs[i];
      assert.deepEqual([first.x, first.y, first.color, first.size],
        [next.x, next.y, next.color, next.size], 'Symbol speed moved a glyph');
      assert.ok(Math.abs(first.alpha - next.alpha) < 1e-12,
        'Symbol speed changed the total instance opacity');
      if (first.alpha > .035 && mixDistance(first.mix, next.mix) > .05) changed++;
    }
    assert.ok(changed > a.glyphs.length * .15, 'The character clock did not visibly change symbols');
    assert.deepEqual(a.lines, b.lines, 'Symbol speed changed the lattice connections');
  }
}

// Sample symbol transitions tightly enough to distinguish crossfades from hard cuts.
let previousSymbols = capture(42, { characterTime: 0, lifecycleTime: 27.25 });
let blendedInstances = 0;
for (let frame = 1; frame <= 2000; frame++) {
  const current = capture(42, { characterTime: frame * .005, lifecycleTime: 27.25 });
  for (let i = 0; i < current.glyphs.length; i++) {
    const a = previousSymbols.glyphs[i], b = current.glyphs[i];
    if (b.alpha <= .035) continue;
    assert.ok(mixDistance(a.mix, b.mix) < .04, 'Character identity made a hard cut');
    if (Object.values(b.mix).filter(weight => weight > .05).length === 2) blendedInstances++;
  }
  previousSymbols = current;
}
assert.ok(blendedInstances > 100, 'No visible crossfades were exercised');

// Hold motion and symbols, then advance only the lifecycle. Individual births and
// relocations continue, but a frozen character clock keeps each instance's identity.
for (const w of [390, 1348]) {
  const clocks = { w, characterTime: 13.7 };
  let previous = capture(32.5, { ...clocks, lifecycleTime: 0 });
  const referenceMix = new Map(), relocated = new Set();
  for (let frame = 1; frame <= Math.ceil(80 / dt); frame++) {
    const current = capture(32.5, { ...clocks, lifecycleTime: frame * dt });
    checkStep(previous, current, `lifecycle only ${w}/${frame}`, relocated);
    let visible = 0;
    for (let i = 0; i < current.glyphs.length; i++) {
      const glyph = current.glyphs[i];
      if (glyph.alpha <= .035) continue;
      visible++;
      if (!referenceMix.has(i)) referenceMix.set(i, glyph.mix);
      assert.ok(mixDistance(referenceMix.get(i), glyph.mix) < 1e-10,
        'Lifecycle respawn changed a held symbol mix');
    }
    assert.ok(visible > current.glyphs.length * .20, 'Lifecycle-only playback emptied the field');
    previous = current;
  }
  assert.ok(relocated.size > previous.glyphs.length * .9, 'Lifecycle clock failed to respawn glyphs');
}

// Exercise 10× transport with a steady lifecycle, the actual independent-control use case.
for (const w of [390, 1348]) {
  let previous = capture(12, { w, characterTime: 19, lifecycleTime: 12 });
  const relocated = new Set();
  for (let frame = 1; frame <= 60 * 40; frame++) {
    const wallTime = frame / 40;
    const current = capture(12 + wallTime * 10,
      { w, characterTime: 19, lifecycleTime: 12 + wallTime });
    checkStep(previous, current, `10x transport / 1x lifecycle ${w}/${frame}`,
      relocated, 10 / 40, 1 / 40);
    assert.ok(current.glyphs.filter(glyph => glyph.alpha > .035).length > current.glyphs.length * .20,
      'Independent fast transport emptied the field');
    previous = current;
  }
}

console.table(results);
console.log('Passed: independent motion/symbol/lifecycle clocks, smooth symbol crossfades, 10× transport, independent fades, invisible relocation, no shared reset, and exact layer registration.');
