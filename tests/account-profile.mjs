import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

// An isolated account UI harness: no browser, network, or real account data.
const source = await readFile(new URL('../dist/site-menu.js', import.meta.url), 'utf8');
const deferred = () => {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return {promise, resolve};
};
const settle = () => new Promise(resolve => setImmediate(resolve));
const response = value => ({ok: true, headers: {get: () => 'application/json'}, json: async () => value});
const signedIn = (name, avatarUrl) => ({authenticated: true, user: {name, email: `${name.toLowerCase()}@example.test`, avatarUrl}});

function harness() {
  const elements = new Map();
  const requests = [];
  const photos = [];
  function element() {
    const listeners = new Map();
    const attributes = new Map();
    return {
      hidden: false, open: false, textContent: '', dataset: {},
      setAttribute(name, value) { attributes.set(name, String(value)); },
      getAttribute(name) { return attributes.get(name) ?? null; },
      removeAttribute(name) { attributes.delete(name); if (name === 'src') this.src = ''; },
      addEventListener(name, callback) { listeners.set(name, [...(listeners.get(name) || []), callback]); },
      emit(name, event = {}) { for (const callback of listeners.get(name) || []) callback(event); },
      querySelectorAll() { return []; },
      contains() { return false; },
      focus() {}, showModal() { this.open = true; }, close() { this.open = false; }
    };
  }
  const byId = id => {
    if (!elements.has(id)) elements.set(id, element());
    return elements.get(id);
  };
  const document = Object.assign(element(), {body: {dataset: {}}, hidden: false, getElementById: byId});
  const window = element();
  class Photo {
    constructor() { this.naturalWidth = 0; photos.push(this); }
    load() { this.naturalWidth = 64; this.onload?.(); }
    fail() { this.onerror?.(); }
  }
  vm.runInNewContext(source, {
    document, window, Image: Photo, URL,
    location: {origin: 'https://genie.example.test'},
    fetch() { const request = deferred(); requests.push(request); return request.promise; }
  }, {filename: 'site-menu.js'});
  const refresh = () => { document.emit('visibilitychange'); return requests.at(-1); };
  const images = () => [byId('header-profile-image'), byId('account-profile-image')];
  const fallbacks = () => [byId('header-profile-person'), byId('account-profile-person')];
  const assertFallback = () => {
    for (const image of images()) { assert.equal(image.hidden, true); assert.equal(image.src || '', ''); }
    for (const fallback of fallbacks()) assert.equal(fallback.hidden, false);
  };
  return {requests, photos, byId, document, refresh, images, fallbacks, assertFallback};
}

const ui = harness();
ui.requests[0].resolve(response({authenticated: false, user: {name: 'Unverified', avatarUrl: 'https://images.example.test/unverified.png'}}));
await settle();
assert.equal(ui.document.body.dataset.authenticated, 'false');
assert.equal(ui.photos.length, 0, 'An unauthenticated response cannot trigger a profile image request.');
ui.assertFallback();

ui.refresh().resolve(response(signedIn('Alice', 'https://images.example.test/alice.png')));
await settle();
ui.assertFallback();
assert.equal(ui.photos[0].referrerPolicy, 'no-referrer');
ui.photos[0].load();
for (const image of ui.images()) {
  assert.equal(image.src, 'https://images.example.test/alice.png');
  assert.equal(image.hidden, false);
}
for (const fallback of ui.fallbacks()) assert.equal(fallback.hidden, true);
ui.images()[0].onerror();
assert.equal(ui.images()[0].hidden, true, 'A displayed image failure restores its person fallback.');
assert.equal(ui.fallbacks()[0].hidden, false);

for (const unsafeUrl of ['javascript:alert(1)', 'data:image/png;base64,AAAA', 'http://images.example.test/insecure.png', 'https://secret:password@images.example.test/private.png']) {
  const count = ui.photos.length;
  ui.refresh().resolve(response(signedIn('Alice', unsafeUrl)));
  await settle();
  assert.equal(ui.photos.length, count, `Unsafe photo URL rejected: ${unsafeUrl}`);
  ui.assertFallback();
}

ui.refresh().resolve(response(signedIn('Alice', 'https://images.example.test/missing.png')));
await settle();
ui.photos.at(-1).fail();
ui.assertFallback();

ui.refresh().resolve(response(signedIn('Alice', 'https://images.example.test/slow-alice.png')));
await settle();
const slowAlice = ui.photos.at(-1);
ui.refresh().resolve(response(signedIn('Bob', 'https://images.example.test/bob.png')));
await settle();
const bob = ui.photos.at(-1);
slowAlice.load();
ui.assertFallback();
bob.load();
slowAlice.load();
for (const image of ui.images()) assert.equal(image.src, 'https://images.example.test/bob.png', 'A delayed previous-account image cannot replace the current account.');
ui.refresh().resolve(response({authenticated: false, user: null}));
await settle();
bob.load();
ui.assertFallback();

const race = harness();
const oldRequest = race.requests[0];
race.refresh().resolve(response(signedIn('Bob', 'https://images.example.test/current.png')));
await settle();
oldRequest.resolve(response(signedIn('Alice', 'https://images.example.test/stale.png')));
await settle();
assert.equal(race.photos.length, 1, 'An older session response cannot start loading a stale account photo.');
assert.equal(race.byId('account-name').textContent, 'Bob');

const bodyRace = harness();
const oldBody = deferred();
bodyRace.requests[0].resolve({...response(null), json: () => oldBody.promise});
await settle();
bodyRace.refresh().resolve(response({authenticated: false, user: null}));
await settle();
oldBody.resolve(signedIn('Alice', 'https://images.example.test/stale-body.png'));
await settle();
assert.equal(bodyRace.photos.length, 0, 'A delayed old response body cannot restore a signed-out account.');
bodyRace.assertFallback();

console.log('Account profile checks passed: authenticated photos, safe URLs, failure fallbacks, account switches, and stale session responses.');
