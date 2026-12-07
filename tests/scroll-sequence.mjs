import assert from 'node:assert/strict';
import { buildScrollSequence, sampleScrollSequence, moveSequenceMarker, moveSequenceSpan, MAX_SCROLL_POSITION, DEFAULT_MARKER_POSITIONS, DEFAULT_SPAN_SETTINGS } from '../dist/scroll-sequence.js';

const close = (actual, expected, message) => {
  assert.ok(Math.abs(actual - expected) <= 1e-10, `${message}: ${actual} !== ${expected}`);
};
const sequence = buildScrollSequence();
const ids = ['intelligence', 'in', 'a', 'new', 'light', 'research', 'explore'];
const returnIds = ['intelligence', 'in', 'a', 'new'];
const textIds = ['sequence-start', ...ids.map(id => `${id}-peak`), ...returnIds.map(id => `${id}-back`)];
const textMarkers = value => value.markers.filter(marker => marker.id !== 'lamp-end');
const positionOf = (value, id) => id === 'lamp-end' ? value.lampEnd : value.markerPositions[id];

function assertValid(value) {
  assert.deepEqual(Object.keys(value.markerPositions), textIds);
  const markers = textMarkers(value);
  assert.deepEqual(markers.map(marker => marker.id), textIds);
  assert.deepEqual(markers.map(marker => marker.code), textIds.map((id, index) => String(index).padStart(2, '0')));
  for (let index = 0; index < markers.length; index++) {
    const marker = markers[index];
    assert.ok(Number.isFinite(marker.scroll) && marker.scroll >= 0 && marker.scroll <= MAX_SCROLL_POSITION);
    assert.equal(marker.scroll, value.markerPositions[marker.id]);
    if (index) assert.ok(marker.scroll - markers[index - 1].scroll >= 2 - 1e-10, 'Text markers must retain at least 2px of spacing');
  }
  assert.equal(value.markers.length, 13);
  assert.ok(Number.isFinite(value.lampEnd) && value.lampEnd >= 2 && value.lampEnd <= MAX_SCROLL_POSITION);
  assert.equal(value.markers.find(marker => marker.id === 'lamp-end').code, 'L');
  for (let index = 1; index < value.markers.length; index++) {
    const before = value.markers[index - 1], after = value.markers[index];
    assert.ok(after.scroll >= before.scroll, 'Displayed markers must be chronological');
    if (after.scroll === before.scroll) assert.equal(after.id, 'lamp-end', 'Lamp follows text when their positions tie');
  }
  assert.equal(value.firstEnd, value.markerPositions['intelligence-peak']);
  assert.equal(value.totalEnd, Math.max(value.markerPositions['new-back'], value.lampEnd));
  assert.equal(value.stickyDistance, value.totalEnd - value.firstEnd);
}

assert.equal(MAX_SCROLL_POSITION, 5000);
assertValid(sequence);
assert.deepEqual(sequence.words.map(word => word.id), ids);
assert.deepEqual(sequence.words.map(word => word.peak), [.9, .7, .8, .9, 1, 1, 1]);
assert.equal(sequence.words[0].returnOpacity, .8);
assert.deepEqual(sequence.words.map(word => word.reveal), ['wipe', 'wipe', 'wipe', 'wipe', 'fade', 'fade', 'fade']);
assert.deepEqual(sequence.words.map(word => [word.revealStart, word.revealEnd]),
  [[0, 20], [20, 30], [30, 40], [40, 50], [50, 65], [65, 75], [75, 85]]);
assert.deepEqual(sequence.words.map(word => [word.fadeStart, word.fadeEnd]),
  [[85, 95], [95, 105], [105, 115], [115, 125], [null, null], [null, null], [null, null]],
  'Only the first four headline words return; later content remains bright');
assert.deepEqual(textMarkers(sequence).map(marker => marker.scroll),
  [0, 20, 30, 40, 50, 65, 75, 85, 95, 105, 115, 125]);
assert.deepEqual(sequence.markerPositions, DEFAULT_MARKER_POSITIONS);
assert.equal(sequence.markerPositions['light-peak'] - sequence.markerPositions['new-peak'], 15);
assert.equal(sequence.markerPositions['intelligence-peak'] - sequence.markerPositions['sequence-start'], 20);
assert.equal(sequence.markers[0].label, 'Sequence start');
assert.equal(sequence.markers[0].code, '00');
assert.deepEqual(sequence.markers.slice(5, 7).map(marker => marker.id), ['light-peak', 'lamp-end']);
assert.equal(sequence.markers.find(marker => marker.id === 'lamp-end').label, 'Lamp fade complete');
assert.deepEqual([sequence.firstEnd, sequence.lampEnd, sequence.totalEnd, sequence.stickyDistance], [20, 70, 125, 105]);
for (const id of ['light', 'research', 'explore']) {
  assert.ok(sequence.words.find(word => word.id === id).persistent);
  assert.ok(!sequence.markers.some(marker => marker.id === `${id}-back`));
}

// Old ruler settings remain the baseline, while explicit per-marker offsets
// override only supplied entries. An independent lamp no longer follows light.
const legacy = { startOffset: 40, intelligenceDistance: 24, markerSpacing: 6 };
const inherited = buildScrollSequence(legacy);
assert.deepEqual(textMarkers(inherited).map(marker => marker.scroll), [40, 64, 70, 76, 82, 97, 103, 109, 115, 121, 127, 133]);
assert.equal(inherited.lampEnd, 70);
assert.equal(inherited.firstEnd, 64);
const partial = buildScrollSequence({ ...legacy, markerPositions: { 'new-peak': 85 } });
for (const id of textIds) assert.equal(partial.markerPositions[id], id === 'new-peak' ? 85 : inherited.markerPositions[id]);
assert.deepEqual(buildScrollSequence({ intelligenceStart: -1000, intelligenceEnd: 999999 }), sequence);
assert.deepEqual(buildScrollSequence({ startOffset: '0', intelligenceDistance: '20', markerSpacing: '10', lampEnd: '70' }), sequence);
assert.deepEqual(buildScrollSequence(null), sequence);
assert.deepEqual(buildScrollSequence({ markerPositions: { 'lamp-end': 5000, 'research-back': 999, unknown: 7 } }), sequence);
const supplied = { 'sequence-start': -100, 'intelligence-peak': 31, 'in-peak': 30, 'new-back': 5000 };
const suppliedSnapshot = JSON.stringify(supplied);
const normalized = buildScrollSequence({ markerPositions: supplied });
assertValid(normalized);
assert.equal(normalized.markerPositions['sequence-start'], 0);
assert.equal(normalized.markerPositions['intelligence-peak'], 31);
assert.equal(normalized.markerPositions['in-peak'], 33);
assert.equal(normalized.markerPositions['new-back'], 5000);
assert.equal(JSON.stringify(supplied), suppliedSnapshot, 'Building must not mutate supplied offsets');
assert.deepEqual(buildScrollSequence({ markerPositions: normalized.markerPositions, lampEnd: normalized.lampEnd }), normalized,
  'Canonical offsets must round-trip without another normalization shift');
const uniformOffsets = Object.fromEntries(textIds.map((id, index) => [id, index === 0 ? 0 : 20 + (index - 1) * 12]));
const uniform = buildScrollSequence({ markerPositions: uniformOffsets });
assert.deepEqual(uniform.markerPositions, uniformOffsets, 'Explicit uniform spacing must override the special baseline light span');
assert.equal(uniform.words.find(word => word.id === 'light').revealEnd - uniform.words.find(word => word.id === 'light').revealStart, 12);

for (const dim of [.22, .12]) {
  // Exercise optional return timing independently of which stages start enabled.
  const sequence = buildScrollSequence({spanSettings: {
    'in-back': {enabled: true}, 'a-back': {enabled: true}, 'new-back': {enabled: true}
  }});
  for (const word of sequence.words) {
    const before = sampleScrollSequence(sequence, word.revealStart - .01, dim).words[word.id];
    const half = sampleScrollSequence(sequence, (word.revealStart + word.revealEnd) / 2, dim).words[word.id];
    const peak = sampleScrollSequence(sequence, word.revealEnd, dim).words[word.id];
    assert.equal(before.reveal, 0);
    assert.equal(half.reveal, .5);
    assert.equal(half.cut, 50);
    close(peak.opacity, word.peak, `${word.id}: peak brightness`);
    if (word.reveal === 'wipe') {
      assert.equal(before.cut, 0);
      close(before.opacity * (dim / before.opacity), dim, `${word.id}: initial wipe is dim through its mask`);
      close(half.opacity, word.peak, `${word.id}: a partial wipe does not dim its revealed pixels twice`);
    } else {
      close(before.opacity, dim, `${word.id}: fade starts dim`);
      close(half.opacity, (word.peak + dim) / 2, `${word.id}: whole-item fade midpoint`);
    }
    if (word.persistent) {
      for (const position of [word.revealEnd, sequence.totalEnd, 1000, 1e200]) {
        const held = sampleScrollSequence(sequence, position, dim).words[word.id];
        assert.equal(held.fade, 0);
        close(held.opacity, 1, `${word.id}: later content persists indefinitely forward`);
      }
      close(sampleScrollSequence(sequence, word.revealStart, dim).words[word.id].opacity, dim,
        `${word.id}: persistence must reverse when scrolling back`);
    } else {
      close(sampleScrollSequence(sequence, (word.fadeStart + word.fadeEnd) / 2, dim).words[word.id].opacity,
        (word.peak + (word.returnOpacity ?? dim)) / 2, `${word.id}: return midpoint`);
      close(sampleScrollSequence(sequence, word.fadeEnd, dim).words[word.id].opacity,
        word.returnOpacity ?? dim, `${word.id}: return endpoint`);
    }
  }
}

for (const lampEnd of [2, 17, 70, 300, 5000]) {
  const independent = buildScrollSequence({ lampEnd });
  assertValid(independent);
  assert.deepEqual(independent.words, sequence.words, 'Changing the lamp endpoint must not retime text');
  close(sampleScrollSequence(independent, 0).lampProgress, 0, 'Lamp starts at scroll 0');
  close(sampleScrollSequence(independent, lampEnd / 2).lampProgress, .5, 'Lamp midpoint follows its independent endpoint');
  close(sampleScrollSequence(independent, lampEnd).lampProgress, 1, 'Lamp completes at its own marker');
  close(sampleScrollSequence(independent, lampEnd + 1000).lampProgress, 1, 'Lamp progress clamps after completion');
  close(sampleScrollSequence(independent, -10).lampProgress, 0, 'Negative scroll clamps before lamp motion');
}

// Move helper checks use original snapshots. Lamp crossings must never cause
// previously untouched text to join a gesture halfway through the drag.
{
// Preserve the original tied-lamp regression fixture through default revisions.
const sequence = buildScrollSequence({ markerPositions: Object.fromEntries(textIds.map((id, index) => [id, 20 + index * 10])) });
function assertMove(source, id, requestedDelta, options = {}) {
  const before = JSON.stringify(source);
  const result = moveSequenceMarker(source, id, requestedDelta, options);
  assert.equal(JSON.stringify(source), before, 'Moving must never mutate the input snapshot');
  assert.notEqual(result.markerPositions, source.markerPositions, 'Offsets must be returned as a new object');
  const rebuilt = buildScrollSequence(result);
  assertValid(rebuilt);
  assert.deepEqual(rebuilt.markerPositions, result.markerPositions, 'A move must already satisfy normalization constraints');
  assert.equal(rebuilt.lampEnd, result.lampEnd);
  for (const marker of source.markers) {
    close(positionOf(rebuilt, marker.id) - marker.scroll,
      result.affectedIds.includes(marker.id) ? result.delta : 0,
      `${marker.id}: affected markers share one delta and preceding/unselected markers stay fixed`);
  }
  return result;
}

const textRight = assertMove(sequence, 'light-peak', 100);
assert.equal(textRight.delta, 8);
assert.equal(textRight.markerPositions['light-peak'], 78);
assert.equal(textRight.lampEnd, 70, 'An independent text edit may cross the lamp without moving it');
assert.deepEqual(textRight.affectedIds, ['light-peak']);
assert.equal(assertMove(sequence, 'light-peak', -100).delta, -8);
assert.equal(assertMove(sequence, 'sequence-start', -100).markerPositions['sequence-start'], 0);
assert.equal(assertMove(sequence, 'new-back', 10000).markerPositions['new-back'], 5000);
const lampLeft = assertMove(sequence, 'lamp-end', -100);
assert.equal(lampLeft.delta, -68);
assert.equal(lampLeft.lampEnd, 2);
assert.deepEqual(lampLeft.markerPositions, sequence.markerPositions);
assert.equal(assertMove(sequence, 'lamp-end', 10000).lampEnd, 5000);

const lampCascadeIds = ['lamp-end', 'research-peak', 'explore-peak', 'intelligence-back', 'in-back', 'a-back', 'new-back'];
const lampCascade = assertMove(sequence, 'lamp-end', -20, { moveFollowing: true });
assert.equal(lampCascade.delta, -8);
assert.equal(lampCascade.lampEnd, 62);
assert.equal(lampCascade.markerPositions['light-peak'], 70, 'Tied text precedes the lamp and must stay outside its cascade');
assert.equal(lampCascade.markerPositions['research-peak'], 72);
assert.equal(lampCascade.markerPositions['new-back'], 122);
assert.deepEqual(lampCascade.affectedIds, lampCascadeIds);

const tiedTextCascade = assertMove(sequence, 'light-peak', 10000, { moveFollowing: true });
assert.equal(tiedTextCascade.delta, 4870, 'The last affected text marker caps the entire group');
assert.deepEqual(tiedTextCascade.affectedIds, ['light-peak', ...lampCascadeIds]);
assert.equal(tiedTextCascade.markerPositions['light-peak'], 4940);
assert.equal(tiedTextCascade.lampEnd, 4940, 'The lamp after a tied text marker joins its cascade');
assert.equal(tiedTextCascade.markerPositions['new-back'], 5000);
const afterLamp = assertMove(sequence, 'research-peak', 25, { moveFollowing: true });
assert.equal(afterLamp.lampEnd, 70, 'A preceding lamp must not join a later text cascade');

const firstSnapshotMove = assertMove(sequence, 'lamp-end', -4, { moveFollowing: true });
const secondSnapshotMove = assertMove(sequence, 'lamp-end', -7, { moveFollowing: true });
assert.equal(firstSnapshotMove.lampEnd, 66);
assert.equal(secondSnapshotMove.lampEnd, 63);
assert.equal(secondSnapshotMove.markerPositions['light-peak'], 70);
assert.equal(secondSnapshotMove.markerPositions['research-peak'], 73);
assert.equal(secondSnapshotMove.markerPositions['new-back'], 123);
for (let repeat = 0; repeat < 20; repeat++) {
  assert.deepEqual(moveSequenceMarker(sequence, 'lamp-end', -7, { moveFollowing: true }), secondSnapshotMove,
    'Repeated calculations from one drag snapshot must not accumulate movement or change membership');
}
const upperLamp = buildScrollSequence({ lampEnd: 5000 });
const blocked = assertMove(upperLamp, 'sequence-start', 50, { moveFollowing: true });
assert.equal(blocked.delta, 0, 'An affected lamp at its upper bound blocks the entire positive cascade');
assert.equal(blocked.affectedIds.length, 13, 'Clamping to zero retains the selected group');
const lowLamp = buildScrollSequence({ lampEnd: 2 });
assert.equal(assertMove(lowLamp, 'lamp-end', -100, { moveFollowing: true }).delta, 0);
const unknown = assertMove(sequence, 'research-back', 100, { moveFollowing: true });
assert.deepEqual(unknown.affectedIds, []);
assert.equal(unknown.delta, 0);
assert.equal(assertMove(sequence, 'lamp-end', Symbol('invalid')).delta, 0);

// Cover every selection in separated, tied, compact, and upper-bound layouts.
// This exercises both sides of a single-marker constraint and shared cascade
// clamps without adding lamp/text spacing restrictions that do not exist.
const compact = buildScrollSequence({ markerPositions: Object.fromEntries(textIds.map((id, index) => [id, index * 2])), lampEnd: 2 });
for (const source of [sequence, inherited, compact, upperLamp, normalized]) {
  for (const marker of source.markers) {
    for (const requestedDelta of [-10000, -13.25, 0, 7.5, 10000]) {
      for (const moveFollowing of [false, true]) assertMove(source, marker.id, requestedDelta, { moveFollowing });
    }
  }
}
}

for (const value of [Infinity, -Infinity, NaN, null, '', {}, [], Symbol('invalid')]) {
  assert.deepEqual(buildScrollSequence({ startOffset: value, intelligenceDistance: value, markerSpacing: value, lampEnd: value }), sequence);
  assert.deepEqual(buildScrollSequence({ markerPositions: { 'intelligence-peak': value } }), sequence);
}
for (const value of [0, -1e200, 1e200, Infinity, -Infinity, NaN, null, '', {}, [], Symbol('invalid')]) {
  const extreme = buildScrollSequence({
    startOffset: value, intelligenceDistance: value, markerSpacing: value, lampEnd: value,
    markerPositions: Object.fromEntries(textIds.map(id => [id, value]))
  });
  assertValid(extreme);
  for (const position of [-1e200, 0, extreme.lampEnd, extreme.totalEnd, 1e200, NaN, Infinity, Symbol('invalid')]) {
    const sample = sampleScrollSequence(extreme, position, value);
    assert.ok(Number.isFinite(sample.lampProgress) && sample.lampProgress >= 0 && sample.lampProgress <= 1);
    for (const word of Object.values(sample.words)) {
      assert.ok(Object.values(word).every(Number.isFinite));
      assert.ok(word.opacity >= 0 && word.opacity <= 1);
    }
  }
}

const positions = [-100, 0, 20, 25, 60, 65, 70, 75, 85, 90, 120, 130, 2000];
const samples = positions.map(position => sampleScrollSequence(sequence, position));
const unchanged = JSON.stringify(sequence);
for (const index of [12, 7, 1, 10, 4, 11, 0, 8, 2, 9, 6, 3, 5]) {
  assert.deepEqual(sampleScrollSequence(sequence, positions[index]), samples[index]);
}
assert.equal(JSON.stringify(sequence), unchanged);
const zeroSpan = { ...sequence, words: sequence.words.map(word => word.id === 'intelligence' ? { ...word, revealEnd: word.revealStart } : word) };
assert.equal(sampleScrollSequence(zeroSpan, -.001).words.intelligence.reveal, 0);
assert.equal(sampleScrollSequence(zeroSpan, 0).words.intelligence.reveal, 1);


// Each visual area has independent start/end boundaries and can overlap others.
assert.deepEqual(sequence.spanSettings, DEFAULT_SPAN_SETTINGS);
assert.equal(sequence.spans.length, 12);
assert.equal(sequence.spans.filter(span => span.kind !== 'lamp').length, 11);
assert.ok(sequence.spans.filter(span => span.kind !== 'lamp').every(span => span.oneTime), 'Every text reveal and return is one-time by default');
assert.equal(sequence.spanSettings['lamp-end'].oneTime, false, 'The lamp remains repeatable by default');
assert.deepEqual(sequence.spans.filter(span => !span.enabled).map(span => span.code), ['09', '10', '11'],
  'Only the last three text return areas start disabled');
const defaultEnd = sampleScrollSequence(sequence, sequence.totalEnd);
for (const [id, peak] of [['in', .7], ['a', .8], ['new', .9]]) {
  close(defaultEnd.words[id].opacity, peak, `${id} remains at peak when its fade-back is disabled`);
  close(defaultEnd.words[id].fade, 0, `${id} has no disabled return progress`);
}
const enabledOverrides = buildScrollSequence({spanSettings: {
  'in-back': {enabled: true}, 'a-back': {enabled: 'true'},
  'intelligence-peak': {enabled: false}, 'lamp-end': {enabled: false}
}});
assert.equal(enabledOverrides.spanSettings['in-back'].enabled, true, 'A disabled-by-default area can be enabled');
assert.equal(enabledOverrides.spanSettings['a-back'].enabled, false, 'Invalid enabled flags inherit their default');
const overriddenEnd = sampleScrollSequence(enabledOverrides, 1000, .22, {'intelligence-peak': 1, 'lamp-end': 1});
close(overriddenEnd.words.in.opacity, .22, 'An enabled return runs normally');
close(overriddenEnd.words.intelligence.reveal, 0, 'A disabled reveal ignores retained progress overrides');
close(overriddenEnd.lampProgress, 0, 'A disabled lamp fade stays fully visible');
assert.equal(enabledOverrides.totalEnd, sequence.totalEnd, 'Disabling areas does not rearrange editable geometry');
assert.equal(moveSequenceSpan(sequence, 'in-back', 'body', 5).spanSettings['in-back'].enabled, false,
  'Moving an area retains its disabled state');
const onceOverrides = buildScrollSequence({spanSettings: {
  'intelligence-peak': {oneTime: false},
  'light-peak': {oneTime: null},
  'lamp-end': {oneTime: true}
}});
assert.equal(onceOverrides.spanSettings['intelligence-peak'].oneTime, false, 'An explicit reversible text override is preserved');
assert.equal(onceOverrides.spanSettings['light-peak'].oneTime, true, 'An invalid text flag inherits its one-time default');
assert.equal(onceOverrides.spanSettings['lamp-end'].oneTime, true, 'An explicit one-time lamp override is preserved');
assert.equal(buildScrollSequence({spanSettings: {'lamp-end': {oneTime: 'true'}}}).spanSettings['lamp-end'].oneTime, false, 'An invalid lamp flag inherits its repeatable default');
assert.ok(!sequence.spans.some(span => span.id === 'sequence-start'), '00 is the Intelligence start edge, not a separate zero-height area');
const overlapSettings = {
  'intelligence-peak': { start: 10, end: 110, oneTime: true },
  'in-peak': { start: 20, end: 120, oneTime: false },
  'intelligence-back': { start: 80, end: 180, oneTime: true },
  'lamp-end': { start: 40, end: 200, oneTime: false }
};
const overlapBefore = JSON.stringify(overlapSettings);
const overlap = buildScrollSequence({ spanSettings: overlapSettings });
assert.equal(JSON.stringify(overlapSettings), overlapBefore);
assert.deepEqual(overlap.spanSettings['intelligence-peak'], {...overlapSettings['intelligence-peak'], enabled: true});
assert.deepEqual(overlap.spanSettings['in-peak'], {...overlapSettings['in-peak'], enabled: true});
assert.equal(overlap.words[0].fadeStart, 80, 'A return can overlap its reveal');
assert.equal(overlap.lampStart, 40);
assert.equal(overlap.totalEnd, 200);
close(sampleScrollSequence(overlap, 60).words.intelligence.reveal, .5, 'First overlapping reveal uses its own span');
close(sampleScrollSequence(overlap, 60).words.in.reveal, .4, 'Second overlapping reveal uses its own span');
close(sampleScrollSequence(overlap, 120).lampProgress, .5, 'Lamp supports its own start as well as end');
const earlier = buildScrollSequence({ spanSettings: { 'explore-peak': { start: 0, end: 5 } } });
assert.equal(earlier.words.find(word => word.id === 'explore').revealEnd, 5, 'Areas are not forced into word order');
const malformedSpan = buildScrollSequence({ spanSettings: {
  'in-peak': { start: -10, end: -20, oneTime: 'true' },
  'light-peak': { start: 999999, end: 999999, oneTime: true }
} });
assert.deepEqual(malformedSpan.spanSettings['in-peak'], { start: 0, end: 2, oneTime: true, enabled: true });
assert.deepEqual(malformedSpan.spanSettings['light-peak'], { start: 4998, end: 5000, oneTime: true, enabled: true });

for (const part of ['start', 'end', 'body']) {
  const snapshot = JSON.stringify(overlap);
  const moved = moveSequenceSpan(overlap, 'in-peak', part, 35);
  assert.equal(JSON.stringify(overlap), snapshot, 'Span moves preserve their original snapshot');
  assert.deepEqual(moved.affectedIds, ['in-peak']);
  close(moved.spanSettings['in-peak'].start, part === 'end' ? 20 : 55, 'Start boundary moves only when selected');
  close(moved.spanSettings['in-peak'].end, part === 'start' ? 120 : 155, 'End boundary moves only when selected');
  for (const span of overlap.spans) if (span.id !== 'in-peak') assert.deepEqual(moved.spanSettings[span.id], overlap.spanSettings[span.id]);
  assert.deepEqual(moveSequenceSpan(overlap, 'in-peak', part, 35), moved, 'Repeated drag samples never accumulate drift');
}
assert.equal(moveSequenceSpan(overlap, 'in-peak', 'start', 1000).delta, 98, 'Only the selected area minimum height constrains its start');
assert.equal(moveSequenceSpan(overlap, 'in-peak', 'end', -1000).delta, -98, 'Only the selected area minimum height constrains its end');
assert.equal(moveSequenceSpan(overlap, 'in-peak', 'body', -1000).delta, -20, 'Whole-area movement clamps to zero');
const cascade = moveSequenceSpan(overlap, 'in-peak', 'start', 15, { moveFollowing: true });
assert.equal(cascade.spanSettings['intelligence-peak'].start, 10, 'Preceding areas stay fixed');
assert.equal(cascade.spanSettings['in-peak'].start, 35);
assert.equal(cascade.spanSettings['in-peak'].end, 120, 'Only the selected start is resized');
for (const id of cascade.affectedIds.filter(id => id !== 'in-peak')) {
  close(cascade.spanSettings[id].start, overlap.spanSettings[id].start + 15, 'Following areas translate together');
  close(cascade.spanSettings[id].end, overlap.spanSettings[id].end + 15, 'Following areas preserve their height');
}
assert.equal(moveSequenceSpan(overlap, 'missing', 'body', 12).delta, 0);
assert.equal(moveSequenceSpan(overlap, 'in-peak', 'body', Symbol('invalid')).delta, 0);

console.log('Scroll sequence regression checks passed: persistent later content, independent lamp, canonical marker offsets, stable codes/ties, individual and cascade moves, snapshot stability, legacy settings, and input bounds.');
