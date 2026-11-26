import { createServer } from 'node:http';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { buildAll } from './build.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const DIST = join(HERE, 'dist');

// Build the real UI (production shared components compiled by esbuild,
// globals.css compiled by Tailwind) before anything can request a page.
await buildAll();
const { renderApp } = await import('./dist/server.mjs');

const CAP_OPTIONS = ['0', '50', '100', '250'];

const BAD_REQUEST = '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Bad request</title></head><body><h1>400 &mdash; bad request</h1></body></html>';
const NOT_FOUND = '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Not found</title></head><body><h1>404 &mdash; not found</h1></body></html>';

function page(cap, features) {
  const body = renderApp(cap, features);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Invoice coverage — DiversiFi Guardian rehearsal</title>
<link rel="stylesheet" href="/app.css">
</head>
<body>
<div id="root">${body}</div>
<script>window.__INITIAL_CAP__ = ${JSON.stringify(cap)};window.__TANGEM_FEATURES__ = ${JSON.stringify(features)};</script>
<script type="module" src="/client.js"></script>
</body>
</html>`;
}

// Read-only public boundary check: does Tangem's MCP require sign-in? Fixed
// destinations, no user input, no credentials, no forwarded headers.
export async function checkTangemBoundary(fetchImpl = fetch) {
  const signal = AbortSignal.timeout(4500);
  const opts = { method: 'GET', redirect: 'error', signal, headers: { accept: 'application/json' } };
  const [gate, meta] = await Promise.all([
    fetchImpl('https://mcp.tangem.org/mcp', opts),
    fetchImpl('https://mcp.tangem.org/.well-known/oauth-protected-resource/mcp', opts),
  ]);
  await gate.body?.cancel();
  const doc = meta.ok ? await meta.json() : null;
  const expected = gate.status === 401
    && /^Bearer\b/i.test(gate.headers.get('www-authenticate') ?? '')
    && doc?.resource === 'https://mcp.tangem.org/mcp'
    && Array.isArray(doc?.authorization_servers)
    && doc.authorization_servers.includes('https://authentication.tangem.org');
  return { state: expected ? 'confirmed' : 'unexpected', status: gate.status, checkedAt: new Date().toISOString() };
}

const STATIC = {
  '/app.css': { file: 'app.css', type: 'text/css; charset=utf-8' },
  '/client.js': { file: 'client.js', type: 'text/javascript; charset=utf-8' },
  '/inter.woff2': { file: 'inter.woff2', type: 'font/woff2' },
};

export function createDemoServer({
  fetchImpl = fetch,
  walletRead = null,
  liveRead = process.env.TANGEM_LIVE_READ === '1',
  liveCheck = process.env.TANGEM_LIVE_CHECK === '1',
} = {}) {
  const features = { liveRead, liveCheck };
  let walletReadInFlight = false;
  return createServer(async (req, res) => {
    let url;
    try {
      url = new URL(req.url, 'http://127.0.0.1');
    } catch {
      res.writeHead(400, { 'content-type': 'text/html; charset=utf-8' });
      res.end(BAD_REQUEST);
      return;
    }
    if (url.pathname === '/tangem-wallet-read') {
      if (!liveRead) {
        res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
        res.end(NOT_FOUND);
        return;
      }
      // One local-only POST: operator consent required on screen AND in
      // headers. No CORS, no user arguments, single flight.
      if (req.method !== 'POST') {
        res.writeHead(405, { 'content-type': 'text/plain; charset=utf-8', allow: 'POST' });
        res.end('Method Not Allowed');
        return;
      }
      const localPort = req.socket.localPort;
      const host = req.headers.host ?? '';
      const hostOk = host === `127.0.0.1:${localPort}` || host === `localhost:${localPort}`;
      const originOk = req.headers.origin === `http://${host}`;
      const consentOk = req.headers['x-diversifi-rehearsal'] === 'wallet-read';
      if (!hostOk || !originOk || !consentOk) {
        res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' });
        res.end('Forbidden');
        return;
      }
      if (walletReadInFlight) {
        res.writeHead(409, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
        res.end(JSON.stringify({ state: 'busy' }));
        return;
      }
      walletReadInFlight = true;
      const abort = new AbortController();
      // Response 'close' before writableEnded = the client actually went away.
      res.once('close', () => { if (!res.writableEnded) abort.abort(); });
      let result;
      try {
        const run = walletRead ?? (await import('./mcp-wallet.mjs')).runWalletRead;
        result = await run({ signal: abort.signal });
      } catch {
        result = { state: 'unavailable' };
      } finally {
        walletReadInFlight = false;
      }
      if (res.destroyed || abort.signal.aborted) return;
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      res.end(JSON.stringify(result ?? { state: 'unavailable' }));
      return;
    }
    if (req.method !== 'GET') {
      res.writeHead(405, { 'content-type': 'text/plain; charset=utf-8', allow: 'GET' });
      res.end('Method Not Allowed');
      return;
    }
    if (url.pathname === '/tangem-boundary') {
      if (!liveCheck) {
        res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
        res.end(NOT_FOUND);
        return;
      }
      let result;
      try {
        result = await checkTangemBoundary(fetchImpl);
      } catch {
        result = { state: 'unavailable' };
      }
      res.writeHead(200, {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
      });
      res.end(JSON.stringify(result));
      return;
    }
    const asset = STATIC[url.pathname];
    if (asset) {
      res.writeHead(200, { 'content-type': asset.type });
      res.end(readFileSync(join(DIST, asset.file)));
      return;
    }
    if (url.pathname !== '/') {
      res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
      res.end(NOT_FOUND);
      return;
    }
    const caps = url.searchParams.getAll('cap');
    if (caps.length === 0) {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(page(null, features));
      return;
    }
    if (caps.length !== 1 || !CAP_OPTIONS.includes(caps[0])) {
      res.writeHead(400, { 'content-type': 'text/html; charset=utf-8' });
      res.end(BAD_REQUEST);
      return;
    }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(page(caps[0], features));
  });
}

if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  createDemoServer().listen(3043, '127.0.0.1', () => {
    console.log('Invoice coverage rehearsal listening on http://127.0.0.1:3043');
  });
}
