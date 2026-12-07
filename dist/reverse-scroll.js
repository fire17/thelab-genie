// Reverse scroll restoration follows the latest target, never a queued timeline.
// Text reappearance has a configurable minimum; text disappearance releases quickly.
// The lamp owns a separate clock, including a half-second minimum full fade-out.
// Paint visibility, wipe position, and normalized return phase remain separate.
const EPSILON = 1e-10;
export const LAMP_FADE_DURATION_MS = 500;
const clamp = value => Math.min(1, Math.max(0, value));
const finite = (value, fallback) => typeof value === 'number' && Number.isFinite(value) ? value : fallback;
const approach = (value, target, step) => value < target
  ? Math.min(target, value + step) : Math.max(target, value - step);

function definition(word, dim) {
  const peak = clamp(finite(word.peak, 1));
  return {
    id: word.id,
    peak,
    floor: dim,
    span: peak - dim,
    returned: clamp(finite(word.returnOpacity, dim)),
    wipe: word.reveal === 'wipe',
    persistent: !!word.persistent
  };
}

function envelope(opacity, meta) {
  return Math.abs(meta.span) < EPSILON ? 0 : clamp((opacity - meta.floor) / meta.span);
}

function targetFor(raw, meta) {
  const reveal = clamp(finite(raw?.reveal, 0));
  const fade = meta.persistent ? 0 : clamp(finite(raw?.fade, 0));
  // A wipe's paint can be at peak while its mask is entirely dim. Combine
  // these before smoothing so jumping between two hidden phases stays hidden.
  const visible = meta.wipe && reveal === 0 ? 0
    : envelope(clamp(finite(raw?.opacity, meta.floor)), meta);
  return { reveal, fade, visible };
}

function phaseCeiling(state) {
  return envelope(state.meta.peak + (state.meta.returned - state.meta.peak) * state.fade, state.meta);
}

function equalDefinition(a, b) {
  return a.peak === b.peak && a.floor === b.floor && a.returned === b.returned
    && a.wipe === b.wipe && a.persistent === b.persistent;
}

export function createReverseScrollSmoother({ durationMs = 1000 } = {}) {
  const defaultDuration = typeof durationMs === 'number' && Number.isFinite(durationMs) && durationMs >= 0 ? durationMs : 1000;
  const releaseDuration = 150;
  let states = new Map();
  let initialized = false, lastNow = 0, lastScroll = 0, smoothing = false;
  let lamp = 0, lampTarget = 0;

  function wordsPending() {
    for (const state of states.values()) {
      if (Math.abs(state.reveal - state.target.reveal) > EPSILON
        || Math.abs(state.fade - state.target.fade) > EPSILON
        || Math.abs(state.visible - state.target.visible) > EPSILON) return true;
    }
    return false;
  }

  function advanceWords(riseStep, releaseStep) {
    for (const state of states.values()) {
      state.reveal = approach(state.reveal, state.target.reveal,
        state.target.reveal > state.reveal ? riseStep : releaseStep);
      state.fade = approach(state.fade, state.target.fade,
        state.target.fade < state.fade ? riseStep : releaseStep);
      const visible = approach(state.visible, state.target.visible,
        state.target.visible > state.visible ? riseStep : releaseStep);
      // Store the constrained value, rather than banking unused brightness.
      // The normalized return phase makes even Intelligence's .8 -> .9
      // restoration take a full second when its complete phase is reversed.
      state.visible = Math.min(visible, phaseCeiling(state));
    }
  }

  return {
    update(sequence, rawSample, { scroll = 0, now = 0, dim = .22, immediate = false, lampSeed = null, durationMs = defaultDuration, directWords = [] } = {}) {
      const duration = typeof durationMs === 'number' && Number.isFinite(durationMs) && durationMs >= 0 ? durationMs : defaultDuration;
      const bypassWords = immediate || duration === 0;
      const position = finite(scroll, lastScroll);
      const timestamp = initialized ? Math.max(lastNow, finite(now, lastNow)) : finite(now, 0);
      const floor = clamp(finite(dim, .22));
      const seeded = typeof lampSeed === 'number' && Number.isFinite(lampSeed);
      const direction = initialized ? position - lastScroll : 0;

      // Elapsed time belongs to the old target. A target just received after a
      // long idle period cannot spend that idle time restoring immediately.
      if (initialized && !immediate) {
        const elapsed = timestamp - lastNow;
        if (smoothing && !bypassWords) advanceWords(elapsed / duration, elapsed / releaseDuration);
        const lampDuration = lampTarget > lamp ? LAMP_FADE_DURATION_MS : duration;
        lamp = lampDuration === 0 ? lampTarget : approach(lamp, lampTarget, elapsed / lampDuration);
      }
      const stillPending = initialized && smoothing && wordsPending();

      const nextStates = new Map();
      for (const word of sequence.words) {
        const meta = definition(word, floor);
        const target = targetFor(rawSample.words[word.id], meta);
        let state = states.get(word.id);
        if (!initialized || bypassWords || !state || !equalDefinition(state.meta, meta)) {
          state = { meta, target, reveal: target.reveal, fade: target.fade, visible: target.visible };
        } else {
          state.meta = meta;
          state.target = target;
        }
        nextStates.set(word.id, state);
      }
      states = nextStates;
      lampTarget = clamp(finite(rawSample.lampProgress, 0));

      if (!initialized || immediate) {
        lamp = lampTarget;
      } else {
        if (seeded) lamp = clamp(lampSeed);
        // Turning reappearance timing off affects restoration only. Fading
        // away still receives its independent half-second full-range minimum.
        if (duration === 0 && lampTarget < lamp) lamp = lampTarget;
      }

      if (!initialized || bypassWords) {
        smoothing = false;
      } else {
        smoothing = stillPending || direction < 0;
        if (!smoothing) {
          for (const state of states.values()) {
            state.reveal = state.target.reveal;
            state.fade = state.target.fade;
            state.visible = state.target.visible;
          }
        }
      }

      // A touch reveal has its own explicit timeline. Follow those words at
      // their requested pace even during reverse scrolling, while the lamp and
      // all other words retain their independent minimum-duration treatment.
      for (const id of directWords) {
        const state = states.get(id);
        if (!state) continue;
        state.reveal = state.target.reveal;
        state.fade = state.target.fade;
        state.visible = state.target.visible;
      }
      smoothing = smoothing && wordsPending();
      const lampPending = Math.abs(lamp - lampTarget) > EPSILON;
      initialized = true;
      lastNow = timestamp;
      lastScroll = position;
      const words = Object.fromEntries([...states].map(([id, state]) => [id, {
        ...rawSample.words[id],
        reveal: state.reveal,
        fade: state.fade,
        opacity: state.meta.floor + state.meta.span * state.visible,
        cut: state.reveal * 100
      }]));
      return { words, lampProgress: lamp, active: smoothing || lampPending };
    }
  };
}
