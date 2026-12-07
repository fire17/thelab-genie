// The managed sites-preview daemon runs this script. It serves editable assets
// directly and the same session handler as production, without invented users.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import worker from '../worker/index.js';

const root = fileURLToPath(new URL('../dist/', import.meta.url));
const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || '127.0.0.1';
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon','.woff':'font/woff','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'};
const server = createServer(async (incoming, outgoing) => {
  try {
    const url = new URL(incoming.url, `http://127.0.0.1:${port}`);
    if (url.pathname === '/api/session') {
      // Hosted dispatch supplies identity. Local requests deliberately cannot.
      const response = await worker.fetch(new Request(url, {method: incoming.method}));
      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      outgoing.end(Buffer.from(await response.arrayBuffer()));
      return;
    }
    if (incoming.method !== 'GET' && incoming.method !== 'HEAD') {
      outgoing.writeHead(405, {Allow: 'GET, HEAD'}); outgoing.end(); return;
    }
    const pathname = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
    const path = resolve(root, `.${pathname}`);
    if (!path.startsWith(`${root.replace(/\/$/, '')}${sep}`) || pathname.startsWith('/server/') || pathname.split('/').some(part => part.startsWith('.'))) {
      outgoing.writeHead(404); outgoing.end('Not found'); return;
    }
    const bytes = await readFile(path);
    const webp = bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP';
    outgoing.writeHead(200, {'Content-Type': webp ? 'image/webp' : types[extname(path)] || 'application/octet-stream', 'Cache-Control': 'no-store'});
    outgoing.end(incoming.method === 'HEAD' ? undefined : bytes);
  } catch (error) {
    outgoing.writeHead(error.code === 'ENOENT' ? 404 : 500);
    outgoing.end(error.code === 'ENOENT' ? 'Not found' : 'Preview unavailable');
  }
});
server.listen(port, host, () => console.log(`Genie preview listening on http://${host}:${port}`));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(() => process.exit(0)));
