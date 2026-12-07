import assert from 'node:assert/strict';
import { createGuideHistory } from '../dist/guide-history.js';
import { buildScrollSequence } from '../dist/scroll-sequence.js';

const snapshot = (step = 0) => ({
  startOffset: step,
  intelligenceDistance: 20 + step,
  markerSpacing: 10 + step,
  lampEnd: 70 + step * 2,
  referenceOffset: -step,
  markerPositions: { 'sequence-start': step, 'intelligence-peak': 20 + step, 'light-peak': 65 + step }
});
const original = snapshot();
const history = createGuideHistory(original);
assert.equal(history.canUndo, false);
assert.equal(history.canRedo, false);
assert.equal(history.undo(), null);
assert.equal(history.redo(), null);
assert.equal(history.commit(snapshot()), false, 'An identical commit creates no undo entry');

// Every input and output is isolated, including the nested marker map.
original.startOffset = 999;
original.markerPositions['light-peak'] = 999;
assert.deepEqual(history.serialize().present, snapshot());
const edited = snapshot(1);
assert.equal(history.commit(edited), true);
edited.lampEnd = 999;
edited.markerPositions['sequence-start'] = 999;
assert.deepEqual(history.serialize().present, snapshot(1));
assert.equal(history.commit(snapshot(2)), true);
const undone = history.undo();
assert.deepEqual(undone, snapshot(1), 'Undo restores all guide fields as one transaction');
undone.referenceOffset = 999;
undone.markerPositions['light-peak'] = 999;
assert.deepEqual(history.serialize().present, snapshot(1));
assert.equal(history.canRedo, true);

const reordered = {
  markerPositions: { 'light-peak': 66, 'intelligence-peak': 21, 'sequence-start': 1 },
  referenceOffset: -1, lampEnd: 72, markerSpacing: 11, intelligenceDistance: 21, startOffset: 1
};
assert.equal(history.commit(reordered), false, 'Object key order is not a meaningful change');
assert.equal(history.canRedo, true, 'A no-op must preserve redo');
assert.equal(history.commit({ ...snapshot(1), markerPositions: { bad: NaN } }), false);
assert.equal(history.canRedo, true, 'An invalid commit must not erase redo');
const redone = history.redo();
assert.deepEqual(redone, snapshot(2));
redone.markerPositions['light-peak'] = 999;
assert.deepEqual(history.serialize().present, snapshot(2));
assert.equal(history.redo(), null);
assert.deepEqual(history.undo(), snapshot(1));
assert.deepEqual(history.undo(), snapshot());
assert.equal(history.undo(), null);
assert.deepEqual(history.redo(), snapshot(1));
assert.deepEqual(history.redo(), snapshot(2));

// A genuine edit branches the history; resetting is just another undoable edit.
assert.deepEqual(history.undo(), snapshot(1));
assert.equal(history.commit(snapshot(3)), true);
assert.equal(history.canRedo, false);
assert.equal(history.redo(), null);
assert.deepEqual(history.undo(), snapshot(1));
assert.deepEqual(history.redo(), snapshot(3));
assert.equal(history.commit(snapshot()), true, 'Reset can commit the default guide settings normally');
assert.deepEqual(history.undo(), snapshot(3), 'Reset must be undoable');
assert.deepEqual(history.redo(), snapshot());

const exposed = history.serialize();
exposed.present.lampEnd = 999;
exposed.present.markerPositions['light-peak'] = 999;
exposed.past[0].markerPositions['light-peak'] = 999;
exposed.past.push(snapshot(99));
assert.deepEqual(history.serialize().present, snapshot());
assert.ok(history.serialize().past.every(value => value.markerPositions['light-peak'] !== 999));

// Preserve the newest past entries and redo in the correct chronological order.
const bounded = createGuideHistory(snapshot(), null, 3);
for (let step = 1; step <= 6; step++) bounded.commit(snapshot(step));
assert.deepEqual(bounded.serialize().past, [snapshot(3), snapshot(4), snapshot(5)]);
for (const step of [5, 4, 3]) assert.deepEqual(bounded.undo(), snapshot(step));
assert.equal(bounded.undo(), null);
for (const step of [4, 5, 6]) assert.deepEqual(bounded.redo(), snapshot(step));
assert.equal(bounded.redo(), null);
const defaultBound = createGuideHistory(snapshot());
for (let step = 1; step <= 55; step++) defaultBound.commit(snapshot(step));
assert.equal(defaultBound.serialize().past.length, 50);
assert.deepEqual(defaultBound.serialize().past[0], snapshot(5));
const noUndo = createGuideHistory(snapshot(), null, 0);
assert.equal(noUndo.commit(snapshot(1)), true);
assert.equal(noUndo.canUndo, false);
assert.equal(noUndo.undo(), null);

// Rehydrate both stacks only when persisted present matches current settings.
bounded.undo();
bounded.undo();
const saved = bounded.serialize();
const persistedJSON = JSON.parse(JSON.stringify(saved));
const restored = createGuideHistory(snapshot(4), persistedJSON, 3);
assert.deepEqual(restored.serialize(), saved);
assert.deepEqual(restored.redo(), snapshot(5));
assert.deepEqual(restored.redo(), snapshot(6));
const savedUnchanged = JSON.stringify(saved);
const restoredReordered = createGuideHistory({ ...saved.present, markerPositions: Object.fromEntries(Object.entries(saved.present.markerPositions).reverse()) }, saved, 3);
assert.equal(restoredReordered.canUndo, true);
assert.equal(restoredReordered.canRedo, true);
saved.present.markerPositions['light-peak'] = 999;
saved.past[0].lampEnd = 999;
saved.future[0].markerPositions['light-peak'] = 999;
assert.deepEqual(restoredReordered.serialize(), JSON.parse(savedUnchanged));
const restoredOutput = restoredReordered.serialize();
restoredOutput.future[0].markerPositions['light-peak'] = 999;
assert.deepEqual(restoredReordered.redo(), snapshot(5));

const mismatched = createGuideHistory(snapshot(99), JSON.parse(savedUnchanged));
assert.equal(mismatched.canUndo, false);
assert.equal(mismatched.canRedo, false);
assert.deepEqual(mismatched.serialize().present, snapshot(99));
const limitOnRestore = createGuideHistory(snapshot(3), {
  version: 1, present: snapshot(3), past: [snapshot(), snapshot(1), snapshot(2)],
  future: [snapshot(4), snapshot(5), snapshot(6)]
}, 1);
assert.deepEqual(limitOnRestore.serialize().past, [snapshot(2)]);
assert.deepEqual(limitOnRestore.serialize().future, [snapshot(4)]);

const valid = { version: 1, past: [snapshot()], present: snapshot(1), future: [snapshot(2)] };
const sparse = new Array(1);
const corruptPresent = { ...snapshot(1), markerPositions: { bad: Infinity } };
for (const persisted of [
  null, undefined, false, 5, 'history', [], {},
  { ...valid, version: 2 }, { ...valid, version: '1' },
  { ...valid, past: {} }, { ...valid, future: {} },
  { ...valid, past: sparse }, { ...valid, future: [null] },
  { ...valid, past: [{ ...snapshot(), lampEnd: NaN }] },
  { ...valid, present: corruptPresent },
  { ...valid, present: { ...snapshot(1), markerPositions: [] } },
  { ...valid, past: [new Date()] },
  Object.defineProperty({}, 'version', { get() { throw new Error('Corrupt getter'); } })
]) {
  const fresh = createGuideHistory(snapshot(1), persisted);
  assert.deepEqual(fresh.serialize(), { version: 1, past: [], present: snapshot(1), future: [] },
    'Malformed persistence must be discarded as a whole without changing the initial settings');
}
assert.throws(() => createGuideHistory({}), TypeError);
assert.equal(createGuideHistory(snapshot(), null, NaN).commit(snapshot(1)), true);

// Independent spans can overlap and carry their own one-time preference. Both
// endpoints and that preference belong to the same undoable settings snapshot.
const spanSnapshot = () => ({ ...snapshot(), spanSettings: {
  'intelligence-peak': { start: 0, end: 35, oneTime: false, enabled: true },
  'in-peak': { start: 10, end: 30, oneTime: true, enabled: true },
  'lamp-end': { start: 0, end: 70, oneTime: false, enabled: true }
} });
const spanInitial = spanSnapshot();
const spanHistory = createGuideHistory(spanInitial);
spanInitial.spanSettings['in-peak'].start = 999;
assert.deepEqual(spanHistory.serialize().present, spanSnapshot());
const spanEdit = spanSnapshot();
spanEdit.spanSettings['in-peak'] = { start: 5, end: 65, oneTime: false, enabled: true };
assert.equal(spanHistory.commit(spanEdit), true);
spanEdit.spanSettings['in-peak'].end = 999;
assert.deepEqual(spanHistory.undo(), spanSnapshot());
const spanRedo = spanHistory.redo();
assert.deepEqual(spanRedo.spanSettings['in-peak'], { start: 5, end: 65, oneTime: false, enabled: true });
spanRedo.spanSettings['in-peak'].oneTime = true;
assert.equal(spanHistory.serialize().present.spanSettings['in-peak'].oneTime, false);
assert.equal(spanHistory.commit({ ...spanHistory.serialize().present, spanSettings: {
  ...spanHistory.serialize().present.spanSettings,
  'in-peak': { start: 5, end: 65, oneTime: true, enabled: true }
} }), true, 'A one-time-only change is undoable');
assert.equal(spanHistory.undo().spanSettings['in-peak'].oneTime, false);
assert.equal(spanHistory.commit({ ...spanHistory.serialize().present, spanSettings: Object.fromEntries(
  Object.entries(spanHistory.serialize().present.spanSettings).reverse()
) }), false, 'Span key order does not discard redo');
assert.equal(spanHistory.canRedo, true);
for (const invalid of [null, [], { bad: { start: 10, end: 5, oneTime: false } },
  { bad: { start: 10, end: Infinity, oneTime: false } }, { bad: { start: 0, end: 5, oneTime: 'yes' } },
  { bad: { start: 0, end: 5, oneTime: false, enabled: 'yes' } }]) {
  assert.equal(spanHistory.commit({ ...spanSnapshot(), spanSettings: invalid }), false);
  assert.equal(spanHistory.canRedo, true);
}
const spanSaved = JSON.parse(JSON.stringify(spanHistory.serialize()));
assert.deepEqual(createGuideHistory(spanSaved.present, spanSaved).serialize(), spanSaved);

// Restoring a history from the line-only version must still work when the new
// current settings contain migrated area ranges.
const oldInitial = snapshot();
const oldEdited = snapshot(1);
const oldHistory = createGuideHistory(oldInitial);
oldHistory.commit(oldEdited);
const migrated = { ...oldEdited, spanSettings: buildScrollSequence(oldEdited).spanSettings };
const legacyRestore = createGuideHistory(migrated, oldHistory.serialize());
assert.equal(legacyRestore.canUndo, true, 'Existing line history survives its conversion to spans');
assert.deepEqual(legacyRestore.undo(), oldInitial);

// Enabling an area is a complete, independently undoable settings change.
const enabledInitial = { ...snapshot(), spanSettings: buildScrollSequence().spanSettings };
const enabledHistory = createGuideHistory(enabledInitial);
const enabledEdit = structuredClone(enabledInitial);
enabledEdit.spanSettings['in-back'].enabled = true;
assert.equal(enabledHistory.commit(enabledEdit), true, 'An enabled-only change records history');
enabledEdit.spanSettings['in-back'].enabled = false;
assert.equal(enabledHistory.serialize().present.spanSettings['in-back'].enabled, true,
  'Later input mutation cannot change saved enabled state');
assert.deepEqual(enabledHistory.undo(), enabledInitial, 'Undo restores the disabled area without changing its range');
const enabledRedo = enabledHistory.redo();
assert.equal(enabledRedo.spanSettings['in-back'].enabled, true);
enabledRedo.spanSettings['in-back'].enabled = false;
assert.equal(enabledHistory.serialize().present.spanSettings['in-back'].enabled, true,
  'Returned snapshots do not expose enabled state by reference');
const enabledSaved = JSON.parse(JSON.stringify(enabledHistory.serialize()));
assert.deepEqual(createGuideHistory(enabledSaved.present, enabledSaved).serialize(), enabledSaved,
  'Enabled flags survive history persistence');

// Histories written before enabled flags existed inherit canonical defaults,
// preserving their geometry and availability rather than rejecting the stack.
const legacyFlags = structuredClone(enabledInitial);
for (const span of Object.values(legacyFlags.spanSettings)) delete span.enabled;
const legacyFlagsPast = structuredClone(legacyFlags);
legacyFlagsPast.spanSettings['light-peak'].start = 45;
const flagRestore = createGuideHistory(enabledInitial, {
  version: 1, past: [legacyFlagsPast], present: legacyFlags, future: []
});
assert.equal(flagRestore.canUndo, true, 'Old area histories remain compatible without enabled fields');
const oldAreaUndo = flagRestore.undo();
assert.equal(oldAreaUndo.spanSettings['light-peak'].start, 45, 'Legacy geometry is retained');
assert.equal(oldAreaUndo.spanSettings['light-peak'].enabled, true, 'Ordinary areas inherit enabled defaults');
assert.equal(oldAreaUndo.spanSettings['in-back'].enabled, false, '09 inherits its disabled default');
assert.equal(oldAreaUndo.spanSettings['a-back'].enabled, false, '10 inherits its disabled default');
assert.equal(oldAreaUndo.spanSettings['new-back'].enabled, false, '11 inherits its disabled default');

console.log('Guide history regression checks passed: isolated snapshots, overlapping spans, enabled and one-time preferences, multi-field undo/redo, no-op redo preservation, branching, undoable reset, limits, legacy migration, and corrupt input.');
