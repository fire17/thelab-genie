// Guide settings only: no DOM, storage, or live animation state belongs here.
import { buildScrollSequence, DEFAULT_SPAN_SETTINGS } from './scroll-sequence.js';
const FIELDS = ['startOffset', 'intelligenceDistance', 'markerSpacing', 'lampEnd', 'referenceOffset'];
const isPlainObject = value => value !== null && typeof value === 'object'
  && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);

function copySnapshot(value) {
  try {
    if (!isPlainObject(value) || !FIELDS.every(key => Object.hasOwn(value, key) && Number.isFinite(value[key]))) return null;
    if (!Object.hasOwn(value, 'markerPositions') || !isPlainObject(value.markerPositions)) return null;
    const entries = Object.entries(value.markerPositions);
    if (!entries.every(([, position]) => Number.isFinite(position))) return null;
    const snapshot = { ...Object.fromEntries(FIELDS.map(key => [key, value[key]])), markerPositions: Object.fromEntries(entries) };
    if (Object.hasOwn(value, 'spanSettings')) {
      if (!isPlainObject(value.spanSettings)) return null;
      const spans = Object.entries(value.spanSettings);
      if (!spans.every(([, span]) => isPlainObject(span)
        && Number.isFinite(span.start) && Number.isFinite(span.end)
        && span.end > span.start && typeof span.oneTime === 'boolean'
        && (!Object.hasOwn(span, 'enabled') || typeof span.enabled === 'boolean'))) return null;
      snapshot.spanSettings = Object.fromEntries(spans.map(([id, span]) => [id, {
        start: span.start, end: span.end, oneTime: span.oneTime,
        enabled: typeof span.enabled === 'boolean' ? span.enabled : DEFAULT_SPAN_SETTINGS[id]?.enabled ?? true
      }]));
    }
    return snapshot;
  } catch {
    return null;
  }
}

function sameSnapshot(a, b) {
  if (!FIELDS.every(key => a[key] === b[key])) return false;
  const keys = Object.keys(a.markerPositions);
  if (keys.length !== Object.keys(b.markerPositions).length
    || !keys.every(key => Object.hasOwn(b.markerPositions, key) && a.markerPositions[key] === b.markerPositions[key])) return false;
  if (!a.spanSettings && !b.spanSettings) return true;
  // Old histories recorded endpoints. Compare their migrated intervals so an
  // upgrade can retain Undo/Redo without losing the original line positions.
  const aSpans = a.spanSettings ?? buildScrollSequence(a).spanSettings;
  const bSpans = b.spanSettings ?? buildScrollSequence(b).spanSettings;
  if (!aSpans || !bSpans) return false;
  const ids = Object.keys(aSpans);
  return ids.length === Object.keys(bSpans).length && ids.every(id => {
    const first = aSpans[id], second = bSpans[id];
    return second && first.start === second.start && first.end === second.end && first.oneTime === second.oneTime
      && first.enabled === second.enabled;
  });
}

function copySnapshots(values) {
  if (!Array.isArray(values)) return null;
  const copies = [];
  for (const value of values) {
    const snapshot = copySnapshot(value);
    if (!snapshot) return null;
    copies.push(snapshot);
  }
  return copies;
}

export function createGuideHistory(initial, persisted = null, limit = 50) {
  let present = copySnapshot(initial);
  if (!present) throw new TypeError('Guide history requires a valid initial settings snapshot.');
  const capacity = Number.isFinite(limit) && limit >= 0 ? Math.floor(limit) : 50;
  let past = [], future = [];

  // A restored stack is useful only for the settings currently on screen.
  // Discard the entire history if any record is malformed or out of sync.
  try {
    if (isPlainObject(persisted) && persisted.version === 1) {
      const restoredPresent = copySnapshot(persisted.present);
      const restoredPast = copySnapshots(persisted.past);
      const restoredFuture = copySnapshots(persisted.future);
      if (restoredPresent && restoredPast && restoredFuture && sameSnapshot(present, restoredPresent)) {
        present = restoredPresent;
        past = capacity ? restoredPast.slice(-capacity) : [];
        future = restoredFuture.slice(0, capacity);
      }
    }
  } catch {
    // Unrecognized or corrupt persisted data leaves the fresh initial state.
  }

  function remember(snapshot) {
    past.push(snapshot);
    if (past.length > capacity) past.splice(0, past.length - capacity);
  }

  return {
    get canUndo() { return past.length > 0; },
    get canRedo() { return future.length > 0; },
    commit(snapshot) {
      const next = copySnapshot(snapshot);
      if (!next || sameSnapshot(present, next)) return false;
      remember(present);
      present = next;
      future = [];
      return true;
    },
    undo() {
      if (!past.length) return null;
      future.unshift(present);
      if (future.length > capacity) future.length = capacity;
      present = past.pop();
      return copySnapshot(present);
    },
    redo() {
      if (!future.length) return null;
      remember(present);
      present = future.shift();
      return copySnapshot(present);
    },
    serialize() {
      return { version: 1, past: past.map(copySnapshot), present: copySnapshot(present), future: future.map(copySnapshot) };
    }
  };
}
