// Sites dispatch authenticates visitors before this Worker runs. The browser
// receives only a display-safe session summary; it never fabricates identity.
const ASSETS = /*__GENIE_ASSET_MAP__*/{};

function sessionFromRequest(request) {
  const id = request.headers.get('oai-authenticated-user-id');
  if (!id) return {authenticated: false, user: null};
  const email = request.headers.get('oai-authenticated-user-email') || '';
  let name = request.headers.get('oai-authenticated-user-full-name') || '';
  if (request.headers.get('oai-authenticated-user-full-name-encoding') === 'percent-encoded-utf-8') {
    try { name = decodeURIComponent(name); } catch { name = ''; }
  }
  // Sites supplies identity and optional name, but no supported profile-photo
  // claim. Keep the shared account-photo contract explicit without guessing one.
  return {authenticated: true, user: {name: name || email || 'Genie member', email, avatarUrl: null}};
}

function decodeBytes(base64) {
  const binary = atob(base64);
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', {status: 405, headers: {Allow: 'GET, HEAD', 'Cache-Control': 'no-store'}});
    }
    if (url.pathname === '/api/session') {
      return new Response(request.method === 'HEAD' ? null : JSON.stringify(sessionFromRequest(request)), {
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'private, no-store',
          'Vary': 'Cookie',
          'X-Content-Type-Options': 'nosniff'
        }
      });
    }
    let pathname;
    try { pathname = decodeURIComponent(url.pathname); } catch { return new Response('Not found', {status: 404}); }
    if (pathname === '/') pathname = '/index.html';
    const asset = Object.hasOwn(ASSETS, pathname) ? ASSETS[pathname] : null;
    if (!asset) return new Response('Not found', {status: 404, headers: {'Cache-Control': 'no-store'}});
    const headers = {
      'Content-Type': asset.type,
      'Cache-Control': 'private, max-age=0, must-revalidate',
      'ETag': asset.etag,
      'X-Content-Type-Options': 'nosniff'
    };
    if (request.headers.get('if-none-match') === asset.etag) return new Response(null, {status: 304, headers});
    return new Response(request.method === 'HEAD' ? null : decodeBytes(asset.body), {headers});
  }
};
