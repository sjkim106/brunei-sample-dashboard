import http from 'node:http';
import {readFile, readdir, realpath, stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root = path.dirname(fileURLToPath(import.meta.url));
const realRoot = await realpath(root);
export const appRoutes = new Set(['overview','water','water-analysis','water-assets','disaster','disaster-history','river','history','weather','events','incident','tasks','insights','plans','sop','data']);
const publicRootFiles = new Set(['index.html', 'windy-map-frame.html', 'windy.local.json']);
for (const entry of await readdir(root, {withFileTypes: true})) {
  if (entry.isFile() && /^[a-z0-9][a-z0-9-]*\.(?:js|css)$/.test(entry.name)) publicRootFiles.add(entry.name);
}
const documentIds = ['NDMC-01', 'NDMC-02', 'NDMC-03', 'NDMC-04', 'CFE-2022'];
const types = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.json':'application/json; charset=utf-8',
  '.geojson':'application/geo+json; charset=utf-8', '.pdf':'application/pdf',
  '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.gif':'image/gif',
  '.svg':'image/svg+xml', '.webp':'image/webp', '.ico':'image/x-icon',
  '.woff':'font/woff', '.woff2':'font/woff2', '.txt':'text/plain; charset=utf-8'
};
async function exists(relative) {
  try { return (await stat(path.join(root, relative))).isFile(); } catch { return false; }
}

export async function handleRequest(req, res) {
  const reply = (status, body, headers = {}) => {
    const bytes = Buffer.from(body);
    res.writeHead(status, {'Content-Type':'text/plain; charset=utf-8', 'Content-Length':bytes.length, 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff', ...headers});
    res.end(req.method === 'HEAD' ? undefined : bytes);
  };
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    reply(405, 'Method not allowed.', {Allow:'GET, HEAD'});
    return;
  }

  let pathname;
  try {
    // Check the unnormalized path so encoded and literal traversal are both rejected.
    pathname = decodeURIComponent((req.url || '/').split(/[?#]/, 1)[0]);
  } catch {
    reply(400, 'Invalid request path.');
    return;
  }
  if (!pathname.startsWith('/') || pathname.includes('\\') || pathname.includes('\0')) {
    reply(400, 'Invalid request path.');
    return;
  }
  const segments = pathname.split('/');
  if (segments.some(segment => segment === '.' || segment === '..')) {
    reply(403, 'Forbidden.');
    return;
  }
  if (segments.some(segment => segment.startsWith('.'))) {
    reply(404, '파일을 찾을 수 없습니다.');
    return;
  }
  if (pathname === '/runtime-config.json') {
    const available = await Promise.all(documentIds.map(async id => await exists(`assets/ndmc-documents/${id}.pdf`) ? id : null));
    reply(200, JSON.stringify({documents:available.filter(Boolean), windyConfigured:await exists('windy.local.json')}), {'Content-Type':types['.json']});
    return;
  }

  const route = pathname.replace(/^\/+|\/+$/g, '');
  const relative = pathname === '/' || appRoutes.has(route) ? 'index.html' : pathname.replace(/^\/+/, '');
  if (!publicRootFiles.has(relative) && !relative.startsWith('assets/')) {
    reply(404, '파일을 찾을 수 없습니다.');
    return;
  }
  try {
    const filename = path.resolve(root, relative);
    const actual = await realpath(filename);
    if (!actual.startsWith(realRoot + path.sep) || !(await stat(actual)).isFile()) {
      reply(404, '파일을 찾을 수 없습니다.');
      return;
    }
    const body = await readFile(actual);
    res.writeHead(200, {
      'Content-Type':types[path.extname(filename).toLowerCase()] || 'application/octet-stream',
      'Content-Length':body.length, 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff'
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch (error) {
    if (relative === 'windy.local.json' && error.code === 'ENOENT') {
      reply(200, '{"apiKey":""}', {'Content-Type':types['.json']});
      return;
    }
    reply(error.code === 'ENOENT' || error.code === 'ENOTDIR' ? 404 : 500, '파일을 찾을 수 없습니다.');
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const host = process.env.HOST || '127.0.0.1';
  const port = Number(process.env.PORT || 3210);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('PORT must be an integer between 0 and 65535.');
  const server = http.createServer(handleRequest);
  server.on('error', error => { console.error(`서버를 시작할 수 없습니다: ${error.code || error.message}`); process.exitCode = 1; });
  server.listen(port, host, () => {
    const address = server.address();
    const displayHost = host.includes(':') ? `[${host}]` : host;
    console.log(`BRUNEI 한글 화면 시안: http://${displayHost}:${address.port}`);
  });
}
