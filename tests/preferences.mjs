import assert from 'node:assert/strict';
import { buildScrollSequence } from '../dist/scroll-sequence.js';
import { createGuideHistory } from '../dist/guide-history.js';
import { migrateOneTimeDefaults, migrateEnabledDefaults } from '../dist/preferences.js';

function snapshot(offset = 0) {
  const sequence = buildScrollSequence({spanSettings: {
    'intelligence-peak': {start: 10 + offset, end: 110 + offset, oneTime: false},
    'in-peak': {start: 25 + offset, end: 70 + offset, oneTime: false},
    'light-peak': {start: 40 + offset, end: 140 + offset, oneTime: false},
    'lamp-end': {start: 5 + offset, end: 90 + offset, oneTime: true}
  }});
  return {
    startOffset: sequence.spanSettings['intelligence-peak'].start,
    intelligenceDistance: 100, markerSpacing: 10,
    lampEnd: sequence.lampEnd, referenceOffset: 17 + offset,
    markerPositions: sequence.markerPositions, spanSettings: sequence.spanSettings
  };
}

const history = createGuideHistory(snapshot());
history.commit(snapshot(5));
history.commit(snapshot(10));
history.undo();
const saved = {
  ...snapshot(5), preferenceRevision: 7, guideHistory: history.serialize(),
  speed: 300, characterSpeed: 850, reappearanceMs: 2400,
  separated: true, scrollWithPage: true, referenceLine: false,
  extraPreference: {nested: ['kept']}
};
const original = structuredClone(saved);
const migrated = migrateOneTimeDefaults(saved);
assert.equal(migrated.preferenceRevision, 8);
assert.deepEqual(saved, original, 'Migration does not mutate saved preferences');
for (const field of ['speed', 'characterSpeed', 'reappearanceMs', 'referenceOffset', 'separated', 'scrollWithPage', 'referenceLine', 'extraPreference']) {
  assert.deepEqual(migrated[field], saved[field], `${field} survives migration`);
}
function assertChangedDefaults(before, after) {
  assert.equal(Object.keys(after.spanSettings).length, 12);
  assert.deepEqual(after.markerPositions, before.markerPositions, 'Legacy endpoint geometry is unchanged');
  for (const [id, span] of Object.entries(after.spanSettings)) {
    assert.equal(span.oneTime, id !== 'lamp-end', `${id} has the requested default`);
    assert.equal(span.start, before.spanSettings[id].start, `${id} start is preserved`);
    assert.equal(span.end, before.spanSettings[id].end, `${id} finish is preserved`);
  }
}
assertChangedDefaults(saved, migrated);
assertChangedDefaults(saved.guideHistory.present, migrated.guideHistory.present);
for (const stack of ['past', 'future']) {
  assert.equal(migrated.guideHistory[stack].length, saved.guideHistory[stack].length);
  saved.guideHistory[stack].forEach((value, index) => assertChangedDefaults(value, migrated.guideHistory[stack][index]));
}
const restored = createGuideHistory(migrated, migrated.guideHistory);
assert.equal(restored.canUndo, true, 'Existing undo is still available after migration');
assert.equal(restored.canRedo, true, 'Existing redo is still available after migration');
assert.equal(restored.undo().spanSettings['light-peak'].start, 40);
assert.equal(restored.redo().spanSettings['light-peak'].start, 45);
assert.equal(restored.redo().spanSettings['light-peak'].start, 50);

migrated.spanSettings['light-peak'].start = 999;
migrated.guideHistory.past[0].markerPositions['light-peak'] = 999;
migrated.extraPreference.nested.push('new');
assert.deepEqual(saved, original, 'Migrated preferences and history have independent nested values');

const current = {...saved, preferenceRevision: 8};
assert.equal(migrateOneTimeDefaults(current), current, 'The migration only runs once');
assert.equal(migrateOneTimeDefaults(migrated), migrated, 'Reapplying migration cannot reset later choices');
for (const revision of [6, 9, undefined]) {
  const other = {...saved, preferenceRevision: revision};
  assert.equal(migrateOneTimeDefaults(other), other, 'Other revisions are untouched');
}
for (const invalid of [null, undefined, [], 7]) assert.equal(migrateOneTimeDefaults(invalid), invalid);

const legacy = {...snapshot(), preferenceRevision: 7};
delete legacy.spanSettings;
legacy.guideHistory = {version: 1, present: structuredClone(legacy), past: [], future: []};
const upgradedLegacy = migrateOneTimeDefaults(legacy);
assert.equal(Object.keys(upgradedLegacy.spanSettings).length, 12, 'Endpoint-only preferences acquire canonical areas');
assert.equal(upgradedLegacy.spanSettings['lamp-end'].oneTime, false);

const corrupt = structuredClone(saved);
corrupt.guideHistory.past[0].spanSettings['light-peak'].start = NaN;
assert.equal(migrateOneTimeDefaults(corrupt).guideHistory, null, 'Malformed history is discarded instead of silently repaired');
assert.equal(migrateOneTimeDefaults({...saved, guideHistory: {version: 1}}).guideHistory, null);

// Revision 8 saved one-time choices but had no per-area enable switch. The
// upgrade adds that switch without replacing those choices or any geometry.
const enabledSaved = {...structuredClone(saved), preferenceRevision: 8};
for (const value of [enabledSaved, enabledSaved.guideHistory.present,
  ...enabledSaved.guideHistory.past, ...enabledSaved.guideHistory.future]) {
  for (const span of Object.values(value.spanSettings)) delete span.enabled;
}
const enabledOriginal = structuredClone(enabledSaved);
const enabledMigrated = migrateEnabledDefaults(enabledSaved);
assert.equal(enabledMigrated.preferenceRevision, 9);
const disabledIds = new Set(['in-back', 'a-back', 'new-back']);
function assertEnabledDefaults(before, after) {
  assert.equal(Object.keys(after.spanSettings).length, 12);
  assert.deepEqual(after.markerPositions, before.markerPositions, 'Enable migration preserves legacy endpoint positions');
  for (const field of ['startOffset', 'intelligenceDistance', 'markerSpacing', 'lampEnd', 'referenceOffset']) {
    assert.equal(after[field], before[field], `Enable migration preserves ${field}`);
  }
  for (const [id, span] of Object.entries(after.spanSettings)) {
    assert.equal(span.enabled, !disabledIds.has(id), `${id} has the requested enable default`);
    assert.equal(span.oneTime, before.spanSettings[id].oneTime, `${id} retains its one-time choice`);
    assert.equal(span.start, before.spanSettings[id].start, `${id} retains its start`);
    assert.equal(span.end, before.spanSettings[id].end, `${id} retains its finish`);
  }
}
assertEnabledDefaults(enabledSaved, enabledMigrated);
assertEnabledDefaults(enabledSaved.guideHistory.present, enabledMigrated.guideHistory.present);
for (const stack of ['past', 'future']) {
  assert.equal(enabledMigrated.guideHistory[stack].length, enabledSaved.guideHistory[stack].length);
  enabledSaved.guideHistory[stack].forEach((value, index) => assertEnabledDefaults(value, enabledMigrated.guideHistory[stack][index]));
}
for (const field of ['speed', 'characterSpeed', 'reappearanceMs', 'separated', 'scrollWithPage', 'referenceLine', 'extraPreference']) {
  assert.deepEqual(enabledMigrated[field], enabledSaved[field], `Enable migration retains ${field}`);
}
assert.equal(enabledMigrated.spanSettings['intelligence-peak'].oneTime, false,
  'An explicitly repeatable text area stays repeatable');
assert.equal(enabledMigrated.spanSettings['lamp-end'].oneTime, true,
  'An explicitly one-time lamp stays one-time');
const enabledHistory = createGuideHistory(enabledMigrated, enabledMigrated.guideHistory);
assert.equal(enabledHistory.canUndo, true, 'Undo remains available after adding enable switches');
assert.equal(enabledHistory.canRedo, true, 'Redo remains available after adding enable switches');
assert.equal(enabledHistory.undo().spanSettings['light-peak'].start, 40);
assert.equal(enabledHistory.redo().spanSettings['light-peak'].start, 45);
assert.equal(enabledHistory.redo().spanSettings['light-peak'].start, 50);
assert.deepEqual(enabledSaved, enabledOriginal, 'Enable migration does not mutate the source');
enabledMigrated.spanSettings['in-back'].enabled = true;
enabledMigrated.spanSettings['intelligence-peak'].enabled = false;
assert.equal(migrateEnabledDefaults(enabledMigrated), enabledMigrated,
  'Later explicit enable choices are not reset on subsequent visits');
enabledMigrated.guideHistory.past[0].spanSettings['light-peak'].start = 999;
enabledMigrated.extraPreference.nested.push('changed');
assert.deepEqual(enabledSaved, enabledOriginal, 'Enable migration deeply isolates preference and history values');
for (const revision of [7, 9, 10, undefined]) {
  const other = {...enabledSaved, preferenceRevision: revision};
  assert.equal(migrateEnabledDefaults(other), other, 'Enable migration leaves other revisions unchanged');
}
for (const invalid of [null, undefined, [], 8]) assert.equal(migrateEnabledDefaults(invalid), invalid);

const enabledLegacy = {...structuredClone(legacy), preferenceRevision: 8};
const enabledLegacyResult = migrateEnabledDefaults(enabledLegacy);
assert.equal(enabledLegacyResult.preferenceRevision, 9);
assert.equal(Object.keys(enabledLegacyResult.spanSettings).length, 12);
assert.equal(enabledLegacyResult.spanSettings['in-back'].enabled, false);
assert.equal(enabledLegacyResult.spanSettings['lamp-end'].enabled, true);
const invalidEnabledHistory = structuredClone(enabledSaved);
invalidEnabledHistory.guideHistory.future[0].spanSettings['light-peak'].enabled = 'yes';
assert.equal(migrateEnabledDefaults(invalidEnabledHistory).guideHistory, null,
  'A present but malformed enable flag cannot silently repair history');
const invalidRangeHistory = structuredClone(enabledSaved);
invalidRangeHistory.guideHistory.past[0].spanSettings['in-peak'].end = NaN;
assert.equal(migrateEnabledDefaults(invalidRangeHistory).guideHistory, null);
assert.equal(migrateEnabledDefaults({...enabledSaved, guideHistory: {version: 1}}).guideHistory, null);

console.log('Preference migration checks passed: one-time and enabled defaults, preserved choices and overlaps, tuning, Undo/Redo geometry, legacy areas, input isolation, and revision guards.');
