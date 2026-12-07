import assert from 'node:assert/strict';
import { createLampReveal } from '../dist/lamp-reveal.js';
import { buildScrollSequence, sampleScrollSequence } from '../dist/scroll-sequence.js';

const sequence = buildScrollSequence();
const revealIds = sequence.spans.filter(span => span.kind === 'reveal').map(span => span.id);
const equal = (value, expected, message) => assert.ok(Math.abs(value - expected) < 1e-9, message);
const PLAYBACK_RATE = 3;
const faster = (originalTimestamp, origin = 0) => origin + (originalTimestamp - origin) / PLAYBACK_RATE;
const startedAt = 100;
const at = originalTimestamp => faster(originalTimestamp, startedAt);

// The default ruler becomes a 906.667 ms forward-only reveal without changing
// either the lamp or a return phase at the unchanged scroll position of zero.
const playback = createLampReveal();
assert.deepEqual(playback.sample(sequence, 0), {progress: {}, active: false});
assert.equal(playback.start(sequence, startedAt), true);
const first = playback.sample(sequence, startedAt);
assert.deepEqual(Object.keys(first.progress), revealIds);
assert.ok(first.active && Object.values(first.progress).every(value => value === 0));
const halfwayFirst = playback.sample(sequence, at(420));
equal(halfwayFirst.progress['intelligence-peak'], .5, 'Intelligence should lead the sequence gently');
assert.equal(halfwayFirst.progress['in-peak'], 0);
const firstBoundary = playback.sample(sequence, at(740));
assert.equal(firstBoundary.progress['intelligence-peak'], 1);
equal(firstBoundary.progress['in-peak'], 0, 'The next stage starts at its original boundary');
const secondHalfway = playback.sample(sequence, at(900));
equal(secondHalfway.progress['in-peak'], .5, 'The next word should follow the configured span');
assert.equal(secondHalfway.progress['a-peak'], 0);
assert.equal(playback.start(sequence, at(900)), false, 'Repeated touch must not restart the sequence');
assert.deepEqual(playback.sample(sequence, at(850)), secondHalfway, 'An older timestamp must not reverse progress');

let prior = secondHalfway.progress;
for (let time = 920; time <= 2820; time += 20) {
  const sample = playback.sample(sequence, at(time));
  for (const id of revealIds) assert.ok(sample.progress[id] >= prior[id], 'A forward reveal dimmed unexpectedly');
  const atRest = sampleScrollSequence(sequence, 0, .22, sample.progress);
  assert.equal(atRest.lampProgress, 0, 'Lamp touch advanced the lamp fade');
  assert.ok(sequence.words.every(word => atRest.words[word.id].fade === 0), 'Lamp touch advanced a return phase');
  prior = sample.progress;
}
const completed = playback.sample(sequence, at(2820));
assert.equal(completed.active, false);
assert.ok(Object.values(completed.progress).every(value => value === 1));
assert.equal(playback.start(sequence, at(5000)), false, 'A completed reveal must not flash on another touch');
assert.deepEqual(playback.sample(sequence, at(8000)), completed, 'Completed reveals should remain lit');
const lit = sampleScrollSequence(sequence, 0, .22, completed.progress);
for (const word of sequence.words) equal(lit.words[word.id].opacity, word.peak, 'A reveal missed its configured peak brightness');

// Every default stage keeps its old midpoint/curve at exactly one-third of the
// elapsed time; the final boundary is about 906.667 ms, not 2.72 seconds.
const curves = createLampReveal();
curves.start(sequence, 1000);
for (const span of sequence.spans.filter(span => span.kind === 'reveal' && span.enabled !== false)) {
  const originalMidpoint = (span.start + span.end) / 2 * 32;
  const sample = curves.sample(sequence, 1000 + faster(originalMidpoint));
  equal(sample.progress[span.id], .5, 'The faster timeline changed a reveal curve');
}
const durationBoundary = createLampReveal();
durationBoundary.start(sequence, 0);
const defaultDuration = 2720 / PLAYBACK_RATE;
assert.equal(durationBoundary.sample(sequence, defaultDuration - .001).active, true);
assert.equal(durationBoundary.sample(sequence, defaultDuration + .001).active, false);
assert.ok(defaultDuration > 906 && defaultDuration < 907);

// Custom spans determine start ordering and can overlap, regardless of their
// metadata order. Disable all the unrelated stages so they cannot affect timing.
const overlaps = buildScrollSequence({spanSettings: {
  ...Object.fromEntries(revealIds.map(id => [id, {enabled: false}])),
  'intelligence-peak': {start: 100, end: 150, enabled: true},
  'in-peak': {start: 125, end: 175, enabled: true},
  'a-peak': {start: 110, end: 180, enabled: true},
}});
const overlapping = createLampReveal();
overlapping.start(overlaps, 0);
const earlyOverlap = overlapping.sample(overlaps, faster(500));
assert.ok(earlyOverlap.progress['intelligence-peak'] > 0);
assert.ok(earlyOverlap.progress['a-peak'] > 0);
assert.equal(earlyOverlap.progress['in-peak'], 0);
const allOverlap = overlapping.sample(overlaps, faster(1000));
assert.ok(Object.values(allOverlap.progress).every(value => value > 0 && value < 1));
assert.deepEqual(Object.keys(allOverlap.progress).sort(), ['a-peak', 'in-peak', 'intelligence-peak']);
const disabledDuringPlay = buildScrollSequence({spanSettings: {...overlaps.spanSettings,
  'in-peak': {...overlaps.spanSettings['in-peak'], enabled: false}}});
assert.equal(Object.hasOwn(overlapping.sample(disabledDuringPlay, faster(1100)).progress, 'in-peak'), false);

// Very distant/short sections still fit the bounded playback, with a visible
// transition instead of a one-frame flash at the end of a long custom ruler.
const longRuler = buildScrollSequence({spanSettings: {
  ...Object.fromEntries(revealIds.map(id => [id, {enabled: false}])),
  'intelligence-peak': {start: 0, end: 2, enabled: true},
  'explore-peak': {start: 4998, end: 5000, enabled: true},
}});
const distant = createLampReveal();
distant.start(longRuler, 0);
assert.ok(distant.sample(longRuler, faster(110)).progress['intelligence-peak'] > 0);
assert.ok(distant.sample(longRuler, faster(110)).progress['intelligence-peak'] < 1);
equal(distant.sample(longRuler, faster(3280)).progress['explore-peak'], 0, 'Short final stage retains its compressed start boundary');
equal(distant.sample(longRuler, faster(3390)).progress['explore-peak'], .5, 'The final short span needs a soft transition');
assert.equal(distant.sample(longRuler, faster(3500)).active, false);

const minimum = createLampReveal();
const shortRuler = buildScrollSequence({spanSettings: Object.fromEntries(revealIds.map(id => [id, {start: 0, end: 2}]))});
minimum.start(shortRuler, 0);
assert.equal(minimum.sample(shortRuler, faster(1799)).active, true);
assert.equal(minimum.sample(shortRuler, faster(1800)).active, false);

// Reduced motion gives the same completed state without an autonomous timeline.
const reduced = createLampReveal();
reduced.start(sequence, 50, {reducedMotion: true});
assert.deepEqual(reduced.sample(sequence, 50), completed);
reduced.cancel();
assert.deepEqual(reduced.sample(sequence, 50), {progress: {}, active: false});
assert.equal(reduced.start(sequence, 100), true);
assert.equal(reduced.sample(sequence, 100).progress['intelligence-peak'], 0);
reduced.reset();
assert.deepEqual(reduced.sample(sequence, 2000), {progress: {}, active: false});
const none = buildScrollSequence({spanSettings: Object.fromEntries(revealIds.map(id => [id, {enabled: false}]))});
assert.equal(reduced.start(none, 0), false);
assert.deepEqual(reduced.sample(none, 5000), {progress: {}, active: false});

console.log('Lamp reveal passed: exact 3x timing, 906.667 ms default, configured order/overlap, unchanged curves and lamp/return phases, persistent peaks, disabled spans, repeat safety, reduced motion, cancellation and reset.');
