import { buildScrollSequence } from './scroll-sequence.js';

const GUIDE_FIELDS = ['startOffset', 'intelligenceDistance', 'markerSpacing', 'lampEnd', 'referenceOffset'];
const DISABLED_BY_DEFAULT = new Set(['in-back', 'a-back', 'new-back']);
const isPlainObject = value => value !== null && typeof value === 'object'
  && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);

function defaultPlayback(snapshot) {
  const spans = buildScrollSequence(snapshot).spanSettings;
  return {
    ...structuredClone(snapshot),
    spanSettings: Object.fromEntries(Object.entries(spans).map(([id, span]) => [id, {
      ...span, oneTime: id !== 'lamp-end'
    }]))
  };
}

function defaultEnabled(snapshot) {
  const spans = buildScrollSequence(snapshot).spanSettings;
  return {
    ...structuredClone(snapshot),
    spanSettings: Object.fromEntries(Object.entries(spans).map(([id, span]) => [id, {
      ...span, enabled: !DISABLED_BY_DEFAULT.has(id)
    }]))
  };
}

function validGuideSnapshot(value) {
  if (!isPlainObject(value) || !GUIDE_FIELDS.every(key => Object.hasOwn(value, key) && Number.isFinite(value[key]))) return false;
  if (!isPlainObject(value.markerPositions) || !Object.values(value.markerPositions).every(Number.isFinite)) return false;
  if (!Object.hasOwn(value, 'spanSettings')) return true;
  return isPlainObject(value.spanSettings) && Object.values(value.spanSettings).every(span =>
    isPlainObject(span) && Number.isFinite(span.start) && Number.isFinite(span.end)
    && span.end > span.start && typeof span.oneTime === 'boolean'
    && (!Object.hasOwn(span, 'enabled') || typeof span.enabled === 'boolean'));
}

function migrateHistory(history, migrateSnapshot = defaultPlayback) {
  if (!isPlainObject(history) || history.version !== 1) return null;
  if (!Array.isArray(history.past) || !Array.isArray(history.future)
    || ![history.present, ...history.past, ...history.future].every(validGuideSnapshot)) return null;
  return {
    ...structuredClone(history),
    present: migrateSnapshot(history.present),
    past: history.past.map(migrateSnapshot),
    future: history.future.map(migrateSnapshot)
  };
}

// Apply the requested defaults once on upgrade, including every saved Undo/Redo
// snapshot. Geometry survives the upgrade; later per-area choices remain intact.
// Non-v7 inputs are returned unchanged so current and future revisions are safe.
export function migrateOneTimeDefaults(saved) {
  if (!isPlainObject(saved) || saved.preferenceRevision !== 7) return saved;
  const next = { ...defaultPlayback(saved), preferenceRevision: 8 };
  if (Object.hasOwn(saved, 'guideHistory')) next.guideHistory = migrateHistory(saved.guideHistory);
  return next;
}

// Enabling is independent of one-time playback. Apply the new stage defaults
// once, retaining every saved interval and each area's existing one-time choice.
export function migrateEnabledDefaults(saved) {
  if (!isPlainObject(saved) || saved.preferenceRevision !== 8) return saved;
  const next = { ...defaultEnabled(saved), preferenceRevision: 9 };
  if (Object.hasOwn(saved, 'guideHistory')) next.guideHistory = migrateHistory(saved.guideHistory, defaultEnabled);
  return next;
}
