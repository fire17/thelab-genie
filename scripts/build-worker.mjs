// Adapted from the Sites Worker ESM starter. dist/ remains the editable static
// source; the generated Worker embeds those exact files for a dependency-free
// deployment with a small server-only identity endpoint.
import {createHash} from 'node:crypto';
import {readdir, readFile, mkdir, writeFile} from 'node:fs/promises';
import {dirname, extname, join, relative} from 'node:path';
import {fileURLToPath} from 'node:url';

const project = fileURLToPath(new URL('../', import.meta.url));
const source = join(project, 'dist');
const target = join(source, 'server', 'index.js');
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon',
  '.webp': 'image/webp', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8'
};
const assets = {};
async function collect(directory) {
  const entries = await readdir(directory, {withFileTypes: true});
  entries.sort((a, b) => a.name.localeCompare(b.name, 'en'));
  for (const entry of entries) {
    if (entry.name.startsWith('.') || (directory === source && entry.name === 'server')) continue;
    const path = join(directory, entry.name);
    if (entry.isSymbolicLink()) throw new Error(`Refusing to package symlink: ${relative(project, path)}`);
    if (entry.isDirectory()) await collect(path);
    else if (entry.isFile()) {
      const body = await readFile(path);
      const url = `/${relative(source, path).replaceAll('\\', '/')}`;
      const webp = body.subarray(0, 4).toString() === 'RIFF' && body.subarray(8, 12).toString() === 'WEBP';
      assets[url] = {
        type: webp ? 'image/webp' : types[extname(entry.name)] || 'application/octet-stream',
        etag: `"${createHash('sha256').update(body).digest('hex').slice(0, 32)}"`,
        body: body.toString('base64')
      };
    }
  }
}
await collect(source);
if (!assets['/index.html']) throw new Error('dist/index.html is required.');
const template = await readFile(join(project, 'worker', 'index.js'), 'utf8');
const marker = '/*__GENIE_ASSET_MAP__*/{}';
if (!template.includes(marker)) throw new Error('Worker asset map marker is missing.');
const output = template.replace(marker, JSON.stringify(assets));
await mkdir(dirname(target), {recursive: true});
await writeFile(target, output);
const manifest = JSON.parse(await readFile(join(project, '.openai', 'hosting.json'), 'utf8'));
// The owner switches the source manifest once migration is ready. Generated
// server metadata always describes this Worker rather than its editable input.
delete manifest.static;
await mkdir(join(source, '.openai'), {recursive: true});
await writeFile(join(source, '.openai', 'hosting.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Built Worker with ${Object.keys(assets).length} embedded assets (${Math.round(Buffer.byteLength(output) / 1024)} KB).`);
