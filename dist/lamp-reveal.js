// A lamp tap supplies reveal progress; the host retains the real scroll position
// and the existing lamp/return clocks. No DOM or scroll state lives in this model.
// Speed up the whole touch timeline uniformly, including its stage minimum and
// custom-ruler bounds. Existing scroll and lamp fade clocks remain independent.
const PLAYBACK_RATE = 3;
const MIN_STAGE_MS = 220 / PLAYBACK_RATE;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const smooth = value => value * value * (3 - 2 * value);
const finite = (value, fallback) => typeof value === 'number' && Number.isFinite(value) ? value : fallback;
const enabledReveals = sequence => (sequence?.spans || []).filter(span =>
  span.kind === 'reveal' && span.enabled !== false
  && sequence?.spanSettings?.[span.id]?.enabled !== false
  && Number.isFinite(span.start) && Number.isFinite(span.end) && span.end > span.start);

export function createLampReveal() {
  let run = null;
  function clear() { run = null; }

  return {
    start(sequence, now, { reducedMotion = false } = {}) {
      // Further touches never rewind a running/completed reveal into darkness.
      if (run) return false;
      const spans = enabledReveals(sequence);
      if (!spans.length) return false;
      const first = Math.min(...spans.map(span => span.start));
      const last = Math.max(...spans.map(span => span.end));
      const extent = last - first;
      const duration = clamp(extent * 32, 1800, 3500) / PLAYBACK_RATE;
      const scale = duration / extent;
      const stages = spans.map(span => {
        // Preserve configured order and overlaps while giving very short spans
        // enough time to become visible, including at the end of a long ruler.
        const start = Math.min((span.start - first) * scale, duration - MIN_STAGE_MS);
        const end = Math.min(duration, Math.max(start + MIN_STAGE_MS, (span.end - first) * scale));
        return { id: span.id, start, end };
      });
      run = { started: finite(now, 0), elapsed: 0, stages, reducedMotion: !!reducedMotion };
      return true;
    },

    sample(sequence, now) {
      if (!run) return { progress: {}, active: false };
      run.elapsed = Math.max(run.elapsed, finite(now, run.started + run.elapsed) - run.started, 0);
      const enabledIds = new Set(enabledReveals(sequence).map(span => span.id));
      const progress = {};
      for (const stage of run.stages) {
        if (!enabledIds.has(stage.id)) continue;
        const fraction = run.reducedMotion ? 1 : clamp((run.elapsed - stage.start) / (stage.end - stage.start), 0, 1);
        progress[stage.id] = smooth(fraction);
      }
      return { progress, active: Object.values(progress).some(value => value < 1) };
    },

    cancel: clear,
    reset: clear,
  };
}
