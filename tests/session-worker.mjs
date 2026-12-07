import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const source = await readFile(new URL('../dist/server/index.js', import.meta.url), 'utf8');
const {default: worker} = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const request = (path, options = {}) => new Request(`https://genie.example${path}`, options);

let response = await worker.fetch(request('/api/session'));
assert.deepEqual(await response.json(), {authenticated: false, user: null});
assert.match(response.headers.get('cache-control'), /private.*no-store/);
assert.equal(response.headers.get('content-type'), 'application/json; charset=utf-8');

response = await worker.fetch(request('/api/session', {headers: {'oai-authenticated-user-email': 'viewer@example.com'}}));
assert.equal((await response.json()).authenticated, false, 'Email alone is not an identity.');

response = await worker.fetch(request('/api/session', {headers: {
  'oai-authenticated-user-id': 'site-scoped-test-user',
  'oai-authenticated-user-email': 'viewer@example.com',
  'oai-authenticated-user-full-name': encodeURIComponent('Genie \u2728'),
  'oai-authenticated-user-full-name-encoding': 'percent-encoded-utf-8'
}}));
assert.deepEqual(await response.json(), {authenticated: true, user: {name: 'Genie \u2728', email: 'viewer@example.com', avatarUrl: null}});

response = await worker.fetch(request('/api/session', {headers: {
  'oai-authenticated-user-id': 'site-scoped-test-user',
  'oai-authenticated-user-email': 'viewer@example.com',
  'oai-authenticated-user-avatar-url': 'https://unverified.example/avatar.png',
  'x-profile-picture': 'https://unverified.example/picture.png'
}}));
assert.equal((await response.json()).user.avatarUrl, null, 'Unverified photo headers must not become a current-user photo.');

response = await worker.fetch(request('/api/session', {headers: {
  'oai-authenticated-user-id': 'site-scoped-test-user',
  'oai-authenticated-user-full-name': '%not-encoding',
  'oai-authenticated-user-full-name-encoding': 'percent-encoded-utf-8'
}}));
assert.equal((await response.json()).user.name, 'Genie member');

response = await worker.fetch(request('/'));
assert.equal(response.status, 200);
assert.match(response.headers.get('content-type'), /^text\/html/);
assert.match(await response.text(), /id="signin-dialog"/);
const etag = response.headers.get('etag');
response = await worker.fetch(request('/', {headers: {'if-none-match': etag}}));
assert.equal(response.status, 304);

response = await worker.fetch(request('/assets/lamp.png'));
const lamp = new Uint8Array(await response.arrayBuffer());
const originalLamp = await readFile(new URL('../dist/assets/lamp.png', import.meta.url));
assert.deepEqual(lamp, new Uint8Array(originalLamp), 'The original lamp bytes must be unchanged.');
assert.equal(response.headers.get('content-type'), 'image/webp');
response = await worker.fetch(request('/site-menu.js'));
assert.match(response.headers.get('content-type'), /^text\/javascript/);
response = await worker.fetch(request('/api/session', {method: 'HEAD'}));
assert.equal(await response.text(), '');
response = await worker.fetch(request('/api/session', {method: 'POST'}));
assert.equal(response.status, 405);
response = await worker.fetch(request('/missing-file.js'));
assert.equal(response.status, 404);
response = await worker.fetch(request('/signin-with-chatgpt'));
assert.equal(response.status, 404, 'The Worker must not implement platform-owned sign-in routes.');
console.log('Session Worker checks passed: real header identity, safe names, no-store, unchanged assets, ETags, and platform-owned sign-in routes.');
