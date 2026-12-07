import assert from 'node:assert/strict';
import { createReverseScrollSmoother, LAMP_FADE_DURATION_MS } from '../dist/reverse-scroll.js';
import { buildScrollSequence, sampleScrollSequence } from '../dist/scroll-sequence.js';

// Timing regressions exercise every phase, including optional return areas.
const sequence = buildScrollSequence({spanSettings: {
  'in-back': {enabled: true}, 'a-back': {enabled: true}, 'new-back': {enabled: true}
}});
const close = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 1e-9,
  `${message}: ${actual} !== ${expected}`);
const frame = (engine, scroll, now, options = {}) => {
  const dim = options.dim ?? .22;
  // The host creates fresh presentation objects every frame; identity must not
  // reset an active restoration or change its speed.
  const presentation = { ...sequence, words: sequence.words.map(word => ({ ...word })) };
  return engine.update(presentation, sampleScrollSequence(sequence, scroll, dim), { scroll, now, dim, ...options });
};
const normalized = (opacity, peak, dim = .22) => (opacity - dim) / (peak - dim);

// Forward text remains direct even while the lamp owns a pending fade. Hidden wipe paint is represented at the dim
// floor, equivalent to its raw peak paint behind a fully dimmed mask.
const forward = createReverseScrollSmoother();
for (const scroll of [0, 5, 20, 27, 50, 60, 85, 100, 125, 500]) {
  const raw = sampleScrollSequence(sequence, scroll);
  const rendered = frame(forward, scroll, scroll * 10);
  assert.ok(rendered.lampProgress <= raw.lampProgress + 1e-9, 'A fading lamp never outruns its latest scroll target');
  for (const word of sequence.words) {
    close(rendered.words[word.id].reveal, raw.words[word.id].reveal, 'Forward reveal is direct');
    close(rendered.words[word.id].fade, raw.words[word.id].fade, 'Forward return is direct');
    const visibleOpacity = word.reveal === 'wipe' && raw.words[word.id].reveal === 0 ? .22 : raw.words[word.id].opacity;
    close(rendered.words[word.id].opacity, visibleOpacity, 'Forward appearance is preserved');
  }
}

// The first downward scroll starts a separate lamp clock. Settling continues
// after scroll input stops and cannot spend the idle time before that target.
assert.equal(LAMP_FADE_DURATION_MS, 500);
const firstFade = createReverseScrollSmoother();
frame(firstFade, 0, 0);
const fadeStarted = frame(firstFade, 130, 0);
close(fadeStarted.lampProgress, 0, 'The first fast downward scroll preserves the fully visible lamp');
assert.equal(fadeStarted.active, true, 'The lamp schedules continued presentation after scrolling stops');
close(fadeStarted.words.intelligence.opacity, .8, 'Forward text finishes directly while the lamp is pending');
close(frame(firstFade, 130, 250).lampProgress, .5, 'A full downward lamp fade is halfway at 250ms');
const fadeAlmost = frame(firstFade, 130, 499);
assert.ok(fadeAlmost.lampProgress < 1, 'A full downward fade cannot complete before half a second');
assert.equal(fadeAlmost.active, true);
const fadeFinished = frame(firstFade, 130, 500);
close(fadeFinished.lampProgress, 1, 'The full downward fade completes at half a second');
assert.equal(fadeFinished.active, false);

const lampIdle = createReverseScrollSmoother();
frame(lampIdle, 0, 0);
close(frame(lampIdle, 70, 60000).lampProgress, 0, 'A new downward lamp target cannot consume preceding idle time');
close(frame(lampIdle, 70, 60200).lampProgress, .4, 'Only time after the lamp target arrives counts toward fading');

const slowLamp = createReverseScrollSmoother();
frame(slowLamp, 0, 0);
for (let step = 1; step <= 10; step++) {
  const result = frame(slowLamp, step * 7, step * 100);
  close(result.lampProgress, (step - 1) / 10, 'Slow forward scrolling follows the preceding target without overshoot');
}
close(frame(slowLamp, 70, 1100).lampProgress, 1, 'Slow input settles at its latest target');

const fadingWords = createReverseScrollSmoother();
frame(fadingWords, 0, 0);
frame(fadingWords, 30, 0);
const wordsDuringFade = frame(fadingWords, 50, 100);
close(wordsDuringFade.lampProgress, .2, 'The lamp still follows its own clock during continued forward input');
close(wordsDuringFade.words.new.reveal, 1, 'Pending lamp motion does not slow forward word reveals');
close(wordsDuringFade.words.new.opacity, .9, 'Pending lamp motion does not slow forward word brightness');

const lampTurnaround = createReverseScrollSmoother();
frame(lampTurnaround, 0, 0);
frame(lampTurnaround, 70, 0);
close(frame(lampTurnaround, 70, 200).lampProgress, .4, 'A partial fade reaches only its elapsed progress');
close(frame(lampTurnaround, 0, 200).lampProgress, .4, 'Reversing mid-fade keeps the last painted appearance');
close(frame(lampTurnaround, 0, 400).lampProgress, .2, 'A partial fade reverses proportionally from its current appearance');
close(frame(lampTurnaround, 0, 600).lampProgress, 0, 'The interrupted fade restores without completing its cancelled target');
assert.equal(frame(lampTurnaround, 0, 2000).active, false, 'Cancelled lamp phases never replay later');

const fadeWithTextTimingOff = createReverseScrollSmoother();
frame(fadeWithTextTimingOff, 0, 0, { durationMs: 0 });
close(frame(fadeWithTextTimingOff, 130, 0, { durationMs: 0 }).lampProgress, 0,
  'Disabling reappearance timing does not remove the independent lamp fade minimum');
close(frame(fadeWithTextTimingOff, 130, 250, { durationMs: 0 }).lampProgress, .5,
  'The lamp still fades for half a second with text timing disabled');
close(frame(fadeWithTextTimingOff, 130, 500, { durationMs: 0 }).lampProgress, 1,
  'The independent fade floor completes normally with reappearance timing disabled');
close(frame(fadeWithTextTimingOff, 0, 500, { durationMs: 0 }).lampProgress, 0,
  'Upward lamp restoration continues to respect the existing reappearance setting');

const restore = createReverseScrollSmoother();
frame(restore, 130, 0);
const activated = frame(restore, 30, 0);
assert.equal(activated.active, true);
close(activated.words.in.opacity, .22, 'Activating reverse retains the last painted state');
close(frame(restore, 30, 200).words.in.opacity, .22 + (.7 - .22) * .2, 'A 200ms restore advances 20%');
close(frame(restore, 30, 500).words.in.opacity, (.22 + .7) / 2, 'A full restore is halfway at 500ms');
const almost = frame(restore, 30, 999);
assert.ok(almost.words.in.opacity < .7);
assert.equal(almost.active, true);
const complete = frame(restore, 30, 1000);
close(complete.words.in.opacity, .7, 'A stationary full restoration completes at 1000ms');
assert.equal(complete.active, false);

for (const dim of [.22, .12]) {
  const intelligence = createReverseScrollSmoother();
  frame(intelligence, 125, 0, { dim });
  close(frame(intelligence, 20, 0, { dim }).words.intelligence.opacity, .8, 'Intelligence starts at its 80% return target');
  close(frame(intelligence, 20, 200, { dim }).words.intelligence.opacity, .82, 'Intelligence advances 20% of its small return range');
  close(frame(intelligence, 20, 500, { dim }).words.intelligence.opacity, .85, 'Intelligence needs 500ms for 80% to 85%');
  assert.ok(frame(intelligence, 20, 999, { dim }).words.intelligence.opacity < .9);
  close(frame(intelligence, 20, 1000, { dim }).words.intelligence.opacity, .9,
    'The complete 80% to 90% phase takes exactly one second');
}

// Skipping directly between hidden endpoints must not reveal a word while its
// mask and return phase pass through a mathematically visible combination.
const hiddenJump = createReverseScrollSmoother();
frame(hiddenJump, 130, 0);
frame(hiddenJump, -1, 0);
for (const now of [16, 100, 200, 500, 999, 1000, 2000]) {
  const rendered = frame(hiddenJump, -1, now);
  for (const id of ['in', 'a', 'new']) close(rendered.words[id].opacity, .22, `${id}: hidden-to-hidden jump never flashes`);
}

const pulse = createReverseScrollSmoother();
frame(pulse, 130, 0);
frame(pulse, 40, 0);
const pulsePeak = frame(pulse, 40, 200);
close(normalized(pulsePeak.words.in.opacity, .7), .2, 'A brief full target cannot produce a full flash');
frame(pulse, -1, 200);
const declining = frame(pulse, -1, 250);
assert.ok(declining.words.in.opacity < pulsePeak.words.in.opacity, 'The newest hidden target immediately reverses restoration');
close(normalized(declining.words.in.opacity, .7), 0, 'A brief pulse releases without waiting for the reappearance minimum');
for (const now of [400, 600, 1000, 2000]) {
  close(frame(pulse, -1, now).words.in.opacity, .22, 'A cancelled pulse does not replay later');
}

// If an envelope ceiling is applied only to output, spare brightness can bank
// internally and flash on the next target. Its constrained value must be stored.
const noBank = createReverseScrollSmoother();
frame(noBank, 130, 0);
frame(noBank, 20, 0);
const limited = frame(noBank, 20, 200);
close(limited.words.intelligence.opacity, .82, 'Return phase constrains the visible envelope');
frame(noBank, -1, 200);
assert.ok(frame(noBank, -1, 300).words.intelligence.opacity < limited.words.intelligence.opacity,
  'Cancelling a phase-constrained restore must not release banked brightness');

const reversal = createReverseScrollSmoother();
frame(reversal, 130, 0);
frame(reversal, 30, 0);
const lagging = frame(reversal, 30, 200);
const retargeted = frame(reversal, 40, 200);
close(retargeted.words.in.opacity, lagging.words.in.opacity, 'Changing direction while lagging must not snap to a full raw target');
assert.equal(retargeted.active, true);
close(normalized(frame(reversal, 40, 400).words.in.opacity, .7), .4, 'Restoration continues toward the latest forward target');
assert.equal(frame(reversal, 40, 1000).active, true, 'A word newly requested at 200ms still needs its own full restore');
assert.equal(frame(reversal, 40, 1200).active, false);
const forwardAgain = frame(reversal, 100, 1201);
close(forwardAgain.words.in.opacity, sampleScrollSequence(sequence, 100).words.in.opacity,
  'Direct forward sampling resumes after all channels settle');

const partialWipe = createReverseScrollSmoother();
const partialBefore = frame(partialWipe, 10, 0);
const partialAfter = frame(partialWipe, 8, 0);
close(partialAfter.words.intelligence.reveal, partialBefore.words.intelligence.reveal, 'Reverse activation does not jump an existing partial wipe');
close(partialAfter.words.intelligence.opacity, partialBefore.words.intelligence.opacity, 'Reverse activation preserves paint brightness');
close(frame(partialWipe, 8, 100).words.intelligence.reveal, .4, 'A partial wipe covers its normalized distance proportionally');

const idle = createReverseScrollSmoother();
frame(idle, 130, 0);
close(frame(idle, 30, 60000).words.in.opacity, .22, 'A new target cannot consume preceding idle time');
close(normalized(frame(idle, 30, 60200).words.in.opacity, .7), .2, 'Only actual target dwell counts toward restoration');

// Persistent content continues to hold full brightness through later returns,
// and uses its own latest reveal target when the page travels further upward.
const persistent = createReverseScrollSmoother();
frame(persistent, 300, 0);
frame(persistent, 90, 0);
const held = frame(persistent, 90, 500);
for (const id of ['light', 'research', 'explore']) close(held.words[id].opacity, 1, `${id}: persistence is retained`);
frame(persistent, 50, 500);
const partlyHidden = frame(persistent, 50, 575);
assert.ok(partlyHidden.words.light.opacity < 1 && partlyHidden.words.light.opacity > .22);
close(frame(persistent, 50, 650).words.light.opacity, .22, 'Disappearance completes in 150ms, independently of the one-second reappearance minimum');

const lamp = createReverseScrollSmoother();
frame(lamp, 70, 0);
close(frame(lamp, 0, 0).lampProgress, 1, 'Lamp restoration begins at its last appearance');
close(frame(lamp, 0, 500).lampProgress, .5, 'Lamp full restoration is halfway at 500ms');
assert.ok(frame(lamp, 0, 999).lampProgress > 0);
close(frame(lamp, 0, 1000).lampProgress, 0, 'Full lamp restoration takes one second');
const seededLamp = createReverseScrollSmoother();
frame(seededLamp, 20, 0);
close(frame(seededLamp, 0, 0, { lampSeed: 1 }).lampProgress, 1, 'Manual appearance seeds the actual starting lamp state');
close(frame(seededLamp, 0, 500).lampProgress, .5, 'The seeded lamp restores gradually');
close(frame(seededLamp, 0, 1000).lampProgress, 0, 'Seeded full restoration also takes one second');
const nullSeed = createReverseScrollSmoother();
frame(nullSeed, 70, 0);
close(frame(nullSeed, 35, 0, { lampSeed: null }).lampProgress, 1, 'Null must not be interpreted as a zero lamp seed');
const zeroSeed = createReverseScrollSmoother();
frame(zeroSeed, 70, 0);
close(frame(zeroSeed, 35, 0, { lampSeed: 0 }).lampProgress, 0, 'A numeric zero is a valid manual seed');
const downwardSeed = createReverseScrollSmoother();
frame(downwardSeed, 0, 0);
const downwardRelease = frame(downwardSeed, 35, 0, { lampSeed: 1 });
close(downwardRelease.lampProgress, 1, 'A downward manual release also preserves the actual lamp appearance');
close(downwardRelease.words.in.opacity, sampleScrollSequence(sequence, 35).words.in.opacity,
  'Lamp-only continuity must not delay direct forward text');
close(frame(downwardSeed, 35, 250).lampProgress, .75, 'The released lamp follows its latest automatic target gradually');
close(frame(downwardSeed, 35, 500).lampProgress, .5, 'A partial manual release uses proportional duration');
assert.equal(frame(downwardSeed, 35, 501).active, false);

// Reduced motion, explicit previews, edits, and geometry resets all share the
// immediate bypass. It cancels pending work, including when new IDs appear.
const bypass = createReverseScrollSmoother();
frame(bypass, 130, 0);
frame(bypass, 30, 0);
frame(bypass, 30, 200);
const extraSequence = { ...sequence, words: [...sequence.words, { id: 'copy-0', peak: 1, persistent: true, reveal: 'wipe' }] };
const extraRaw = { ...sampleScrollSequence(sequence, 10), words: { ...sampleScrollSequence(sequence, 10).words,
  'copy-0': { reveal: .25, fade: 0, opacity: 1, cut: 25 } } };
const beforeRaw = JSON.stringify(extraRaw), beforeSequence = JSON.stringify(extraSequence);
const immediate = bypass.update(extraSequence, extraRaw, { scroll: 10, now: 200, immediate: true, lampSeed: 1 });
assert.equal(immediate.active, false);
close(immediate.words.intelligence.reveal, .5, 'Immediate preview snaps existing IDs');
close(immediate.words['copy-0'].reveal, .25, 'Immediate preview initializes dynamic copy IDs');
close(immediate.words['copy-0'].opacity, 1, 'A partial extra wipe retains its actual paint');
close(immediate.lampProgress, extraRaw.lampProgress, 'Immediate bypass wins over a manual seed');
const stationaryExtra = bypass.update({ ...extraSequence, words: extraSequence.words.map(word => ({ ...word })) }, extraRaw,
  { scroll: 10, now: 1200 });
assert.equal(stationaryExtra.active, false);
close(stationaryExtra.words['copy-0'].reveal, .25, 'Fresh object identity does not reset dynamic IDs');
assert.equal(JSON.stringify(extraRaw), beforeRaw);
assert.equal(JSON.stringify(extraSequence), beforeSequence);
const cancelled = frame(bypass, -1, 1200, { immediate: true });
assert.equal(cancelled.active, false);
assert.ok(!Object.hasOwn(cancelled.words, 'copy-0'), 'Removed presentation IDs leave no pending state');
close(frame(bypass, -1, 2200).words.in.opacity, .22, 'Bypassed work never replays');


// The minimum is a user setting, applies only to reappearance, and can be off.
for (const durationMs of [250, 500, 2000, 5000]) {
  const configurable = createReverseScrollSmoother();
  frame(configurable, 130, 0, { durationMs });
  frame(configurable, 30, 0, { durationMs });
  close(normalized(frame(configurable, 30, durationMs / 2, { durationMs }).words.in.opacity, .7), .5,
    `${durationMs}ms setting controls the full restoration rate`);
  assert.ok(frame(configurable, 30, durationMs - 1, { durationMs }).words.in.opacity < .7);
  close(frame(configurable, 30, durationMs, { durationMs }).words.in.opacity, .7, 'Full restore finishes at the selected minimum');
  frame(configurable, 0, durationMs, { durationMs });
  close(frame(configurable, 0, durationMs + 150, { durationMs }).words.in.opacity, .22,
    'A long reappearance setting never prolongs disappearance');
}
const off = createReverseScrollSmoother();
frame(off, 130, 0);
const directReturn = frame(off, 30, 0, { durationMs: 0 });
assert.equal(directReturn.active, false);
close(directReturn.words.in.opacity, .7, 'Zero disables the reappearance minimum');
const changedSetting = createReverseScrollSmoother();
frame(changedSetting, 130, 0);
frame(changedSetting, 30, 0);
frame(changedSetting, 30, 200);
const cancelledSetting = frame(changedSetting, 30, 200, { durationMs: 0 });
close(cancelledSetting.words.in.opacity, .7, 'Turning the setting off also settles an active restoration');
assert.equal(cancelledSetting.active, false);

// A lamp gesture supplies an explicit faster word timeline while the native
// gesture can reverse the page. It must not shorten the lamp's own return clock
// or the minimum restoration of words outside that touch timeline.
const touchDuringReverse = createReverseScrollSmoother();
frame(touchDuringReverse, 130, 0);
const touchRaw = sampleScrollSequence(sequence, 0, .22, Object.fromEntries(
  sequence.spans.filter(span => span.kind === 'reveal').map(span => [span.id, 1])));
const directTouch = touchDuringReverse.update(sequence, touchRaw,
  {scroll: 0, now: 0, directWords: ['in']});
close(directTouch.words.in.opacity, .7, 'Touch word follows its accelerated presentation immediately');
close(directTouch.words.new.opacity, .22, 'An unrelated word retains its restoration minimum');
close(directTouch.lampProgress, 1, 'Touch text does not immediately restore the lamp');
const halfTouch = touchDuringReverse.update(sequence, touchRaw,
  {scroll: 0, now: 500, directWords: ['in']});
close(halfTouch.lampProgress, .5, 'Lamp still takes one second to return');
close(halfTouch.words.in.opacity, .7, 'Touch presentation remains stable through reverse scrolling');
assert.ok(halfTouch.words.new.opacity > .22 && halfTouch.words.new.opacity < .9,
  'Unrelated words still use the ordinary reappearance clock');
const touchReleased = touchDuringReverse.update(sequence, touchRaw, {scroll: 0, now: 1000});
close(touchReleased.words.in.opacity, .7, 'Releasing touch timing cannot drop a completed word');
close(touchReleased.lampProgress, 0, 'Independent lamp return completes normally');

console.log('Reverse scroll regression checks passed: half-second lamp fades, independent restoration, accelerated touch words during reversal, partial pulses, hidden jumps, lamp seeds, and immediate bypass.');
