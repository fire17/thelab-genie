// One scroll schedule drives text, lamp opacity, and the page-attached markers.
// Keep this module independent of layout, animation clocks, and mutable UI state.
const WORDS = [
  { id: 'intelligence', label: 'Intelligence', peak: .9, returnOpacity: .8, color: '#ffbd7a', reveal: 'wipe' },
  { id: 'in', label: 'in', peak: .7, color: '#f2df80', reveal: 'wipe' },
  { id: 'a', label: 'a', peak: .8, color: '#86e2bb', reveal: 'wipe' },
  { id: 'new', label: 'new', peak: .9, color: '#89ccff', reveal: 'wipe' },
  { id: 'light', label: 'light', peak: 1, color: '#d7b3ff', reveal: 'fade', persistent: true },
  { id: 'research', label: 'Research description', peak: 1, color: '#f1a6c5', reveal: 'fade', persistent: true },
  { id: 'explore', label: 'Explore lab', peak: 1, color: '#c7dc8a', reveal: 'fade', persistent: true }
];

export const MAX_SCROLL_POSITION = 5000;
const MIN_MARKER_GAP = 2;
const TEXT_MARKERS = [
  { id: 'sequence-start', label: 'Sequence start', color: '#eee0ff' },
  ...WORDS.map(word => ({
    id: `${word.id}-peak`,
    label: `${word.label} · ${Math.round(word.peak * 100)}% peak`,
    color: word.color
  })),
  ...WORDS.filter(word => !word.persistent).map(word => ({
    id: `${word.id}-back`, label: `${word.label} · back`, color: word.color
  }))
].map((marker, index) => ({ ...marker, code: String(index).padStart(2, '0') }));

export const DEFAULT_MARKER_POSITIONS = Object.freeze(Object.fromEntries(
  TEXT_MARKERS.map((marker, index) => [marker.id, [0, 20, 30, 40, 50, 65, 75, 85, 95, 105, 115, 125][index]])
));

const SPAN_DEFINITIONS = [
  ...TEXT_MARKERS.slice(1).map(marker => ({
    ...marker,
    kind: marker.id.endsWith('-back') ? 'return' : 'reveal',
    wordId: marker.id.replace(/-(peak|back)$/, '')
  })),
  { id: 'lamp-end', code: 'L', label: 'Lamp fade', color: '#79e3ec', kind: 'lamp' }
];
const DEFAULT_DISABLED_SPANS = new Set(['in-back', 'a-back', 'new-back']);

export const DEFAULT_SPAN_SETTINGS = Object.freeze(Object.fromEntries([
  ...TEXT_MARKERS.slice(1).map((marker, index) => [marker.id, Object.freeze({
    start: DEFAULT_MARKER_POSITIONS[TEXT_MARKERS[index].id],
    end: DEFAULT_MARKER_POSITIONS[marker.id],
    oneTime: true,
    enabled: !DEFAULT_DISABLED_SPANS.has(marker.id)
  })]),
  ['lamp-end', Object.freeze({ start: 0, end: 70, oneTime: false, enabled: true })]
]));

const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));

function numberOr(value, fallback) {
  const number = typeof value === 'number' ? value
    : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;
  return Number.isFinite(number) ? number : fallback;
}

export function scrollProgress(scroll, start, end) {
  // A zero-length stage is an intentional instantaneous boundary, never NaN.
  if (end <= start) return scroll >= end ? 1 : 0;
  return clamp((scroll - start) / (end - start), 0, 1);
}

export function buildScrollSequence(options = {}) {
  const settings = options && typeof options === 'object' ? options : {};
  // Missing offsets inherit the previous ruler settings. Explicit marker
  // positions can then edit the entire 0–5000px range without changing them.
  const startOffset = clamp(numberOr(settings.startOffset, 0), 0, 200);
  const intelligenceDistance = clamp(numberOr(settings.intelligenceDistance, 20), 2, 200);
  const markerSpacing = clamp(numberOr(settings.markerSpacing, 10), 2, 40);
  const overrides = settings.markerPositions && typeof settings.markerPositions === 'object'
    && !Array.isArray(settings.markerPositions) ? settings.markerPositions : {};
  const markerPositions = {};
  let previousPosition = -MIN_MARKER_GAP;
  TEXT_MARKERS.forEach((marker, index) => {
    // The baseline gives light a 15px reveal. A full explicit map can replace
    // this with uniform intervals when the spacing control is edited.
    const baseline = index === 0 ? startOffset
      : startOffset + intelligenceDistance + (index - 1) * markerSpacing
        + (index >= 5 ? 15 - markerSpacing : 0);
    const requested = Object.hasOwn(overrides, marker.id) ? numberOr(overrides[marker.id], baseline) : baseline;
    // Earlier text markers win a conflicting edit; reserve enough space for
    // every following text marker so normalization can never exceed the cap.
    const maximum = MAX_SCROLL_POSITION - (TEXT_MARKERS.length - 1 - index) * MIN_MARKER_GAP;
    const position = clamp(requested, previousPosition + MIN_MARKER_GAP, maximum);
    markerPositions[marker.id] = position;
    previousPosition = position;
  });

  // Legacy endpoints migrate to the same spans before independent overrides.
  // Every span has its own boundaries; neighboring spans may overlap or cross.
  const inherited = {};
  let previous = markerPositions['sequence-start'];
  for (const marker of TEXT_MARKERS.slice(1)) {
    inherited[marker.id] = { start: previous, end: markerPositions[marker.id], oneTime: true, enabled: !DEFAULT_DISABLED_SPANS.has(marker.id) };
    previous = markerPositions[marker.id];
  }
  inherited['lamp-end'] = { start: 0, end: clamp(numberOr(settings.lampEnd, 70), 2, MAX_SCROLL_POSITION), oneTime: false, enabled: true };
  const suppliedSpans = settings.spanSettings && typeof settings.spanSettings === 'object'
    && !Array.isArray(settings.spanSettings) ? settings.spanSettings : {};
  const spans = SPAN_DEFINITIONS.map(meta => {
    const fallback = inherited[meta.id];
    const supplied = suppliedSpans[meta.id] && typeof suppliedSpans[meta.id] === 'object'
      && !Array.isArray(suppliedSpans[meta.id]) ? suppliedSpans[meta.id] : {};
    const start = clamp(numberOr(supplied.start, fallback.start), 0, MAX_SCROLL_POSITION - MIN_MARKER_GAP);
    const end = clamp(numberOr(supplied.end, fallback.end), start + MIN_MARKER_GAP, MAX_SCROLL_POSITION);
    return { ...meta, start, end,
      oneTime: typeof supplied.oneTime === 'boolean' ? supplied.oneTime : fallback.oneTime,
      enabled: typeof supplied.enabled === 'boolean' ? supplied.enabled : fallback.enabled };
  });
  const spanSettings = Object.fromEntries(spans.map(({ id, start, end, oneTime, enabled }) => [id, { start, end, oneTime, enabled }]));
  const words = WORDS.map(word => {
    const revealSpan = spanSettings[`${word.id}-peak`];
    const fadeSpan = spanSettings[`${word.id}-back`];
    return { ...word, reveal: word.reveal || 'fade', revealStart: revealSpan.start, revealEnd: revealSpan.end,
      fadeStart: fadeSpan?.start ?? null, fadeEnd: fadeSpan?.end ?? null };
  });
  markerPositions['sequence-start'] = spanSettings['intelligence-peak'].start;
  for (const marker of TEXT_MARKERS.slice(1)) markerPositions[marker.id] = spanSettings[marker.id].end;
  const lampStart = spanSettings['lamp-end'].start;
  const lampEnd = spanSettings['lamp-end'].end;
  const firstEnd = markerPositions['intelligence-peak'];
  const totalEnd = Math.max(...spans.map(span => span.end));
  const markers = [
    ...TEXT_MARKERS.map(marker => ({ ...marker, scroll: markerPositions[marker.id] })),
    {
      id: 'lamp-end', code: 'L', label: 'Lamp fade complete',
      color: '#79e3ec', scroll: lampEnd
    }
  ].sort((a, b) => a.scroll - b.scroll
    || (a.id === 'lamp-end' ? 1 : b.id === 'lamp-end' ? -1 : 0));

  return {
    words,
    spans,
    spanSettings,
    markerPositions,
    lampStart,
    lampEnd,
    firstEnd,
    totalEnd,
    stickyDistance: totalEnd - firstEnd,
    markers
  };
}

// Reuse the same input sequence throughout a drag. Every requested delta is
// relative to that snapshot, so repeated pointer updates cannot accumulate drift.
export function moveSequenceMarker(sequence, id, requestedDelta, options = {}) {
  const markerPositions = { ...sequence.markerPositions };
  let lampEnd = sequence.lampEnd;
  const snapshot = sequence.markers.slice();
  const selectedIndex = snapshot.findIndex(marker => marker.id === id);
  if (selectedIndex < 0) return { markerPositions, lampEnd, delta: 0, affectedIds: [] };

  const affected = options?.moveFollowing === true
    ? snapshot.slice(selectedIndex) : [snapshot[selectedIndex]];
  const affectedIds = affected.map(marker => marker.id);
  const selected = new Set(affectedIds);
  let minimumDelta = -Infinity, maximumDelta = Infinity;
  for (const marker of affected) {
    const minimumPosition = marker.id === 'lamp-end' ? 2 : 0;
    minimumDelta = Math.max(minimumDelta, minimumPosition - marker.scroll);
    maximumDelta = Math.min(maximumDelta, MAX_SCROLL_POSITION - marker.scroll);
  }
  for (let index = 1; index < TEXT_MARKERS.length; index++) {
    const before = TEXT_MARKERS[index - 1].id, after = TEXT_MARKERS[index].id;
    if (!selected.has(before) && selected.has(after)) {
      minimumDelta = Math.max(minimumDelta,
        markerPositions[before] + MIN_MARKER_GAP - markerPositions[after]);
    } else if (selected.has(before) && !selected.has(after)) {
      maximumDelta = Math.min(maximumDelta,
        markerPositions[after] - MIN_MARKER_GAP - markerPositions[before]);
    }
  }

  const delta = clamp(numberOr(requestedDelta, 0), minimumDelta, maximumDelta) || 0;
  for (const marker of affected) {
    if (marker.id === 'lamp-end') lampEnd += delta;
    else markerPositions[marker.id] += delta;
  }
  return { markerPositions, lampEnd, delta, affectedIds };
}


// A gesture always operates on its initial snapshot. Moving one endpoint never
// moves a neighboring span unless the explicit following-spans mode is enabled.
export function moveSequenceSpan(sequence, id, part, requestedDelta, options = {}) {
  const spanSettings = Object.fromEntries(sequence.spans.map(({ id, start, end, oneTime, enabled }) => [id, { start, end, oneTime, enabled }]));
  const ordered = sequence.spans.map((span, index) => ({ ...span, index }))
    .sort((a, b) => a.start - b.start || a.index - b.index);
  const selectedIndex = ordered.findIndex(span => span.id === id);
  if (selectedIndex < 0) return { spanSettings, delta: 0, affectedIds: [] };
  const boundary = ['start', 'end', 'body'].includes(part) ? part : 'body';
  const affected = options?.moveFollowing === true ? ordered.slice(selectedIndex) : [ordered[selectedIndex]];
  let minimum = -Infinity, maximum = Infinity;
  for (const span of affected) {
    const operation = span.id === id ? boundary : 'body';
    if (operation === 'start') {
      minimum = Math.max(minimum, -span.start);
      maximum = Math.min(maximum, span.end - MIN_MARKER_GAP - span.start);
    } else if (operation === 'end') {
      minimum = Math.max(minimum, span.start + MIN_MARKER_GAP - span.end);
      maximum = Math.min(maximum, MAX_SCROLL_POSITION - span.end);
    } else {
      minimum = Math.max(minimum, -span.start);
      maximum = Math.min(maximum, MAX_SCROLL_POSITION - span.end);
    }
  }
  const delta = clamp(numberOr(requestedDelta, 0), minimum, maximum) || 0;
  for (const span of affected) {
    const operation = span.id === id ? boundary : 'body';
    if (operation !== 'end') spanSettings[span.id].start += delta;
    if (operation !== 'start') spanSettings[span.id].end += delta;
  }
  return { spanSettings, delta, affectedIds: affected.map(span => span.id) };
}

export function sampleScrollSequence(sequence, scroll, dim = .22, progressOverrides = {}) {
  const position = numberOr(scroll, 0);
  const floor = clamp(numberOr(dim, .22), 0, 1);
  const sampleProgress = (id, start, end) => {
    // Disabled areas keep their editable geometry but contribute no progress,
    // even if a retained one-time phase had completed before disabling it.
    if (sequence.spanSettings?.[id]?.enabled === false) return 0;
    return Object.hasOwn(progressOverrides, id)
      ? clamp(numberOr(progressOverrides[id], scrollProgress(position, start, end)), 0, 1)
      : scrollProgress(position, start, end);
  };
  const words = Object.fromEntries(sequence.words.map(word => {
    const reveal = sampleProgress(`${word.id}-peak`, word.revealStart, word.revealEnd);
    const fade = word.persistent ? 0 : sampleProgress(`${word.id}-back`, word.fadeStart, word.fadeEnd);
    const brightness = word.reveal === 'fade' ? reveal : 1;
    const revealedOpacity = floor + (word.peak - floor) * brightness;
    const returnOpacity = word.returnOpacity ?? floor;
    return [word.id, {
      reveal,
      fade,
      // Wipes keep their peak paint opacity; their mask controls what is seen.
      // Fade reveals change the full item's brightness without a spatial mask.
      opacity: revealedOpacity + (returnOpacity - revealedOpacity) * fade,
      cut: reveal * 100
    }];
  }));
  return {
    words,
    lampProgress: sampleProgress('lamp-end', sequence.lampStart ?? 0, sequence.lampEnd),
    spanProgress: Object.fromEntries((sequence.spans || []).map(span => [span.id, sampleProgress(span.id, span.start, span.end)]))
  };
}
