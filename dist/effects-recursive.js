/* Six advanced typographic fields. All positions are CSS pixels; the host
   supplies the optical layer transforms, palette and density-independent fade. */

const TAU = Math.PI * 2;
const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
const fract = n => n - Math.floor(n);
const smooth = n => { n = clamp(n); return n * n * (3 - 2 * n); };
const pulse = (n, a = 0.13, b = 0.20) => smooth(n / a) * smooth((1 - n) / b);
const pointer = e => ({
  x: clamp(e.pointer?.x || 0, -1, 1),
  y: clamp(e.pointer?.y || 0, -1, 1)
});
const time = (e, delay = 1.4) => e.t - e.layer * e.depth * delay;
const symbols = '.:+-=<>[]{}01';

// Changes of identity resolve over a gentle overlap instead of a noise frame.
function resolvedGlyph(e, seed, t, x, y, alpha, color, size = 9, alphabet = symbols) {
  const tick = Math.floor(t);
  const mix = smooth((fract(t) - 0.72) / 0.28);
  const first = alphabet[Math.floor(e.hash(seed + tick * 719) * alphabet.length)];
  const next = alphabet[Math.floor(e.hash(seed + (tick + 1) * 719) * alphabet.length)];
  e.text(first, x, y, alpha * (1 - mix), color, size);
  if (mix > 0.001) e.text(next, x, y, alpha * mix, color, size);
}

function typeFragment(e, text, x, y, progress, alpha, color = 0, size = 9) {
  const visible = Math.min(text.length, Math.floor(progress * (text.length + 5)));
  if (visible > 0) e.text(text.slice(0, visible), x, y, alpha, color, size);
  // A tiny, breathing underscore. Its position holds after the phrase resolves.
  const caret = alpha * (0.24 + 0.24 * Math.cos(progress * TAU * 2));
  e.text('_', x + visible * size * 0.602, y, caret, color, size);
}

function recursiveSyntax(ctx, e) {
  const t = time(e, 1.75);
  const n = 5 + Math.round(e.density * 7);
  const phrases = [
    'recur( memory )', 'f( f( x ) )', 'attend( q, k )',
    '[ thought [ thought ] ]', 'return self( t + 1 )',
    '{ context: context }', 'depth = depth + 1', 'recur( light )'
  ];
  for (let i = 0; i < n; i++) {
    const period = 15 + e.hash(i * 13 + 4) * 9;
    const p = fract((t + e.hash(i * 31 + 8) * period) / period);
    const envelope = pulse(p, 0.11, 0.22);
    const x = e.w * (0.10 + e.hash(i * 71 + 9) * 0.75);
    const y = e.h * (0.12 + e.hash(i * 43 + 71) * 0.72);
    const color = i % 3;
    const phrase = phrases[i % phrases.length];
    typeFragment(e, phrase, x, y, clamp(p * 2.5), envelope * 0.77, color, 9);

    // Small bracketed returns make the recursion legible at arm's length.
    if (i % 2 === 0) {
      const delay = clamp((p - 0.20) * 3.2);
      const extent = 20 + delay * 22;
      e.line(x + 7, y + 10, x + 7, y + extent, envelope * 0.13, color);
      e.line(x + 7, y + extent, x + 20, y + extent, envelope * 0.13, color);
      typeFragment(e, i % 4 === 0 ? '( self )' : '[ again ]',
        x + 25, y + extent + 3, delay, envelope * 0.42, color, 8);
    }
  }
}

function memoryLattice(ctx, e) {
  const delay = e.layer * e.depth * 2.1;
  const motionTime = e.t - delay;
  const characterTime = (e.characterTime ?? e.t) - delay;
  const t = (e.lifecycleTime ?? e.t) - delay;
  const viewportRows = 5 + Math.round(e.density * 6);
  const rowStep = e.h * .74 / Math.max(1, viewportRows - 1);
  const hasVerticalBounds = Number.isFinite(e.bounds?.top)
    && Number.isFinite(e.bounds?.bottom) && e.bounds.bottom > e.bounds.top;
  // Keep the familiar row spacing while adding enough rows for every optical
  // layer to cover the viewport. The guard includes the small vertical drift.
  const firstRow = hasVerticalBounds ? Math.floor((e.bounds.top - 4 - e.h * .13) / rowStep) : 0;
  const lastRow = hasVerticalBounds ? Math.ceil((e.bounds.bottom + 4 - e.h * .13) / rowStep) : viewportRows - 1;
  const rows = lastRow - firstRow + 1;
  const viewportCols = Math.max(8, Math.floor(e.w * 0.92 / Math.max(23, e.w / 37)));
  const cell = e.w * 0.92 / viewportCols;
  const left = Number.isFinite(e.bounds?.left) ? e.bounds.left : 0;
  const right = Number.isFinite(e.bounds?.right) && e.bounds.right > left ? e.bounds.right : e.w;
  const fieldWidth = right - left;
  // The populated cells and the transport ring must have the same period.
  // A longer wrap period leaves an empty arc that travels through the screen
  // as a vertical band, even when the canvas itself extends offscreen.
  const gridLeft = left - 48;
  const cols = Math.ceil((fieldWidth + 96) / cell);
  const travelWidth = cols * cell;
  const count = Math.round(rows * cols * (0.48 + e.density * 0.20));
  const nodes = [];
  const cells = new Map();
  const alphabet = '01:.-+';
  const ease = value => {
    const q = clamp(value);
    return q * q * q * (q * (q * 6 - 15) + 10);
  };

  for (let id = 0; id < count; id++) {
    const seed = id * 977 + 1409;
    // Each instance has its own clock. All layers sample the same history,
    // so coincident layers still align exactly when depth is zero.
    const period = 16 + e.hash(seed + 1) * 19;
    const elapsed = t + e.hash(seed + 2) * period;
    const generation = Math.floor(elapsed / period);
    const age = elapsed - generation * period;
    const lifeSeed = seed + generation * 104729;
    const birth = period * (0.025 + e.hash(lifeSeed + 3) * 0.10);
    const death = period * (0.86 + e.hash(lifeSeed + 4) * 0.10);
    const fadeIn = period * (0.12 + e.hash(lifeSeed + 5) * 0.10);
    const fadeOut = period * (0.14 + e.hash(lifeSeed + 6) * 0.12);
    const envelope = ease((age - birth) / fadeIn) * ease((death - age) / fadeOut);

    // Reseed position and identity only during this instance's invisible gap.
    // The underlying rows keep the recognizable lattice while births scatter.
    const row = Math.floor(e.hash(lifeSeed + 7) * rows);
    const col = Math.floor(e.hash(lifeSeed + 8) * cols);
    const drift = Math.sin(motionTime * .11 + e.hash(lifeSeed + 9) * TAU) * cell * .22;
    // Continuous row transport restores readable horizontal motion. Only a
    // full glyph position wraps, offscreen and transparent; the field never resets.
    const rowSpeed = 3.6 + e.hash(row * 997 + 91) * 1.2;
    const rawX = gridLeft + (col + 0.5) * cell + drift + motionTime * rowSpeed
      + (e.hash(lifeSeed + 10) - 0.5) * cell * 0.12;
    const x = ((rawX - gridLeft) % travelWidth + travelWidth) % travelWidth + gridLeft;
    const y = e.h * .13 + (firstRow + row) * rowStep
      + Math.sin(motionTime * (0.12 + e.hash(seed + 11) * 0.12) + e.hash(seed + 12) * TAU) * 3.8;
    const breath = 0.91 + 0.09 * Math.sin(t * (0.09 + e.hash(seed + 13) * 0.13)
      + e.hash(seed + 14) * TAU);
    // Fade and recycle at the extended field edges, not at the screen edges.
    // A glyph crossing x=0 or x=w is already alive and keeps its own envelope.
    const edgeFade = ease((x - left) / 38) * ease((right - x) / 38);
    const alpha = envelope * (0.36 + e.hash(lifeSeed + 15) * 0.42) * breath * edgeFade;
    // Every symbol has its own phase on the independent character clock.
    // Keep its identity seed stable across appearances so 0× truly holds it.
    const glyphPhase = characterTime * .4 + e.hash(seed + 17);
    const glyphTick = Math.floor(glyphPhase);
    const glyphBlend = smooth((fract(glyphPhase) - .72) / .28);
    const glyph = alphabet[Math.floor(e.hash(seed + 16 + glyphTick * 719) * alphabet.length)];
    const nextGlyph = alphabet[Math.floor(e.hash(seed + 16 + (glyphTick + 1) * 719) * alphabet.length)];
    const node = { id, row, col, x, y, alpha };
    nodes.push(node);
    const key = row * cols + col;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(node);
    e.text(glyph, x, y, alpha * (1 - glyphBlend), row % 3, 8.5);
    e.text(nextGlyph, x, y, alpha * glyphBlend, row % 3, 8.5);
  }

  // A connection belongs to both endpoints. New neighbors can only arrive
  // at zero opacity, and existing links soften with either endpoint's fade.
  for (const node of nodes) {
    for (const offset of [1, 2]) {
      // The last cell is adjacent to the first on the same transport ring.
      // Geometry below still rejects a connection across the offscreen wrap.
      const neighbors = cells.get(node.row * cols + (node.col + offset) % cols) || [];
      for (const neighbor of neighbors) {
        const pair = node.id * 401 + neighbor.id * 787;
        if (e.hash(pair + 31) < (offset === 1 ? 0.18 : 0.72)) continue;
        const span = neighbor.x - node.x;
        const room = ease((span - 16) / 18);
        const reach = 1 - ease((Math.abs(span) - cell * (offset + .7)) / (cell * 1.1));
        const shimmer = 0.72 + 0.28 * Math.sin(t * (0.06 + e.hash(pair + 32) * 0.06)
          + e.hash(pair + 33) * TAU);
        const alpha = node.alpha * neighbor.alpha * room * reach * shimmer * (offset === 1 ? 0.22 : 0.13);
        e.line(node.x + 9, node.y - 2, neighbor.x - 7, neighbor.y - 2, alpha, node.row % 3);
      }
    }
    if (node.row + 1 >= rows) continue;
    const below = cells.get((node.row + 1) * cols + node.col) || [];
    for (const neighbor of below) {
      const pair = node.id * 409 + neighbor.id * 809;
      if (e.hash(pair + 41) < 0.73) continue;
      const alignment = 1 - ease((Math.abs(neighbor.x - node.x) - cell * .28) / (cell * 1.4));
      const alpha = node.alpha * neighbor.alpha * alignment * 0.11;
      e.line(node.x + 2, node.y + 12, neighbor.x + 2, neighbor.y - 15, alpha, 0);
    }
  }
}

function eventHorizon(ctx, e) {
  const t = time(e, 1.9);
  const p = pointer(e);
  const cx = e.w * (e.w < 600 ? 0.58 : 0.73) + p.x * 7;
  const cy = e.h * 0.50 + p.y * 5;
  const rings = 3 + Math.round(e.density * 3);
  const samples = 19 + Math.round(e.density * 10);
  for (let ring = 0; ring < rings; ring++) {
    const cycle = fract(t * 0.025 + ring / rings);
    const fade = pulse(cycle, 0.18, 0.18);
    const radius = Math.min(e.w * 0.47, e.h * 0.63) * (0.54 + cycle * 0.58);
    const tilt = -0.20 + Math.sin(t * 0.045) * 0.07;
    for (let j = 0; j < samples; j++) {
      const angle = (j / samples) * TAU + t * (ring % 2 ? -0.018 : 0.021);
      // Leave clean gaps in every arc; a horizon is suggested, never outlined.
      if (Math.sin(angle * 3 + ring * 1.8) < -0.45) continue;
      const rx = Math.cos(angle) * radius;
      const ry = Math.sin(angle) * radius * 0.55;
      const x = cx + rx * Math.cos(tilt) - ry * Math.sin(tilt);
      const y = cy + rx * Math.sin(tilt) + ry * Math.cos(tilt);
      const front = 0.45 + 0.48 * (0.5 + 0.5 * Math.sin(angle));
      const a = fade * front * 0.78;
      resolvedGlyph(e, ring * 139 + j * 43 + 9, t * 0.14, x, y, a,
        (ring + Math.floor(j / 8)) % 3, 8 + front * 1.5, '.:o01<>');
      if (j % 8 === 0) {
        e.text(j % 16 === 0 ? 'r(t)' : 'lim x', x + 11, y + 1,
          a * 0.39, ring % 3, 8);
      }
    }
  }
}

function causticScript(ctx, e) {
  const t = time(e, 1.7);
  const p = pointer(e);
  const paths = 4 + Math.round(e.density * 4);
  const count = 21 + Math.round(e.density * 10);
  for (let path = 0; path < paths; path++) {
    const seed = e.hash(path * 91 + 18);
    const shift = t * (0.015 + seed * 0.006);
    for (let j = 0; j < count; j++) {
      const u = fract(j / count + shift);
      const x = e.w * (0.13 + u * 0.90);
      const bend = Math.sin(u * Math.PI * 1.4 + path * 0.59 + t * 0.055);
      const fold = Math.sin(u * Math.PI * 3.6 - t * 0.08 + path * 0.62);
      const y = e.h * (0.18 + path * 0.071 + bend * 0.13 + fold * 0.060)
        + p.y * 7 * Math.sin(u * Math.PI);
      const focus = 0.35 + 0.65 * Math.pow(Math.sin(u * Math.PI), 2);
      const modulation = 0.30 + 0.70 * Math.pow(0.5 + 0.5 * Math.sin(u * 16 - t * 0.25 + path), 3);
      const fade = pulse(u, 0.10, 0.15) * focus * modulation;
      if (fade < 0.09) continue;
      resolvedGlyph(e, path * 503 + j * 37, t * 0.15 + j * 0.04,
        x + p.x * Math.sin(u * Math.PI) * 6, y, fade * 0.88,
        path % 3, 8.4, '.:+~=<>()');
      if (j % 11 === 0 && fade > 0.27) {
        e.text(path % 2 ? '[ flux ]' : '( light )', x + 11, y + 1,
          fade * 0.45, (path + 1) % 3, 8);
      }
    }
  }
}

function frame(e, x, y, width, height, opacity, color) {
  const s = Math.min(20, width * 0.05);
  // Broken corners and incomplete rails prevent a literal terminal-window look.
  e.line(x, y + s, x, y, opacity, color);
  e.line(x, y, x + s * 2.4, y, opacity, color);
  e.line(x + width - s * 2.4, y, x + width, y, opacity, color);
  e.line(x + width, y, x + width, y + s, opacity, color);
  e.line(x, y + height - s, x, y + height, opacity, color);
  e.line(x, y + height, x + s * 2.4, y + height, opacity, color);
  e.line(x + width - s * 2.4, y + height, x + width, y + height, opacity, color);
  e.line(x + width, y + height, x + width, y + height - s, opacity, color);
}

function infinityMirror(ctx, e) {
  const t = time(e, 2.6);
  const p = pointer(e);
  const x = e.w * (e.w < 600 ? 0.12 : 0.40);
  const y = e.h * 0.15;
  const width = e.w * (e.w < 600 ? 0.78 : 0.55);
  const height = e.h * 0.68;
  const breath = Math.sin(t * 0.13) * 2;
  frame(e, x + p.x * 4, y + breath + p.y * 3, width, height, 0.23, 0);
  e.text('[  self / attention  ]', x + 13, y + breath + 21, 0.58, 0, 8.5);
  e.text('return reflection(t - 1)', x + width * 0.31, y + height - 15,
    0.40, 2, 8);

  const rows = 3 + Math.round(e.density * 4);
  const phrases = [
    'observe( observe( x ) )', '{ memory: [ memory ] }',
    'q * k / sqrt( d )', 'while( light ) { recur(); }',
    '[ present | remembered ]', 'f(x) = f( f(x) )', 'attention -> attention'
  ];
  for (let r = 0; r < rows; r++) {
    const progress = fract((t + r * 3.41) / (14.0 + r * 0.67));
    const fade = pulse(progress, 0.16, 0.22);
    const rowY = y + height * (0.21 + (r / Math.max(1, rows - 1)) * 0.59);
    const rowX = x + width * (0.07 + e.hash(r * 61 + 6) * 0.29);
    typeFragment(e, phrases[r % phrases.length], rowX, rowY,
      clamp(progress * 2.9), fade * 0.76, r % 3, 8.5);
    const scan = fract(t * 0.029 + r * 0.23);
    const sx = x + scan * width;
    e.line(sx, rowY + 9, sx + Math.min(width * 0.08, width * (1 - scan)),
      rowY + 9, fade * 0.11, r % 3);
  }
}

function luminousRecursion(ctx, e) {
  const t = time(e, 2.35);
  const p = pointer(e);
  const lanes = 4 + Math.round(e.density * 4);
  const count = 21 + Math.round(e.density * 10);
  const focusX = e.w * 0.74 + p.x * e.w * 0.025;
  const focusY = e.h * 0.47 + p.y * e.h * 0.020;

  // Horizontal packets bend around a slowly breathing optical focus. Each
  // depth plane receives an older time sample, forming an actual phase history.
  for (let lane = 0; lane < lanes; lane++) {
    const laneSeed = e.hash(lane * 53 + 18);
    const offset = t * (0.013 + laneSeed * 0.005);
    const baseY = e.h * (0.115 + lane / Math.max(1, lanes - 1) * 0.76);
    for (let j = 0; j < count; j++) {
      const u = fract(j / count + offset + laneSeed);
      const x = e.w * (0.035 + u * 0.94);
      const dx = (x - focusX) / (e.w * 0.28);
      const dy = (baseY - focusY) / (e.h * 0.42);
      const field = Math.exp(-dx * dx * 1.3);
      const deflect = Math.sin(dy * 2.2) * field * e.h * 0.085;
      const ripple = Math.sin(u * TAU * 1.2 - t * 0.10 + lane * 0.54) * (3.5 + 4 * field);
      const y = baseY + deflect + ripple;
      const packet = Math.pow(0.5 + 0.5 * Math.sin(u * TAU * 2.3 - t * 0.19 + lane * 1.16), 2);
      const fade = pulse(u, 0.08, 0.13) * (0.18 + packet * 0.70);
      if (fade < 0.14) continue;
      const color = lane % 3;
      resolvedGlyph(e, lane * 211 + j * 17 + 3, t * 0.13 + j * 0.075,
        x, y, fade * 0.88, color, 8.2, '.:01<>{}+=');

      if (j % 13 === 0 && fade > 0.31) {
        const fragments = ['recur(x)', '[ self ]', '( t-1 )', 'q : k'];
        e.text(fragments[(lane + j) % fragments.length], x + 10, y,
          fade * 0.48, color, 8.2);
      }
      if (j % 9 === 0 && fade > 0.45) {
        e.line(x - 10, y + 7, x + 17, y + 7, fade * 0.10, color);
      }
    }
  }

  // One asymmetrical echo annotation adds a human-readable point of focus.
  const annotationPhase = fract(t / 23 + 0.24);
  const annotationFade = pulse(annotationPhase, 0.22, 0.30);
  typeFragment(e, 'light = attention( light )', e.w * 0.60,
    e.h * 0.102 + Math.sin(t * 0.08) * 2,
    clamp(annotationPhase * 2.8), annotationFade * 0.50, 2, 8);
}

export const recursive = [
  {
    id: 7,
    name: 'Recursive syntax',
    kicker: 'THOUGHT WITHIN THOUGHT',
    description: 'Small fragments of code call themselves into the distance.',
    detail: 'A phrase types, holds, then returns as a nested fragment. Separate the layers to reveal progressively older states of the same thought.',
    tags: ['Nested phrases', 'Time delay', 'Soft return'],
    render: recursiveSyntax
  },
  {
    id: 8,
    name: 'Memory lattice',
    kicker: 'A STRUCTURE THAT REMEMBERS',
    description: 'Horizontal text briefly finds a structure, then lets it dissolve.',
    detail: 'Rows travel at the motion speed while symbols change on an independent character clock. Soft, staggered fades retain their own pace; connections follow both endpoints and deeper steps retain their earlier histories.',
    tags: ['Independent fades', 'Fine connections', 'Layer memory'],
    render: memoryLattice
  },
  {
    id: 9,
    name: 'Event horizon',
    kicker: 'AT THE EDGE OF AN IDEA',
    description: 'Broken rings of syntax orbit a barely visible horizon.',
    detail: 'Sparse elliptical arcs slowly expand and expire. Depth separates their phase histories; a restrained response to the pointer shifts the apparent optical center.',
    tags: ['Elliptical field', 'Optical depth', 'Pointer response'],
    render: eventHorizon
  },
  {
    id: 10,
    name: 'Caustic script',
    kicker: 'LANGUAGE BEHAVING LIKE LIGHT',
    description: 'Fine characters gather into slowly folding ribbons of light.',
    detail: 'Glyphs move along curved trajectories with softly focused pools of brightness. Each step records a slightly earlier fold, creating a delicate typographic caustic.',
    tags: ['Curved flow', 'Gentle focusing', 'Delayed folds'],
    render: causticScript
  },
  {
    id: 11,
    name: 'Infinity mirror',
    kicker: 'REFLECTIONS ALL THE WAY DOWN',
    description: 'Changing text reflects through a stack of open, quiet frames.',
    detail: 'Incomplete frames and horizontal typing share one vanishing point. Increase layer separation to turn a single composition into a receding mirror of delayed text.',
    tags: ['Open frames', 'Recursive typing', 'Vanishing point'],
    render: infinityMirror
  },
  {
    id: 12,
    name: 'Luminous recursion',
    kicker: 'THE COMPLETE FIELD',
    description: 'A living typographic field, composed from light, time, and recursion.',
    detail: 'Horizontal packets bend around an optical focus while older states recede through the layers. Slow character transitions, soft brightness envelopes, and a minute pointer response keep the field precise and calm.',
    tags: ['Coherent flow', 'Temporal recursion', 'Optical response'],
    render: luminousRecursion
  }
];
