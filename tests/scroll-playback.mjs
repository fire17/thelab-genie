import assert from 'node:assert/strict';
import { buildScrollSequence, sampleScrollSequence } from '../dist/scroll-sequence.js';
import { createScrollPlayback } from '../dist/scroll-playback.js';

const close = (actual, expected, label) => assert.ok(Math.abs(actual - expected) < 1e-9, `${label}: ${actual} !== ${expected}`);
const defaultSequence = buildScrollSequence();
const defaultPlayback = createScrollPlayback();
defaultPlayback.sample(defaultSequence, 0);
const completedDefault = defaultPlayback.sample(defaultSequence, defaultSequence.totalEnd);
const returnedDefault = defaultPlayback.sample(defaultSequence, 0);
for (const span of defaultSequence.spans.filter(span => span.kind !== 'lamp')) {
  close(returnedDefault.spanProgress[span.id], span.enabled ? 1 : 0,
    `${span.id} retains only enabled progress by default`);
}
for (const [id, peak] of [['in', .7], ['a', .8], ['new', .9]]) {
  close(returnedDefault.words[id].opacity, peak, `${id} stays bright with its default fade-back disabled`);
}
assert.deepEqual(returnedDefault.words, completedDefault.words, 'The default text choreography keeps its final state when scrolling back');
close(completedDefault.lampProgress, 1, 'The default lamp can reach its faded state');
close(returnedDefault.lampProgress, 0, 'The default lamp can reverse all the way to full brightness');
close(defaultPlayback.sample(defaultSequence, defaultSequence.lampEnd).lampProgress, 1, 'The lamp can fade again on a later downward scroll');

const sequence = buildScrollSequence({ spanSettings: {
  'intelligence-peak': { start: 0, end: 100, oneTime: true },
  'in-peak': { start: 0, end: 100, oneTime: false },
  'light-peak': { start: 20, end: 120, oneTime: true },
  'intelligence-back': { start: 200, end: 300, oneTime: true },
  'lamp-end': { start: 0, end: 100, oneTime: true }
} });
const playback = createScrollPlayback();
playback.sample(sequence, 0);
let sample = playback.sample(sequence, 50);
close(sample.words.intelligence.reveal, .5, 'One-time reveal progresses normally');
close(sample.words.in.reveal, .5, 'Reversible neighbor progresses independently');
close(sample.words.light.reveal, .3, 'Overlapping one-time span uses its own origin');
close(sample.lampProgress, .5, 'Lamp is independently one-time');
sample = playback.sample(sequence, 0);
close(sample.words.intelligence.reveal, .5, 'Partial one-time progress does not reverse');
close(sample.words.in.reveal, 0, 'Unselected spans still reverse');
close(sample.words.light.reveal, .3, 'Overlapping span retains only its own progress');
close(sample.lampProgress, .5, 'Lamp progress does not reverse');
sample = playback.sample(sequence, 120);
close(sample.words.intelligence.reveal, 1, 'One-time reveal can continue after a partial reversal');
close(sample.words.light.reveal, 1, 'Later overlapping reveal completes independently');
playback.sample(sequence, 300);
sample = playback.sample(sequence, 0);
close(sample.words.intelligence.reveal, 1, 'Completed one-time reveal stays complete');
close(sample.words.intelligence.fade, 1, 'Completed one-time return stays complete');
close(sample.words.intelligence.opacity, .8, 'Combined one-time phases retain their final appearance');
close(sample.words.light.opacity, 1, 'Persistent one-time fade remains bright');
close(sample.lampProgress, 1, 'Completed one-time lamp remains faded');

// Editor previews show the exact requested frame and do not consume playback.
playback.reset();
const preview = playback.sample(sequence, 300, .22, { record: false });
close(preview.words.intelligence.fade, 1, 'Preview samples the requested endpoint');
assert.deepEqual(playback.sample(sequence, 0), sampleScrollSequence(sequence, 0));
playback.sample(sequence, 50);
assert.deepEqual(playback.sample(sequence, 0, .22, { record: false }), sampleScrollSequence(sequence, 0));
close(playback.sample(sequence, 0).words.intelligence.reveal, .5, 'Preview never overwrites the existing latch');

// A reload creates a fresh playback object; explicit replay has the same effect.
const fresh = createScrollPlayback();
assert.deepEqual(fresh.sample(sequence, 0), sampleScrollSequence(sequence, 0));
playback.reset();
assert.deepEqual(playback.sample(sequence, 0), sampleScrollSequence(sequence, 0));

const disabled = buildScrollSequence({ spanSettings: { ...sequence.spanSettings,
  'intelligence-peak': { ...sequence.spanSettings['intelligence-peak'], oneTime: false }
} });
playback.sample(sequence, 50);
close(playback.sample(disabled, 0).words.intelligence.reveal, 0, 'Turning one-time off restores ordinary reversal');
close(playback.sample(sequence, 0).words.intelligence.reveal, 0, 'Re-enabling a span starts with fresh progress');

// Disabled areas are suspended: they cannot consume new progress, and any
// previous one-time progress is available again when the area is re-enabled.
const suspendedReveal = buildScrollSequence({spanSettings: {...sequence.spanSettings,
  'intelligence-peak': {...sequence.spanSettings['intelligence-peak'], enabled: false}
}});
playback.reset();
playback.sample(sequence, 50);
close(playback.sample(suspendedReveal, 300).words.intelligence.reveal, 0, 'Disabled reveal ignores its existing latch');
close(playback.sample(sequence, 0).words.intelligence.reveal, .5, 'Re-enabling restores previous progress without consuming the disabled pass');
playback.reset();
playback.sample(suspendedReveal, 300);
close(playback.sample(sequence, 0).words.intelligence.reveal, 0, 'A never-played disabled reveal does not get consumed');

playback.reset();
playback.sample(sequence, 300);
const suspendedReturnAndLamp = buildScrollSequence({spanSettings: {...sequence.spanSettings,
  'intelligence-back': {...sequence.spanSettings['intelligence-back'], enabled: false},
  'lamp-end': {...sequence.spanSettings['lamp-end'], enabled: false}
}});
const suspended = playback.sample(suspendedReturnAndLamp, 0);
close(suspended.words.intelligence.opacity, .9, 'Disabling a completed return reveals the word at its peak');
close(suspended.words.intelligence.fade, 0, 'Disabled return progress cannot leak from the one-time latch');
close(suspended.lampProgress, 0, 'Disabling a completed one-time lamp fade restores its visibility target');
close(playback.sample(suspendedReturnAndLamp, 300, .22, {record: false}).lampProgress, 0,
  'Editor previews also respect disabled stages');
const reenabled = playback.sample(sequence, 0);
close(reenabled.words.intelligence.opacity, .8, 'Re-enabled return resumes the same page-load history');
close(reenabled.lampProgress, 1, 'Re-enabled lamp resumes its retained history when configured one-time');
const before = JSON.stringify(sequence);
playback.sample(sequence, 1000, .12);
playback.sample(sequence, 0, .12);
assert.equal(JSON.stringify(sequence), before, 'Playback never mutates saved span definitions');
console.log('Scroll playback checks passed: independent one-time overlaps, partial progress, return/lamp latches, preview bypass, replay, fresh page loads, and input immutability.');

// Lamp activation supplies only reveals at the real scroll position. Its
// one-time progress must survive scroll takeover without consuming returns.
const touchPlayback = createScrollPlayback();
const revealProgress = Object.fromEntries(defaultSequence.spans.map(span => [span.id, 1]));
const touched = touchPlayback.sample(defaultSequence, 0, .22, {revealProgress});
for (const span of defaultSequence.spans) {
  close(touched.spanProgress[span.id], span.kind === 'reveal' && span.enabled ? 1 : 0,
    'Touch may only advance enabled reveals');
}
close(touched.lampProgress, 0, 'Touch cannot fade the lamp even if supplied a lamp key');
close(touched.words.intelligence.opacity, .9, 'Touch stops Intelligence at its peak');
close(touchPlayback.sample(defaultSequence, 0).words.light.opacity, 1, 'Touched one-time reveal remains lit');
close(touchPlayback.sample(defaultSequence, 95).words.intelligence.opacity, .8, 'Actual scrolling still reaches the original return phase');
const reversibleTouch = createScrollPlayback();
close(reversibleTouch.sample(sequence, 0, .22, {revealProgress: {'in-peak': .6}}).words.in.reveal, .6,
  'Reversible stage can respond to touch');
close(reversibleTouch.sample(sequence, 0).words.in.reveal, 0, 'Reversible stage returns to scroll control after touch ends');
const untouchedPreview = createScrollPlayback();
assert.deepEqual(untouchedPreview.sample(defaultSequence, 0, .22, {record: false, revealProgress}),
  sampleScrollSequence(defaultSequence, 0), 'Editor preview ignores manual animation progress');
assert.deepEqual(untouchedPreview.sample(defaultSequence, 0), sampleScrollSequence(defaultSequence, 0),
  'Editor preview never consumes manual reveal history');
console.log('Lamp integration passed: reveals only, stable lamp/returns, scroll takeover, reversible stages, and preview isolation.');
