import { sampleScrollSequence, scrollProgress } from './scroll-sequence.js';

// One-time progress belongs to this page load, not saved guide preferences.
// Each span has its own high-water mark, so overlaps remain independent.
export function createScrollPlayback() {
  const reached = new Map();
  return {
    sample(sequence, scroll, dim = .22, { record = true, revealProgress = {} } = {}) {
      if (!record) return sampleScrollSequence(sequence, scroll, dim);
      const overrides = {};
      const liveIds = new Set(sequence.spans.map(span => span.id));
      for (const id of reached.keys()) if (!liveIds.has(id)) reached.delete(id);
      for (const span of sequence.spans) {
        // Disabling an area suspends it without consuming or erasing its
        // page-load history. Replay remains the explicit way to start again.
        if (span.enabled === false) continue;
        // A lamp touch supplies reveal progress without advancing the scroll
        // clock, lamp fade, or return phases. Normal one-time history retains it.
        const supplied = span.kind === 'reveal' ? revealProgress[span.id] : 0;
        const manual = Number.isFinite(supplied) ? Math.max(0, Math.min(1, supplied)) : 0;
        const current = Math.max(manual, scrollProgress(Number.isFinite(scroll) ? scroll : 0, span.start, span.end));
        if (!span.oneTime) {
          reached.delete(span.id);
          if (manual > 0) overrides[span.id] = current;
          continue;
        }
        const maximum = Math.max(reached.get(span.id) ?? 0, current);
        reached.set(span.id, maximum);
        overrides[span.id] = maximum;
      }
      return sampleScrollSequence(sequence, scroll, dim, overrides);
    },
    reset() { reached.clear(); }
  };
}
