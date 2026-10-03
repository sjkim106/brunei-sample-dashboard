export const documentIds = Object.freeze(['NDMC-01', 'NDMC-02', 'NDMC-03', 'NDMC-04', 'CFE-2022']);
const documentFiles = new Set(documentIds.map(id => `${id}.pdf`));
const documentDirectory = 'assets/ndmc-documents';

function isWithin(path, parent, target) {
  const relative = path.relative(parent, target);
  return relative !== '' && !path.isAbsolute(relative) && relative !== '..' && !relative.startsWith(`..${path.sep}`);
}

function response(body, { method = 'GET', status = 200, type = 'application/json; charset=utf-8', headers = {} } = {}) {
  const bytes = Buffer.isBuffer(body) ? body : Buffer.from(body);
  return new Response(method === 'HEAD' ? null : bytes, {
    status,
    headers: {
      'Content-Type': type,
      'Content-Length': String(bytes.length),
      'Cache-Control': 'private, no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
      ...headers,
    },
  });
}

function methodError(method) {
  if (method === 'GET' || method === 'HEAD') return null;
  return response('Method not allowed.', {
    method, status: 405, type: 'text/plain; charset=utf-8', headers: { Allow: 'GET, HEAD' },
  });
}

// The root and environment are injectable so tests never read the developer's key or PDFs.
export function createRuntimeServices({ root = process.cwd(), env = process.env } = {}) {
  const development = () => env.NODE_ENV === 'development';

  async function localFile(relative, boundary = '') {
    if (!development()) return null;
    try {
      // These files are development-only. Preserve native imports so Turbopack
      // does not trace the injectable root into the production deployment.
      const [fs, path] = await Promise.all([
        import(/* turbopackIgnore: true */ 'node:fs/promises'),
        import(/* turbopackIgnore: true */ 'node:path'),
      ]);
      const actualRoot = await fs.realpath(root);
      const actualBoundary = boundary ? await fs.realpath(path.join(root, boundary)) : actualRoot;
      if (boundary && !isWithin(path, actualRoot, actualBoundary)) return null;
      const filename = await fs.realpath(path.join(root, relative));
      if (!isWithin(path, actualBoundary, filename)) return null;
      const info = await fs.stat(filename);
      return info.isFile() ? { size: info.size, read: options => fs.readFile(filename, options) } : null;
    } catch {
      return null;
    }
  }

  async function windyConfig() {
    const environmentKey = typeof env.WINDY_MAP_API_KEY === 'string' ? env.WINDY_MAP_API_KEY.trim() : '';
    if (environmentKey) return { apiKey: environmentKey };
    if (!development()) return { apiKey: '' };
    try {
      const file = await localFile('windy.local.json');
      if (!file) return { apiKey: '' };
      const config = JSON.parse(await file.read('utf8'));
      return { apiKey: typeof config?.apiKey === 'string' ? config.apiKey.trim() : '' };
    } catch {
      return { apiKey: '' };
    }
  }

  async function documentFile(filename) {
    if (!development() || !documentFiles.has(filename)) return null;
    return localFile(`${documentDirectory}/${filename}`, documentDirectory);
  }

  async function runtimeConfig() {
    const [windy, documents] = await Promise.all([
      windyConfig(),
      development()
        ? Promise.all(documentIds.map(async id => await documentFile(`${id}.pdf`) ? id : null))
        : Promise.resolve([]),
    ]);
    return { documents: documents.filter(Boolean), windyConfigured: Boolean(windy.apiKey) };
  }

  async function runtimeResponse(method = 'GET') {
    return methodError(method) || response(JSON.stringify(await runtimeConfig()), { method });
  }

  async function windyResponse(method = 'GET') {
    return methodError(method) || response(JSON.stringify(await windyConfig()), { method });
  }

  async function documentResponse(filename, method = 'GET') {
    const error = methodError(method);
    if (error) return error;
    const file = await documentFile(filename);
    if (file) {
      try {
        const body = method === 'HEAD' ? Buffer.alloc(0) : await file.read();
        return response(body, {
          method, type: 'application/pdf',
          headers: {
            'Content-Disposition': `inline; filename="${filename}"`,
            'Content-Length': String(method === 'HEAD' ? file.size : body.length),
          },
        });
      } catch {
        // A local document can be removed between availability and the request.
      }
    }
    return response('파일을 찾을 수 없습니다.', { method, status: 404, type: 'text/plain; charset=utf-8' });
  }

  return { runtimeConfig, windyConfig, runtimeResponse, windyResponse, documentResponse };
}
