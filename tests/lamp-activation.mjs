import assert from 'node:assert/strict';
import {bindLampActivation} from '../dist/lamp-activation.js';

class GestureTarget extends EventTarget {
  listeners = new Map();
  addEventListener(type, listener, options) {
    this.listeners.set(type, {listener, options});
    super.addEventListener(type, listener, options);
  }
  removeEventListener(type, listener, options) {
    this.listeners.delete(type);
    super.removeEventListener(type, listener, options);
  }
}

const target = new GestureTarget();
const activations = [];
let clock = 0;
const cleanup = bindLampActivation(target, {activate: event => activations.push(event.type), now: () => clock});
const dispatch = (type, properties = {}) => {
  const event = new Event(type, {cancelable: true, bubbles: true});
  for (const [key, value] of Object.entries(properties)) Object.defineProperty(event, key, {value});
  assert.equal(target.dispatchEvent(event), true, `${type} prevented its native default`);
  assert.equal(event.defaultPrevented, false, `${type} blocked native scrolling`);
  assert.equal(event.cancelBubble, false, `${type} stopped propagation`);
  return event;
};

for (const type of ['pointerdown', 'wheel', 'click']) {
  assert.equal(target.listeners.get(type).options.passive, true, `${type} must be passive`);
}
assert.equal(target.listeners.size, 3, 'Do not capture move/up/cancel or interfere with gesture ownership');

// A touch starts the reveal while the finger is still down. The browser may
// subsequently claim the pointer for scrolling; no release/click is necessary.
dispatch('pointerdown', {pointerType: 'touch', button: 0, isPrimary: true});
assert.deepEqual(activations, ['pointerdown'], 'Touch must activate before release');
dispatch('pointermove', {pointerType: 'touch', buttons: 1});
dispatch('pointercancel', {pointerType: 'touch'});
dispatch('scroll');
dispatch('pointerup', {pointerType: 'touch'});
dispatch('pointerleave', {pointerType: 'touch'});
assert.equal(activations.length, 1, 'A scrolling gesture must not restart or revoke activation');

// Mouse/pen contact works immediately too, while secondary buttons and extra
// contacts do not start competing runs. Compatibility clicks are redundant.
dispatch('pointerdown', {pointerType: 'mouse', button: 0, isPrimary: true});
assert.equal(activations.length, 2);
dispatch('pointerup', {pointerType: 'mouse', button: 0});
dispatch('click', {button: 0, detail: 1});
assert.equal(activations.length, 2, 'A compatibility click must not re-trigger contact');
dispatch('pointerdown', {pointerType: 'pen', button: 0, isPrimary: true});
assert.equal(activations.length, 3);
dispatch('pointerdown', {pointerType: 'mouse', button: 2, isPrimary: true});
dispatch('pointerdown', {pointerType: 'touch', button: 0, isPrimary: false});
assert.equal(activations.length, 3);

// Trackpad/mouse-wheel scrolling can begin over the lamp without a pointerdown.
// One continuous burst triggers once; another burst after a quiet gap can start.
clock = 1000;
dispatch('wheel', {deltaY: 80});
assert.equal(activations.length, 4);
for (const time of [1040, 1100, 1249]) {
  clock = time;
  dispatch('wheel', {deltaY: 80});
}
assert.equal(activations.length, 4, 'Continuous wheel events restarted the reveal');
clock = 1399;
dispatch('wheel', {deltaY: -80});
assert.equal(activations.length, 5, 'A new wheel gesture should activate independently');

dispatch('click', {detail: 0, button: 0});
dispatch('click');
assert.deepEqual(activations.slice(-2), ['click', 'click'], 'Keyboard and accessibility clicks need a fallback');
const beforeCleanup = activations.length;
cleanup();
cleanup();
dispatch('pointerdown', {pointerType: 'touch', button: 0, isPrimary: true});
clock = 2000;
dispatch('wheel', {deltaY: 80});
dispatch('click', {detail: 0});
assert.equal(target.listeners.size, 0);
assert.equal(activations.length, beforeCleanup, 'Cleanup left active gesture listeners');

console.log('Lamp activation passed: immediate touch/mouse/pen contact, scroll/cancel continuity, passive wheel bursts, accessible clicks, and cleanup.');
