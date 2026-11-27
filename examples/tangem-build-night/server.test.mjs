import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { reviewInvoiceCoverage } from '../../packages/shared/src/services/fx-drag/invoice-coverage-rehearsal.mjs';
import { createDemoServer } from './server.mjs';
import {
  readWalletProof,
  runWalletRead,
  resolveClientConfig,
  preflightClientMetadata,
  createMilestoneParser,
  summarizeTools,
  DEFAULT_CLIENT_METADATA_URL,
} from './mcp-wallet.mjs';

// --- unit: reviewInvoiceCoverage branches ---

test('covered: earmarking already covers the invoice', () => {
  const r = reviewInvoiceCoverage({ invoiceCents: 100000, earmarkedCents: 100000, availableCents: 20000, capCents: 5000 });
  assert.deepEqual(r, { gapCents: 0, reviewCents: 0, remainingGapCents: 0, constraint: 'covered' });
});

test('zero-cap: a $0 rule is a valid refusal', () => {
  const r = reviewInvoiceCoverage({ invoiceCents: 100000, earmarkedCents: 65000, availableCents: 20000, capCents: 0 });
  assert.deepEqual(r, { gapCents: 35000, reviewCents: 0, remainingGapCents: 35000, constraint: 'zero-cap' });
});

test('no-funds: nothing available to convert', () => {
  const r = reviewInvoiceCoverage({ invoiceCents: 100000, earmarkedCents: 65000, availableCents: 0, capCents: 10000 });
  assert.deepEqual(r, { gapCents: 35000, reviewCents: 0, remainingGapCents: 35000, constraint: 'no-funds' });
});

test('cap: the rule is the binding bound', () => {
  const r = reviewInvoiceCoverage({ invoiceCents: 100000, earmarkedCents: 65000, availableCents: 20000, capCents: 10000 });
  assert.deepEqual(r, { gapCents: 35000, reviewCents: 10000, remainingGapCents: 25000, constraint: 'cap' });
});

test('available: funds bind below the cap', () => {
  const r = reviewInvoiceCoverage({ invoiceCents: 100000, earmarkedCents: 65000, availableCents: 20000, capCents: 25000 });
  assert.deepEqual(r, { gapCents: 35000, reviewCents: 20000, remainingGapCents: 15000, constraint: 'available' });
});

test('gap: the gap itself is the smallest bound', () => {
  const r = reviewInvoiceCoverage({ invoiceCents: 100000, earmarkedCents: 95000, availableCents: 20000, capCents: 25000 });
  assert.deepEqual(r, { gapCents: 5000, reviewCents: 5000, remainingGapCents: 0, constraint: 'gap' });
});

test('rejects negative, non-integer, unsafe, and zero invoice inputs', () => {
  const base = { invoiceCents: 100000, earmarkedCents: 65000, availableCents: 20000, capCents: 10000 };
  assert.throws(() => reviewInvoiceCoverage({ ...base, capCents: -1 }), RangeError);
  assert.throws(() => reviewInvoiceCoverage({ ...base, availableCents: 20000.5 }), RangeError);
  assert.throws(() => reviewInvoiceCoverage({ ...base, invoiceCents: Number.MAX_SAFE_INTEGER + 1 }), RangeError);
  assert.throws(() => reviewInvoiceCoverage({ ...base, invoiceCents: 0 }), RangeError);
  assert.throws(() => reviewInvoiceCoverage({ ...base, capCents: '100' }), RangeError);
});

// --- integration: HTTP surface on an ephemeral port ---

let server;
let base;

before(async () => {
  server = createDemoServer({ liveRead: false, liveCheck: false });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

test('GET / initial: story opening — hero, illustration, one CTA, no proposal', async () => {
  const res = await fetch(`${base}/`);
  assert.equal(res.status, 200);
  const body = await res.text();
  assert.match(body, /Offline rehearsal · No Tangem connection/);
  assert.match(body, /You sell in pounds\. Your beans cost dollars\./);
  assert.match(body, /KILN LANE COFFEE/);
  assert.match(body, /\$1,000/);
  assert.match(body, /DUE FRI/);
  assert.match(body, /Check the shop’s wallet/);
  assert.match(body, /Offline rehearsal · No transaction requested · No Tangem connection\./);
  // the rule scene and its controls are not on the opening beat
  assert.doesNotMatch(body, /Review my rule/);
  assert.doesNotMatch(body, /proposed/);
  assert.doesNotMatch(body, /aria-pressed="true"/);
});

test('GET /?cap=100: reviewed rule scene — 2 notches proposed, cap bound', async () => {
  const res = await fetch(`${base}/?cap=100`);
  assert.equal(res.status, 200);
  const body = await res.text();
  assert.match(body, /Guardian proposes \$100/);
  assert.match(body, /Example wallet/);
  assert.match(body, /Your \$100 limit stops the proposal here\. \$250 would remain before fees\./);
  assert.match(body, /Sets the amount/);
  assert.match(body, /No transaction requested/);
  assert.match(body, /cap-band-100"[^>]*aria-pressed="true"/);
});

test('GET /?cap=0: refusal renders No conversion, not an error', async () => {
  const res = await fetch(`${base}/?cap=0`);
  assert.equal(res.status, 200);
  const body = await res.text();
  assert.match(body, /No conversion\. Your rule allows \$0\./);
  assert.match(body, /Your limit/);
  assert.match(body, /No transaction requested/);
  assert.match(body, /cap-band-0"[^>]*aria-pressed="true"/);
});

test('GET /?cap=250: available balance binds — 4 proposed, 1 left empty', async () => {
  const res = await fetch(`${base}/?cap=250`);
  assert.equal(res.status, 200);
  const body = await res.text();
  assert.match(body, /Guardian proposes \$200/);
  assert.match(body, /Only \$200 is available\. That would leave \$150 to cover before fees\./);
  assert.match(body, /Sets the amount/);
});

test('GET /?cap=abc and cap=999: 400 neutral error', async () => {
  for (const cap of ['abc', '999', '100.5', '-1']) {
    const res = await fetch(`${base}/?cap=${encodeURIComponent(cap)}`);
    assert.equal(res.status, 400, `cap=${cap}`);
    const body = await res.text();
    assert.match(body, /400/);
    assert.ok(!body.includes(cap), `response reflects input: ${cap}`);
  }
});

test('GET /?cap=100&cap=100: duplicate cap is 400', async () => {
  const res = await fetch(`${base}/?cap=100&cap=100`);
  assert.equal(res.status, 400);
});

test('GET /inter.woff2 serves the local font', async () => {
  const res = await fetch(`${base}/inter.woff2`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /font\/woff2/);
});

test('GET /app.css serves the compiled stylesheet', async () => {
  const res = await fetch(`${base}/app.css`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/css/);
  const body = await res.text();
  assert.match(body, /instrument-composition/);
  assert.match(body, /@font-face\{font-family:Inter/);
  assert.match(body, /--font-sans:Inter/);
});

test('GET /client.js serves the hydration bundle', async () => {
  const res = await fetch(`${base}/client.js`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /javascript/);
});

test('GET /stage.css: 404 — the paper stage is retired', async () => {
  const res = await fetch(`${base}/stage.css`);
  assert.equal(res.status, 404);
});

test('GET /nope: 404', async () => {
  const res = await fetch(`${base}/nope`);
  assert.equal(res.status, 404);
});

test('POST /: 405', async () => {
  const res = await fetch(`${base}/`, { method: 'POST' });
  assert.equal(res.status, 405);
});

test('offline default: Tangem network endpoints are absent and never invoked', async () => {
  let fetchCalls = 0;
  let walletCalls = 0;
  const s = createDemoServer({
    fetchImpl: async () => { fetchCalls += 1; throw new Error('must not fetch'); },
    walletRead: async () => { walletCalls += 1; return { state: 'read' }; },
    liveRead: false,
    liveCheck: false,
  });
  await new Promise(r => s.listen(0, '127.0.0.1', r));
  try {
    const b = `http://127.0.0.1:${s.address().port}`;
    assert.equal((await fetch(`${b}/tangem-boundary`)).status, 404);
    assert.equal((await fetch(`${b}/tangem-wallet-read`)).status, 404);
    assert.equal((await fetch(`${b}/tangem-wallet-read`, { method: 'POST' })).status, 404);
    assert.equal(fetchCalls, 0);
    assert.equal(walletCalls, 0);
  } finally {
    s.close();
  }
});

test('live opt-in flags are explicit in the served page configuration', async () => {
  const s = createDemoServer({ liveRead: true, liveCheck: true });
  await new Promise(r => s.listen(0, '127.0.0.1', r));
  try {
    const body = await (await fetch(`http://127.0.0.1:${s.address().port}/`)).text();
    assert.match(body, /Illustrative invoice · No wallet transaction/);
    assert.match(body, /window\.__TANGEM_FEATURES__ = \{"liveRead":true,"liveCheck":true\}/);
  } finally {
    s.close();
  }
});

// --- /tangem-boundary: mocked fetch, never real network in tests ---

const META = {
  resource_name: 'Tangem MCP',
  resource: 'https://mcp.tangem.org/mcp',
  authorization_servers: ['https://authentication.tangem.org'],
  bearer_methods_supported: ['header'],
};

function mockFetch(gateRes, metaRes) {
  return async (url) => (url.includes('/.well-known/') ? metaRes() : gateRes());
}

async function withBoundaryServer(fetchImpl, fn) {
  const s = createDemoServer({ fetchImpl, liveCheck: true });
  await new Promise(r => s.listen(0, '127.0.0.1', r));
  try {
    await fn(`http://127.0.0.1:${s.address().port}`);
  } finally {
    s.close();
  }
}

test('GET /tangem-boundary: 401 + expected metadata -> confirmed', async () => {
  const fetchImpl = mockFetch(
    () => new Response('', { status: 401, headers: { 'www-authenticate': 'Bearer realm="mcp"' } }),
    () => Response.json(META),
  );
  await withBoundaryServer(fetchImpl, async (b) => {
    const res = await fetch(`${b}/tangem-boundary`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('cache-control'), /no-store/);
    const json = await res.json();
    assert.equal(json.state, 'confirmed');
    assert.equal(json.status, 401);
    assert.ok(json.checkedAt);
  });
});

test('GET /tangem-boundary: unexpected response -> unexpected, never simulated', async () => {
  const fetchImpl = mockFetch(
    () => new Response('', { status: 200 }),
    () => Response.json(META),
  );
  await withBoundaryServer(fetchImpl, async (b) => {
    const json = await (await fetch(`${b}/tangem-boundary`)).json();
    assert.equal(json.state, 'unexpected');
    assert.equal(json.status, 200);
  });
});

test('GET /tangem-boundary: fetch failure -> unavailable', async () => {
  await withBoundaryServer(async () => { throw new Error('offline'); }, async (b) => {
    const json = await (await fetch(`${b}/tangem-boundary`)).json();
    assert.equal(json.state, 'unavailable');
  });
});

// --- unit: readWalletProof — sanitized MCP read over an injected client ---

const okTool = (name, extra = {}) => ({ name, inputSchema: { type: 'object' }, ...extra });

function fakeClient({ pages = [], callResult = { content: [{ type: 'text', text: 'ok' }] }, callThrows = false }) {
  const calls = [];
  let pageIdx = 0;
  return {
    calls,
    async listTools() {
      const p = pages[Math.min(pageIdx, pages.length - 1)] ?? { tools: [] };
      pageIdx += 1;
      return p;
    },
    async callTool(req) {
      calls.push(req);
      if (callThrows) throw new Error('tool failed');
      return callResult;
    },
  };
}

test('readWalletProof: no matching tool -> discovered, no call, unsafe names filtered', async () => {
  const client = fakeClient({
    pages: [{
      tools: [
        okTool('swap_tokens'),
        okTool('x"; DROP TABLE --'),
        { name: 'get_wallet', inputSchema: { type: 'object' } }, // not an exact balance-read name
      ],
    }],
  });
  const r = await readWalletProof(client);
  assert.equal(r.state, 'discovered');
  assert.equal(r.toolCount, 3);
  assert.equal(client.calls.length, 0);
  assert.deepEqual(r.candidates.sort(), ['get_wallet', 'swap_tokens']);
});

test('readWalletProof: destructiveHint / readOnlyHint:false tools are never called', async () => {
  const client = fakeClient({
    pages: [{
      tools: [
        okTool('get_balances', { annotations: { destructiveHint: true } }),
        okTool('get_balance', { annotations: { readOnlyHint: false } }),
      ],
    }],
  });
  const r = await readWalletProof(client);
  assert.equal(r.state, 'discovered');
  assert.equal(client.calls.length, 0);
});

test('readWalletProof: balance name but required arguments -> discovered, not called', async () => {
  const client = fakeClient({
    pages: [{
      tools: [
        { name: 'get_balances', inputSchema: { type: 'object', required: ['walletId'] } },
        { name: 'get_balances', inputSchema: { type: 'string' } },
      ],
    }],
  });
  const r = await readWalletProof(client);
  assert.equal(r.state, 'discovered');
  assert.equal(client.calls.length, 0);
});

test('readWalletProof: camelCase getWalletBalance matches and is called with no arguments', async () => {
  const client = fakeClient({ pages: [{ tools: [okTool('getWalletBalance')] }] });
  const r = await readWalletProof(client);
  assert.equal(r.state, 'read');
  assert.equal(r.toolName, 'getWalletBalance');
  assert.deepEqual(client.calls, [{ name: 'getWalletBalance', arguments: {} }]);
  assert.ok(!('raw' in r) && !('result' in r) && !('content' in r), 'receipt carries no raw payload');
});

test('readWalletProof: isError payload or throw -> read-unconfirmed, raw never returned', async () => {
  const errClient = fakeClient({
    pages: [{ tools: [okTool('get_balances')] }],
    callResult: { isError: true, content: [{ type: 'text', text: 'wallet 0xSECRET balance 12345' }] },
  });
  const r1 = await readWalletProof(errClient);
  assert.equal(r1.state, 'read-unconfirmed');
  assert.equal(r1.toolName, 'get_balances');
  assert.ok(!JSON.stringify(r1).includes('SECRET'), 'raw error payload must not leak');

  const throwClient = fakeClient({ pages: [{ tools: [okTool('get_balances')] }], callThrows: true });
  const r2 = await readWalletProof(throwClient);
  assert.equal(r2.state, 'read-unconfirmed');
});

test('readWalletProof: pages tools with cycle guard, never infinite', async () => {
  const client = fakeClient({
    pages: [
      { tools: [okTool('a_tool')], nextCursor: 'c1' },
      { tools: [okTool('get_balances')], nextCursor: 'c1' }, // repeats -> stops
    ],
  });
  const r = await readWalletProof(client);
  assert.equal(r.state, 'read');
  assert.equal(r.toolCount, 2);
});

// --- POST /tangem-wallet-read: guarded, injected, sanitized — never spawns ---

async function withWalletServer(walletRead, fn) {
  const s = createDemoServer({ walletRead, liveRead: true });
  await new Promise(r => s.listen(0, '127.0.0.1', r));
  try {
    await fn(`http://127.0.0.1:${s.address().port}`, s.address().port);
  } finally {
    s.close();
  }
}

function consentHeaders(port, extra = {}) {
  return {
    origin: `http://127.0.0.1:${port}`,
    'x-diversifi-rehearsal': 'wallet-read',
    ...extra,
  };
}

test('POST /tangem-wallet-read: method and consent guards reject without invoking', async () => {
  let calls = 0;
  const walletRead = async () => { calls += 1; return { state: 'read' }; };
  await withWalletServer(walletRead, async (b, port) => {
    // GET -> 405
    assert.equal((await fetch(`${b}/tangem-wallet-read`)).status, 405);
    // POST without Origin/header -> 403 (undici sends no Origin by default)
    assert.equal((await fetch(`${b}/tangem-wallet-read`, { method: 'POST' })).status, 403);
    // Origin only, no consent header -> 403
    assert.equal((await fetch(`${b}/tangem-wallet-read`, {
      method: 'POST', headers: { origin: `http://127.0.0.1:${port}` },
    })).status, 403);
    // Consent header only, wrong Origin -> 403
    assert.equal((await fetch(`${b}/tangem-wallet-read`, {
      method: 'POST',
      headers: { origin: 'https://evil.example', 'x-diversifi-rehearsal': 'wallet-read' },
    })).status, 403);
    assert.equal(calls, 0);
  });
});

test('POST /tangem-wallet-read: wrong Host is rejected even with consent headers', async () => {
  let calls = 0;
  const walletRead = async () => { calls += 1; return { state: 'read' }; };
  await withWalletServer(walletRead, async (_b, port) => {
    const { request } = await import('node:http');
    const status = await new Promise((resolve) => {
      const req = request({
        host: '127.0.0.1', port, path: '/tangem-wallet-read', method: 'POST',
        headers: { Host: 'attacker.example', Origin: 'http://attacker.example', 'x-diversifi-rehearsal': 'wallet-read' },
      }, (res) => { res.resume(); res.on('end', () => resolve(res.statusCode)); });
      req.end();
    });
    assert.equal(status, 403);
    assert.equal(calls, 0);
  });
});

test('POST /tangem-wallet-read: guarded consent -> sanitized receipt, no-store', async () => {
  const receipt = { state: 'read', toolCount: 4, toolName: 'get_balances', checkedAt: '2026-11-26T00:00:00.000Z' };
  await withWalletServer(async () => receipt, async (b, port) => {
    const res = await fetch(`${b}/tangem-wallet-read`, { method: 'POST', headers: consentHeaders(port) });
    assert.equal(res.status, 200);
    assert.match(res.headers.get('cache-control'), /no-store/);
    assert.deepEqual(await res.json(), receipt);
  });
});

test('POST /tangem-wallet-read: injected failure -> sanitized unavailable, single flight 409', async () => {
  await withWalletServer(async () => { throw new Error('bridge died'); }, async (b, port) => {
    const res = await fetch(`${b}/tangem-wallet-read`, { method: 'POST', headers: consentHeaders(port) });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).state, 'unavailable');
  });
  let release;
  const gate = new Promise((r) => { release = r; });
  await withWalletServer(() => gate, async (b, port) => {
    const p1 = fetch(`${b}/tangem-wallet-read`, { method: 'POST', headers: consentHeaders(port) });
    await new Promise((r) => setTimeout(r, 50));
    const res2 = await fetch(`${b}/tangem-wallet-read`, { method: 'POST', headers: consentHeaders(port) });
    assert.equal(res2.status, 409);
    assert.equal((await res2.json()).state, 'busy');
    release({ state: 'discovered', toolCount: 1, checkedAt: 't' });
    assert.equal((await p1).status, 200);
  });
});

test('readWalletProof: blank or error-looking success-shaped payload -> unconfirmed', async () => {
  for (const callResult of [
    { content: [{ type: 'text', text: '   ' }] },
    { content: [{ type: 'text', text: '{"status":"error","detail":"denied"}' }] },
    { content: [{ type: 'text', text: 'error: unauthorized wallet' }] },
    { content: [], structuredContent: { status: 'error' } },
    { content: [], structuredContent: { error: 'nope' } },
  ]) {
    const client = fakeClient({ pages: [{ tools: [okTool('get_balances')] }], callResult });
    const r = await readWalletProof(client);
    assert.equal(r.state, 'read-unconfirmed', JSON.stringify(callResult));
    assert.ok(!JSON.stringify(r).includes('denied') && !JSON.stringify(r).includes('SECRET'));
  }
});

test('readWalletProof: an actual 0 value is still a valid read', async () => {
  const client = fakeClient({
    pages: [{ tools: [okTool('get_balances')] }],
    callResult: { content: [{ type: 'text', text: '{"balance":0}' }] },
  });
  const r = await readWalletProof(client);
  assert.equal(r.state, 'read');
});

test('POST /tangem-wallet-read: completed request does not abort; disconnect aborts the run', async () => {
  const signals = [];
  let release;
  const walletRead = ({ signal }) => {
    signals.push(signal);
    return new Promise((r) => { release = r; });
  };
  await withWalletServer(walletRead, async (b, port) => {
    // completed request: signal must NOT be aborted afterwards
    const p1 = fetch(`${b}/tangem-wallet-read`, { method: 'POST', headers: consentHeaders(port) });
    await new Promise((r) => setTimeout(r, 50));
    release({ state: 'discovered', toolCount: 0, checkedAt: 't' });
    assert.equal((await p1).status, 200);
    await new Promise((r) => setTimeout(r, 50));
    assert.equal(signals[0].aborted, false);

    // client disconnect mid-flight: signal must abort
    const { request } = await import('node:http');
    await new Promise((resolve) => {
      const req = request({
        host: '127.0.0.1', port, path: '/tangem-wallet-read', method: 'POST',
        headers: { Origin: `http://127.0.0.1:${port}`, 'x-diversifi-rehearsal': 'wallet-read' },
      });
      req.on('error', () => {});
      req.end();
      setTimeout(() => req.destroy(), 50);
      setTimeout(resolve, 250);
    });
    assert.equal(signals[1].aborted, true);
  });
});

// --- unit: OAuth client config + CIMD preflight (injected fetch, no net) ---

test('resolveClientConfig: env combinations and the shipped default', () => {
  assert.deepEqual(resolveClientConfig({ env: {} }), { kind: 'none' });
  assert.deepEqual(
    resolveClientConfig({ env: { TANGEM_MCP_CLIENT_ID: 'pub-id' } }),
    { kind: 'client-id', clientId: 'pub-id' },
  );
  assert.deepEqual(
    resolveClientConfig({ env: { TANGEM_MCP_CLIENT_METADATA_URL: 'https://op.example/cimd.json' } }),
    { kind: 'metadata-url', metadataUrl: 'https://op.example/cimd.json' },
  );
  assert.equal(
    resolveClientConfig({ env: { TANGEM_MCP_CLIENT_ID: 'a', TANGEM_MCP_CLIENT_METADATA_URL: 'https://x.example/y' } }).kind,
    'conflict',
  );
  assert.equal(
    resolveClientConfig({ env: { TANGEM_MCP_CLIENT_METADATA_URL: 'http://localhost/x.json' } }).kind,
    'invalid',
  );
  assert.equal(
    resolveClientConfig({ env: { TANGEM_MCP_CLIENT_METADATA_URL: 'not a url' } }).kind,
    'invalid',
  );
  assert.deepEqual(
    resolveClientConfig({ env: {}, useDefault: true }),
    { kind: 'metadata-url', metadataUrl: DEFAULT_CLIENT_METADATA_URL },
  );
});

const CIMD_URL = 'https://op.example/.well-known/diversifi-mcp-client.json';
const goodCimd = {
  client_id: CIMD_URL,
  client_name: 'DiversiFi rehearsal',
  redirect_uris: ['http://localhost:3044/oauth/callback'],
  grant_types: ['authorization_code'],
  response_types: ['code'],
  token_endpoint_auth_method: 'none',
};

test('preflightClientMetadata: valid document -> configured (well-formed, not accepted)', async () => {
  const pf = await preflightClientMetadata(CIMD_URL, {
    fetchImpl: async () => Response.json(goodCimd),
  });
  assert.equal(pf.state, 'configured');
});

test('preflightClientMetadata: 404 and every malformed shape fail deterministically', async () => {
  assert.equal((await preflightClientMetadata(CIMD_URL, {
    fetchImpl: async () => new Response('nope', { status: 404 }),
  })).state, 'not-found');
  assert.equal((await preflightClientMetadata(CIMD_URL, {
    fetchImpl: async () => new Response('err', { status: 500 }),
  })).state, 'invalid');
  assert.equal((await preflightClientMetadata(CIMD_URL, {
    fetchImpl: async () => new Response('<html></html>', { headers: { 'content-type': 'text/html' } }),
  })).state, 'invalid');
  for (const bad of [
    { ...goodCimd, client_id: 'https://other.example/x.json' }, // client_id != URL
    { ...goodCimd, redirect_uris: ['http://localhost:9999/oauth/callback'] },
    { ...goodCimd, token_endpoint_auth_method: 'client_secret_basic' },
    { ...goodCimd, client_name: '' },
  ]) {
    assert.equal((await preflightClientMetadata(CIMD_URL, {
      fetchImpl: async () => Response.json(bad),
    })).state, 'invalid');
  }
  assert.equal((await preflightClientMetadata(CIMD_URL, {
    fetchImpl: async () => { throw new Error('dns'); },
  })).state, 'unreachable');
  assert.equal((await preflightClientMetadata('ftp://x/y', {
    fetchImpl: async () => { throw new Error('never'); },
  })).state, 'invalid');
});

test('runWalletRead: config failures happen before any spawn', async () => {
  const conflict = await runWalletRead({
    _test: { configEnv: { TANGEM_MCP_CLIENT_ID: 'a', TANGEM_MCP_CLIENT_METADATA_URL: 'https://x.example/y' } },
  });
  assert.equal(conflict.state, 'config-failed');
  assert.equal(conflict.failedAt, 'preflight');
  assert.equal(conflict.reason, 'conflict');

  const notPublished = await runWalletRead({
    _test: {
      configEnv: { TANGEM_MCP_CLIENT_METADATA_URL: CIMD_URL },
      fetchImpl: async () => new Response('no', { status: 404 }),
    },
  });
  assert.equal(notPublished.state, 'config-failed');
  assert.equal(notPublished.failedAt, 'preflight');
  assert.equal(notPublished.reason, 'not-found');
  assert.equal(notPublished.availableAmountValidated, false);
});

// --- unit: bridge stderr milestone parser -----------------------------------

test('createMilestoneParser: exact allowlisted lines, pid pinning, chunk splits', () => {
  const got = [];
  const p = createMilestoneParser((m) => got.push(m));
  // marker split across chunks
  p.write('[1234] Browser opened auto');
  p.write('matically.\n[1234] something noisy is ignored\n');
  p.write('[9999] Browser opened automatically.\n'); // foreign pid — ignored
  p.write('[1234] Auth code received, resolving promise\n');
  p.write('not a log line at all\n');
  p.write('[1234] Browser opened automatically. extra suffix\n'); // not exact
  assert.deepEqual(got, ['browser-opened', 'auth-code-received']);
});

test('createMilestoneParser: oversized partial line is dropped, never emitted', () => {
  const got = [];
  const p = createMilestoneParser((m) => got.push(m));
  p.write('x'.repeat(5000)); // no newline, over bound — discarded through its newline
  p.write('[42] Browser opened automatically.\n'); // still the giant line's tail — ignored
  assert.deepEqual(got, []);
  p.write('tail ends here\n[42] Browser opened automatically.\n'); // next real line parses
  assert.deepEqual(got, ['browser-opened']);
});

// --- unit: sanitized tool catalogue -----------------------------------------

test('summarizeTools: identifier-safe names + primitive shapes only, bounded', () => {
  const tools = [
    {
      name: 'get_balances',
      description: 'SECRET-DESC',
      inputSchema: {
        type: 'object',
        required: ['walletId'],
        properties: {
          walletId: { type: 'string', description: 'SECRET', default: 'SECRET' },
          tokens: {
            type: 'array',
            items: { type: 'object', properties: { symbol: { type: 'string', enum: ['SECRET-ENUM'] } } },
          },
          'evil prop";': { type: 'string' },
        },
      },
      outputSchema: { type: 'object', properties: { amount: { type: 'number', const: 'SECRET-CONST' } } },
    },
    { name: 'bad";name', inputSchema: { type: 'object' } },
  ];
  const c = summarizeTools(tools);
  assert.equal(c.tools.length, 1);
  assert.equal(c.truncated, true); // unsafe name dropped
  const names = c.tools[0].inputs.map((p) => p.path);
  assert.deepEqual(names, ['walletId', 'tokens', 'tokens.[].symbol']);
  assert.equal(c.tools[0].inputs[0].required, true);
  const raw = JSON.stringify(c);
  for (const leak of ['SECRET', 'evil prop']) assert.ok(!raw.includes(leak));
});

test('summarizeTools: catalogue truncation is annotated', () => {
  const many = Array.from({ length: 30 }, (_, i) => ({ name: `tool_${i}`, inputSchema: { type: 'object' } }));
  const c = summarizeTools(many);
  assert.equal(c.tools.length, 24);
  assert.equal(c.truncated, true);
});

test('readWalletProof: discover mode never calls a tool and carries a catalogue', async () => {
  const client = fakeClient({ pages: [{ tools: [okTool('get_balances')] }] });
  const r = await readWalletProof(client, { mode: 'discover' });
  assert.equal(r.state, 'discovered');
  assert.equal(client.calls.length, 0, 'discover mode must not call tools');
  assert.equal(r.availableAmountValidated, false);
  assert.equal(r.catalogue.tools[0].name, 'get_balances');
});

test('readWalletProof: read mode never validates an amount, tool answered only', async () => {
  const client = fakeClient({ pages: [{ tools: [okTool('get_balances')] }] });
  const r = await readWalletProof(client, { mode: 'read' });
  assert.equal(r.state, 'read');
  assert.equal(r.availableAmountValidated, false);
  const unconfirmed = await readWalletProof(
    fakeClient({ pages: [{ tools: [okTool('get_balances')] }], callThrows: true }),
    { mode: 'read' },
  );
  assert.equal(unconfirmed.failedAt, 'read');
});

test('readWalletProof: complete multi-page listing is NOT marked partial', async () => {
  const client = fakeClient({
    pages: [
      { tools: [okTool('a_tool')], nextCursor: 'c2' },
      { tools: [okTool('b_tool')] }, // no nextCursor -> complete
    ],
  });
  const r = await readWalletProof(client, { mode: 'discover' });
  assert.equal(r.state, 'discovered');
  assert.equal(r.toolCount, 2);
  assert.equal(r.catalogue.truncated, false, 'a complete paged listing is not partial');
  assert.equal(r.listingPartial, false);
});

test('readWalletProof: repeated cursor or page-cap exhaustion marks partial', async () => {
  const cycled = fakeClient({
    pages: [
      { tools: [okTool('a_tool')], nextCursor: 'c1' },
      { tools: [okTool('b_tool')], nextCursor: 'c1' }, // repeats -> partial
    ],
  });
  const r = await readWalletProof(cycled, { mode: 'discover' });
  assert.equal(r.catalogue.truncated, true);
  assert.equal(r.listingPartial, true);

  // Page cap: always returns a fresh nextCursor -> hits MAX_TOOL_PAGES
  let n = 0;
  const endless = {
    async listTools() { n += 1; return { tools: [okTool(`t${n}`)], nextCursor: `c${n}` }; },
    async callTool() { throw new Error('never'); },
  };
  const r2 = await readWalletProof(endless, { mode: 'discover' });
  assert.equal(r2.state, 'discovered');
  assert.equal(r2.catalogue.truncated, true);
  assert.equal(r2.listingPartial, true);
  assert.equal(n <= 8, true, 'page walk is bounded');
});

test('summarizeTools: unclassifiable shapes become unknown, truncated is flagged', () => {
  const c = summarizeTools([
    {
      name: 'odd_tool',
      inputSchema: {
        type: 'object',
        properties: {
          union: { type: ['string', 'null'] },
          ref: { $ref: '#/defs/x' },
          combo: { allOf: [{ type: 'string' }] },
        },
      },
    },
    {
      name: 'ref_tool',
      inputSchema: { $ref: '#/defs/input' },
    },
  ]);
  const t = c.tools.find((x) => x.name === 'odd_tool');
  assert.deepEqual(t.inputs.map((p) => p.type), ['unknown', 'unknown', 'unknown']);
  assert.equal(c.truncated, true);
  // $ref top-level schema contributes nothing and flags truncation
  assert.equal(c.tools.find((x) => x.name === 'ref_tool').inputs.length, 0);
  assert.equal(c.truncated, true);
});

test('summarizeTools: deep children beyond the cap flag truncation', () => {
  const deep = { type: 'object', properties: {} };
  let cur = deep;
  for (let i = 0; i < 6; i += 1) {
    cur.properties[`l${i}`] = { type: 'object', properties: {} };
    cur = cur.properties[`l${i}`];
  }
  const c = summarizeTools([{ name: 'deep_tool', inputSchema: deep }]);
  assert.equal(c.truncated, true, 'remaining children below depth cap must flag truncated');
});

test('createMilestoneParser: prototype keys and oversize-line spoof are ignored', () => {
  const got = [];
  const p = createMilestoneParser((m) => got.push(m));
  p.write('[7] constructor\n[7] toString\n[7] __proto__\n');
  // oversized line split across chunks must stay ignored through its newline
  p.write('[7] ' + 'x'.repeat(3000));
  p.write('yyy' + '\n[7] Browser opened automatically.\n');
  // a complete oversized milestone-looking line is ignored too
  p.write('[7] Browser opened automatically. ' + 'z'.repeat(2000) + '\n');
  assert.deepEqual(got, ['browser-opened']);
});

test('resolveClientConfig: CIMD URLs with query or fragment are invalid', () => {
  for (const bad of [
    'https://op.example/cimd.json?x=1',
    'https://op.example/cimd.json#frag',
    'https://op.example/',
  ]) {
    assert.equal(resolveClientConfig({ env: { TANGEM_MCP_CLIENT_METADATA_URL: bad } }).kind, 'invalid', bad);
  }
});

test('preflightClientMetadata: media-type token must match exactly', async () => {
  for (const [type, expected] of [
    ['application/json', 'configured'],
    ['application/json; charset=utf-8', 'configured'],
    ['application/oauth-client-metadata+json', 'configured'],
    ['application/jsonx', 'invalid'],
    ['text/json', 'invalid'],
    ['application/jsonp', 'invalid'],
    ['', 'invalid'],
  ]) {
    const pf = await preflightClientMetadata(CIMD_URL, {
      fetchImpl: async () => new Response(JSON.stringify(goodCimd), {
        headers: type ? { 'content-type': type } : {},
      }),
    });
    assert.equal(pf.state, expected, type || '(missing)');
  }
});
