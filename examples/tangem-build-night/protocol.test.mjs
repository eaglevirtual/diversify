// Real protocol integration test — runs the pinned mcp-remote bridge and the
// official MCP SDK against a deterministic LOOPBACK-ONLY fake OAuth issuer +
// HTTP MCP server. This exercises the genuine code path (401 → protected
// resource metadata → AS metadata → PKCE S256 authorize → callback → token
// exchange → initialize → tools/list) with synthetic state/code/token only.
//
// It is NOT live Tangem evidence: no external network, no real browser (a
// PATH shim intercepts `open`/`xdg-open`), and tools/call is never sent.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createHash, randomBytes } from 'node:crypto';
import { mkdtemp, writeFile, readFile, rm, chmod } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runWalletRead } from './mcp-wallet.mjs';

const b64url = (buf) => buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const s256 = (verifier) => b64url(createHash('sha256').update(verifier).digest());

// Fixture tools — description/enum/default/const text is DELIBERATE: the
// catalogue must summarize names and primitive types only.
const FIXTURE_TOOLS = [
  {
    name: 'get_balances',
    description: 'SECRET-DESC returns the balances for the wallet',
    inputSchema: {
      type: 'object',
      properties: {
        walletId: { type: 'string', description: 'SECRET wallet id', default: 'SECRET-default' },
        tokens: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              symbol: { type: 'string', enum: ['SECRET-ENUM'] },
              chain: { type: 'string' },
            },
          },
        },
      },
    },
    outputSchema: {
      type: 'object',
      properties: {
        balances: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              amount: { type: 'number' },
              unit: { type: 'string', const: 'SECRET-CONST' },
            },
          },
        },
      },
    },
  },
  { name: 'transfer_funds', inputSchema: { type: 'object', properties: { to: { type: 'string' }, amount: { type: 'number' } }, required: ['to', 'amount'] } },
];

// Deterministic fake: OAuth authorization server + protected MCP resource on
// one loopback origin. Observes every step so tests can assert the protocol.
function createFixture({ toolsListError = false } = {}) {
  const seen = {
    authorizeParams: null,
    codeChallenge: null,
    tokenParams: null,
    s256Ok: false,
    initialize: 0,
    initializedNotify: 0,
    toolsList: 0,
    toolsCall: 0,
    unauthorizedMcp: 0,
  };
  const pendingCode = { challenge: null, state: null };
  const CODE = 'synthetic-code-' + b64url(randomBytes(8));
  const TOKEN = 'synthetic-token-' + b64url(randomBytes(8));

  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const json = (status, body, headers = {}) => {
      res.writeHead(status, { 'content-type': 'application/json', ...headers });
      res.end(JSON.stringify(body));
    };
    const issuer = `http://127.0.0.1:${server.address().port}`;
    const mcpUrl = `${issuer}/mcp`;

    if (req.method === 'GET' && url.pathname.startsWith('/.well-known/oauth-protected-resource')) {
      return json(200, {
        resource: mcpUrl,
        authorization_servers: [issuer],
        bearer_methods_supported: ['header'],
      });
    }
    if (req.method === 'GET' && (url.pathname === '/.well-known/oauth-authorization-server' || url.pathname === '/.well-known/openid-configuration')) {
      return json(200, {
        issuer,
        authorization_endpoint: `${issuer}/authorize`,
        token_endpoint: `${issuer}/token`,
        response_types_supported: ['code'],
        grant_types_supported: ['authorization_code', 'refresh_token'],
        code_challenge_methods_supported: ['S256'],
        token_endpoint_auth_methods_supported: ['none'],
      });
    }
    if (req.method === 'GET' && url.pathname === '/authorize') {
      seen.authorizeParams = Object.fromEntries(url.searchParams);
      pendingCode.challenge = url.searchParams.get('code_challenge');
      pendingCode.state = url.searchParams.get('state');
      const redirectUri = url.searchParams.get('redirect_uri');
      if (url.searchParams.get('response_type') !== 'code' || !redirectUri) {
        return json(400, { error: 'bad_authorize' });
      }
      const target = new URL(redirectUri);
      target.searchParams.set('code', CODE);
      if (pendingCode.state) target.searchParams.set('state', pendingCode.state);
      target.searchParams.set('iss', issuer);
      res.writeHead(302, { location: target.toString() });
      return res.end();
    }
    if (req.method === 'POST' && url.pathname === '/token') {
      const body = await new Promise((resolve) => {
        let d = '';
        req.on('data', (c) => { d += c; });
        req.on('end', () => resolve(d));
      });
      const params = new URLSearchParams(body);
      seen.tokenParams = Object.fromEntries(params);
      if (
        params.get('grant_type') !== 'authorization_code'
        || params.get('code') !== CODE
        || s256(params.get('code_verifier') ?? '') !== pendingCode.challenge
      ) {
        return json(400, { error: 'invalid_grant' });
      }
      seen.s256Ok = true;
      return json(200, { access_token: TOKEN, token_type: 'Bearer', expires_in: 3600 });
    }
    if (url.pathname === '/mcp') {
      const auth = req.headers.authorization ?? '';
      if (auth !== `Bearer ${TOKEN}`) {
        seen.unauthorizedMcp += 1;
        res.writeHead(401, {
          'www-authenticate': `Bearer resource_metadata="${issuer}/.well-known/oauth-protected-resource"`,
        });
        return res.end();
      }
      if (req.method === 'GET') {
        res.writeHead(405);
        return res.end();
      }
      const body = await new Promise((resolve) => {
        let d = '';
        req.on('data', (c) => { d += c; });
        req.on('end', () => resolve(d));
      });
      const msg = JSON.parse(body);
      if (msg.method === 'notifications/initialized' || msg.id === undefined) {
        seen.initializedNotify += 1;
        res.writeHead(202);
        return res.end();
      }
      if (msg.method === 'initialize') {
        seen.initialize += 1;
        return json(200, {
          jsonrpc: '2.0',
          id: msg.id,
          result: {
            protocolVersion: msg.params?.protocolVersion ?? '2025-03-26',
            capabilities: { tools: {} },
            serverInfo: { name: 'fixture-mcp', version: '0.0.0' },
          },
        });
      }
      if (msg.method === 'tools/list') {
        seen.toolsList += 1;
        if (toolsListError) {
          return json(200, { jsonrpc: '2.0', id: msg.id, error: { code: -32000, message: 'tools list broke' } });
        }
        return json(200, { jsonrpc: '2.0', id: msg.id, result: { tools: FIXTURE_TOOLS } });
      }
      if (msg.method === 'tools/call') {
        seen.toolsCall += 1;
        return json(200, { jsonrpc: '2.0', id: msg.id, error: { code: -32601, message: 'must never be called' } });
      }
      return json(200, { jsonrpc: '2.0', id: msg.id, error: { code: -32601, message: 'unknown method' } });
    }
    res.writeHead(404);
    res.end();
  });
  return { server, seen };
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const s = createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => resolve(p));
    });
  });
}

// Headless browser shim: the bundled `open` package spawns `open` (darwin) or
// `xdg-open` (linux) via PATH. Our shim captures the URL to a file so the test
// can drive the authorize redirect itself — no real GUI, no external browser.
async function makeBrowserShim(dir) {
  const capture = join(dir, 'captured-url');
  const script = '#!/bin/sh\nfor last in "$@"; do :; done\nprintf \'%s\' "$last" > "' + capture + '"\n';
  for (const name of ['open', 'xdg-open']) {
    const p = join(dir, name);
    await writeFile(p, script);
    await chmod(p, 0o755);
  }
  return capture;
}

async function waitForFile(path, ms = 30000) {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    try {
      const text = await readFile(path, 'utf8');
      if (text.trim() !== '') return text.trim();
    } catch { /* not yet */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('timed out waiting for the browser shim to capture the auth URL');
}

const tmpDirs = [];
after(async () => {
  for (const d of tmpDirs) await rm(d, { recursive: true, force: true }).catch(() => {});
});

// Drive the full loop: spawn bridge via runWalletRead, wait for the shim to
// capture the authorize URL, visit it like a browser, follow the redirect to
// the local callback, and let the token exchange + handshake complete.
async function runFixture({ toolsListError = false } = {}) {
  const { server, seen } = createFixture({ toolsListError });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const issuer = `http://127.0.0.1:${port}`;
  const mcpUrl = `${issuer}/mcp`;
  const callbackPort = await getFreePort();
  const dir = await mkdtemp(join(tmpdir(), 'diversifi-shim-'));
  tmpDirs.push(dir);
  const capture = await makeBrowserShim(dir);

  const milestones = [];
  const abort = AbortSignal.timeout(80_000);
  const run = runWalletRead({
    mode: 'discover',
    signal: abort,
    onMilestone: (m) => milestones.push(m),
    _test: {
      mcpUrl,
      callbackPort,
      // Exercises the provider-issued client ID path (same env var the
      // operator would set) — NOT hosted CIMD acceptance.
      configEnv: { TANGEM_MCP_CLIENT_ID: 'diversifi-test-client' },
      childEnv: { PATH: `${dir}:${process.env.PATH ?? ''}` },
    },
  });

  try {
    const authUrl = await waitForFile(capture);
    // "Browser" visits the authorize URL; do not follow — capture the 302.
    const authRes = await fetch(authUrl, { redirect: 'manual' });
    assert.equal(authRes.status, 302, 'authorize endpoint should redirect to the callback');
    await authRes.body?.cancel().catch(() => {});
    const location = authRes.headers.get('location');
    assert.ok(location?.startsWith(`http://localhost:${callbackPort}/oauth/callback`), `callback location: ${location}`);
    // "Browser" lands on the local callback — the bridge gets its code.
    const cbRes = await fetch(location);
    await cbRes.body?.cancel().catch(() => {});
    const receipt = await run;
    return { receipt, seen, issuer, mcpUrl, milestones };
  } finally {
    server.close();
  }
}

test('protocol: OAuth + initialize + tools/list over loopback, sanitized catalogue', { timeout: 90000 }, async () => {
  const { receipt, seen, mcpUrl, milestones } = await runFixture();

  // The full handshake happened — synthetic only.
  assert.equal(seen.unauthorizedMcp >= 1, true, 'first MCP POST must be refused');
  assert.equal(seen.authorizeParams?.response_type, 'code');
  assert.equal(seen.authorizeParams?.code_challenge_method, 'S256');
  assert.equal(seen.authorizeParams?.client_id, 'diversifi-test-client');
  assert.match(seen.authorizeParams?.redirect_uri ?? '', /^http:\/\/localhost:\d+\/oauth\/callback$/);
  assert.equal(seen.authorizeParams?.resource, mcpUrl, 'RFC 8707 resource parameter names the MCP URL');
  assert.ok(seen.authorizeParams?.state, 'state present');
  assert.equal(seen.tokenParams?.grant_type, 'authorization_code');
  assert.equal(seen.tokenParams?.resource, mcpUrl);
  assert.equal(seen.s256Ok, true, 'token exchange verified the PKCE verifier against the stored challenge');
  assert.equal(seen.initialize >= 1, true, 'initialize ran over the authenticated transport');
  assert.equal(seen.initializedNotify >= 1, true, 'initialized notification sent');
  assert.equal(seen.toolsList >= 1, true, 'tools/list ran');
  assert.equal(seen.toolsCall, 0, 'tools/call must never be sent in discovery');

  // Receipt: discovered, sanitized, honest.
  assert.equal(receipt.state, 'discovered');
  assert.equal(receipt.toolCount, 2);
  assert.equal(receipt.availableAmountValidated, false);
  assert.ok(receipt.checkedAt);
  for (const m of ['browser-opened', 'auth-code-received', 'connected', 'tools-listed']) {
    assert.ok(milestones.includes(m), `expected milestone ${m}, saw ${JSON.stringify(milestones)}`);
  }

  // Catalogue: exact shape summaries, redacted payloads.
  const tool = receipt.catalogue.tools.find((t) => t.name === 'get_balances');
  assert.ok(tool, 'catalogue must include get_balances');
  assert.deepEqual(
    tool.inputs.map((p) => `${p.path}:${p.type}${p.required ? '*' : ''}`),
    ['walletId:string', 'tokens:array', 'tokens.[].symbol:string', 'tokens.[].chain:string'],
  );
  assert.deepEqual(
    tool.outputs.map((p) => `${p.path}:${p.type}`),
    ['balances:array', 'balances.[].amount:number', 'balances.[].unit:string'],
  );
  const raw = JSON.stringify(receipt);
  for (const leak of ['SECRET-DESC', 'SECRET-ENUM', 'SECRET-CONST', 'SECRET-default', 'SECRET wallet']) {
    assert.ok(!raw.includes(leak), `receipt must not leak ${leak}`);
  }
});

test('protocol: initialize OK + tools/list RPC error -> discovery-failed, not an auth failure', { timeout: 90000 }, async () => {
  const { receipt, seen, milestones } = await runFixture({ toolsListError: true });
  assert.equal(seen.s256Ok, true, 'auth completed before the list failure');
  assert.equal(seen.initialize >= 1, true);
  assert.equal(seen.toolsList >= 1, true);
  assert.equal(receipt.state, 'discovery-failed');
  assert.equal(receipt.failedAt, 'list', 'list failure after initialize is not a pairing problem');
  assert.ok(milestones.includes('connected'));
});
