/* Six quiet starting points. Geometry is deterministic and resolution independent.
   Every layer-specific variation is proportional to depth, so registered layers
   become exactly one drawing when the depth control is closed. */

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a, b, n) => a + (b - a) * n;
const mod = (v, n) => ((v % n) + n) % n;
const smooth = v => { const q = clamp(v); return q * q * (3 - 2 * q); };
const density = e => clamp(e.density ?? .45);
const phase = (e, amount = .5) => e.t - e.layer * e.depth * amount;
const glyphs = '.:·+-=01<>/[]{}';
const glyph = n => glyphs[Math.floor(mod(n, 1) * glyphs.length)];

const fragments = [
  'latent.state', 'x[t + 1]', 'attend(q,k)', 'infer(x)',
  'h -> h\'', 'encode(z)', '{ possibility }', 'p(x | z)',
  'return light', 'f(f(x))', 'context[]', '[ . . . ]',
  'w := learn()', '010 . 101', 'query / key', 'trace(x)',
];

function quietType(ctx, e) {
  const { w, h, hash, text, line } = e;
  const t = phase(e, .7);
  const count = 7 + Math.floor(density(e) * 17);
  for (let i = 0; i < count; i++) {
    const seed = i * 113 + 27;
    const content = fragments[i % fragments.length];
    const duration = 11 + hash(seed + 4) * 6;
    const p = mod(t + hash(seed + 8) * duration, duration) / duration;
    const type = p < .38 ? smooth(p / .38) : p < .76 ? 1 : 1 - smooth((p - .76) / .24);
    const length = Math.floor(type * (content.length + .98));
    const visible = content.slice(0, length);
    const col = i % 4;
    const x = w * (.045 + col * .243 + hash(seed) * .08);
    const y = h * (.10 + hash(seed + 1) * .80);
    const opacity = (.28 + hash(seed + 2) * .32) * smooth(p / .1) * smooth((1 - p) / .09);
    const size = 8.5 + hash(seed + 3) * .8;
    text(visible, x, y, opacity, i % 3, size);
    const cursorOpacity = opacity * (.38 + .34 * (.5 + .5 * Math.sin(t * 1.75 + i)));
    line(x + length * size * .601 + 1, y + 2.5, x + length * size * .601 + 5, y + 2.5, cursorOpacity, i % 3);
  }
}

function horizontalCurrent(ctx, e) {
  const { w, h, hash, text, line } = e;
  const left = e.bounds?.left ?? 0;
  const right = e.bounds?.right ?? w;
  const fieldWidth = right - left;
  const t = phase(e, .8);
  const count = 6 + Math.floor(density(e) * 11);
  const spacing = 7.3;
  for (let i = 0; i < count; i++) {
    const seed = i * 151 + 39;
    const length = 10 + Math.floor(hash(seed + 1) * 12);
    const trailWidth = length * spacing;
    const direction = i % 4 === 0 ? -1 : 1;
    const speed = 10 + hash(seed + 2) * 15;
    // Keep pixel velocity unchanged; the wider field only adds off-screen travel.
    const travelWidth = fieldWidth + trailWidth * 2;
    const head = left + mod(direction * t * speed + hash(seed + 3) * travelWidth, travelWidth) - trailWidth;
    const y = h * (.09 + (i + .35) / count * .82) + Math.sin(t * .2 + i) * 2;
    for (let j = 0; j < length; j++) {
      const x = head - j * spacing * direction;
      if (x < left + 4 || x > right - 4) continue;
      const edge = smooth((x - left) / 80) * smooth((right - x) / 80);
      const trailing = Math.pow(1 - j / length, 1.4);
      const ch = glyph(hash(seed + j * 7 + Math.floor(t * .19 + i * .3) * 91));
      text(ch, x, y, edge * (.08 + trailing * .46), i % 3, 8.6);
    }
    if (head > left + 20 && head < right - 20) {
      line(head + direction * 11, y - 2.6, head + direction * 19, y - 2.6, .13, i % 3);
    }
  }
}

function phaseEcho(ctx, e) {
  const { w, h, hash, text } = e;
  const t = phase(e, 1.15);
  const count = 5 + Math.floor(density(e) * 10);
  const words = ['f(f(x))', 'observe()', 'h[t-1]', 'latent[]', 'q.k / v', '01011', '{ x : x }', 'memory(z)'];
  for (let i = 0; i < count; i++) {
    const seed = i * 157 + 81;
    const x = w * (.07 + hash(seed) * .84);
    const y = h * (.13 + hash(seed + 1) * .70);
    const word = words[i % words.length];
    const cycle = 10.5 + hash(seed + 2) * 5;
    for (let echo = 2; echo >= 0; echo--) {
      const age = mod(t - echo * .62 + hash(seed + 3) * cycle, cycle) / cycle;
      const letters = Math.floor(smooth(age / .32) * word.length);
      const envelope = smooth(age / .12) * smooth((1 - age) / .28);
      const breath = .94 + .06 * Math.sin(t * .35 + i);
      const opacity = envelope * breath * (echo === 0 ? .45 : .13 - echo * .025);
      const xOffset = echo * (6 + e.depth * 8);
      const yOffset = echo * (5 + e.depth * 7);
      text(word.slice(0, letters), x - xOffset, y + yOffset, opacity, echo === 0 ? i % 3 : (i + 1) % 3, 9 - echo * .25);
    }
  }
}

function interference(ctx, e) {
  const { w, h, hash, text } = e;
  const t = phase(e, .55);
  const rows = 5 + Math.floor(density(e) * 4);
  const columns = Math.floor(25 + density(e) * 19);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const seed = row * 331 + col * 17 + 31;
      if (hash(seed) > .67) continue;
      const u = col / (columns - 1);
      const v = row / Math.max(1, rows - 1);
      const waveA = Math.sin(u * 10.3 + v * 3.1 - t * .22);
      const waveB = Math.sin(u * 16.9 - v * 4.1 + t * .16);
      const energy = (waveA + waveB + 2) * .25;
      const x = w * (.035 + u * .93);
      const y = h * (.12 + v * .76) + waveA * 14 + waveB * 7;
      const opacity = .11 + energy * .36;
      const symbol = energy > .78 ? '+' : energy > .61 ? ':' : energy > .40 ? '-' : '.';
      text(symbol, x, y, opacity, energy > .64 ? 1 : row % 3, 8.4);
      if (energy > .87 && hash(seed + 2) > .71) {
        text('.', x + 5.8, y - 1.5, opacity * .45, 2, 8);
      }
    }
  }
}

function contourMemory(ctx, e) {
  const { w, h, hash, text } = e;
  const t = phase(e, .9);
  const cx = w * (w < 600 ? .58 : .70);
  const cy = h * .52;
  const contourCount = 3 + Math.floor(density(e) * 3);
  const samples = 42 + Math.floor(density(e) * 25);
  const baseRx = w * (w < 600 ? .37 : .265);
  const baseRy = h * .285;
  for (let ring = 0; ring < contourCount; ring++) {
    const radius = .83 + ring * .16;
    for (let j = 0; j < samples; j++) {
      const seed = ring * 733 + j * 19 + 53;
      if (hash(seed) > .59) continue;
      const a = j / samples * TAU;
      const deformation = Math.sin(a * 3 + t * .11 + ring * .3) * .035 + Math.cos(a * 5 - t * .08) * .018;
      const r = radius + deformation;
      const x = cx + Math.cos(a) * baseRx * r;
      const y = cy + Math.sin(a) * baseRy * r + Math.cos(a * 2 + t * .08) * 9;
      if (x < 10 || x > w - 10 || y < 15 || y > h - 15) continue;
      const travellingLight = .5 + .5 * Math.cos(a - t * .15 - ring * .6);
      const opacity = (.13 + travellingLight * .29) * (1 - ring * .08);
      const tangent = Math.sin(a);
      const symbol = hash(seed + 4) > .7 ? '.' : Math.abs(tangent) > .72 ? '-' : Math.abs(tangent) < .3 ? ':' : Math.cos(a) * tangent > 0 ? '/' : '\\';
      text(symbol, x, y, opacity, ring % 3, 8.3);
    }
  }
  const labels = ['d(z)', 'grad f', 'h(x)'];
  for (let i = 0; i < 3; i++) {
    const a = -.85 + i * 2.1;
    text(labels[i], cx + Math.cos(a) * baseRx * 1.24, cy + Math.sin(a) * baseRy * 1.24, .22, i, 8);
  }
}

function parallaxSheets(ctx, e) {
  const { w, h, hash, text, line } = e;
  const t = phase(e, .6);
  const px = clamp(e.pointer?.x ?? 0, -1, 1);
  const py = clamp(e.pointer?.y ?? 0, -1, 1);
  const d = density(e);
  const rows = 7;
  const columns = 24 + Math.floor(d * 24);
  const breathing = Math.sin(t * .16) * .003;
  const project = (u, v) => {
    const taper = mix(.82, 1, v);
    return {
      x: w * (.57 + (u - .5) * .91 * taper + (v - .5) * .115 + px * .008),
      y: h * (.11 + v * .78 + (u - .5) * (.07 + breathing) + py * .007),
    };
  };
  for (let row = 0; row < rows; row++) {
    const v = row / (rows - 1);
    const left = project(0, v);
    const right = project(1, v);
    if (row === 0 || row === rows - 1) {
      line(left.x, left.y, left.x + (right.x - left.x) * .14, left.y + (right.y - left.y) * .14, .065, 0);
      line(right.x - (right.x - left.x) * .1, right.y - (right.y - left.y) * .1, right.x, right.y, .065, 1);
    }
    for (let col = 0; col < columns; col++) {
      const seed = row * 911 + col * 29 + 73;
      if (hash(seed) > .48 + d * .13) continue;
      const u = col / (columns - 1);
      const p = project(u, v);
      const wave = .5 + .5 * Math.sin(u * 5 - v * 4 - t * .23);
      const opacity = .15 + wave * .28;
      const chars = '·:=-+[]/01';
      const symbol = chars[Math.floor(hash(seed + Math.floor(t * .12) * 53) * chars.length)];
      const size = 8 + v * 1.1;
      text(symbol, p.x, p.y, opacity, row % 3, size);
      if (hash(seed + 4) > .94) {
        text(symbol === '0' ? '1' : '.', p.x + size * .66, p.y + h * .0009, opacity * .52, row % 3, size);
      }
    }
  }
}

export const foundation = [
  {
    id: 1,
    name: 'Quiet type',
    kicker: 'A thought, appearing',
    description: 'Small fragments type, pause, and dissolve into the dark.',
    detail: 'Each fragment has its own unhurried rhythm and a softly breathing cursor. Separate the registered layers to reveal their slightly delayed thoughts.',
    tags: ['Typewriter', 'Soft cursors', 'Independent rhythm'],
    render: quietType,
  },
  {
    id: 2,
    name: 'Horizontal current',
    kicker: 'Information in motion',
    description: 'Fine streams of characters travel laterally, leaving tapered traces.',
    detail: 'Sparse horizontal currents cross at different speeds, with occasional counterflow. Layer separation turns each trail into a shallow ribbon of changing symbols.',
    tags: ['Lateral flow', 'Tapered trails', 'Countercurrent'],
    render: horizontalCurrent,
  },
  {
    id: 3,
    name: 'Phase echo',
    kicker: 'A memory of the present',
    description: 'Typed fragments leave delicate, time-shifted impressions behind them.',
    detail: 'Three local afterimages preserve the recent history of each line. The larger layer stack adds a second timescale, giving the typography a recursive sense of memory.',
    tags: ['Delayed text', 'Local echoes', 'Nested timing'],
    render: phaseEcho,
  },
  {
    id: 4,
    name: 'Interference',
    kicker: 'Patterns between patterns',
    description: 'Two slow typographic waves meet in fleeting points of coherence.',
    detail: 'Character weight and color follow the intersection of two evolving waves. Their slightly different layer phases create a restrained moiré effect as the stack opens.',
    tags: ['Wave field', 'Moiré', 'Phase alignment'],
    render: interference,
  },
  {
    id: 5,
    name: 'Contour memory',
    kicker: 'A field around the light',
    description: 'Broken ASCII contours trace an invisible, gently breathing surface.',
    detail: 'Glyph direction follows the local curve while a faint highlight travels around it. The layered contours form a topographic echo around the lamp without competing with its silhouette.',
    tags: ['ASCII contours', 'Travelling light', 'Topographic depth'],
    render: contourMemory,
  },
  {
    id: 6,
    name: 'Parallax sheets',
    kicker: 'Typography with dimension',
    description: 'Almost transparent text steps respond to the smallest shift in perspective.',
    detail: 'A coherent perspective grid gives every character a place in space. Subtle pointer motion, slow phase changes, and separable sheets make the depth feel architectural.',
    tags: ['Perspective', 'Pointer response', 'Registered steps'],
    render: parallaxSheets,
  },
];
