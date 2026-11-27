// Real authenticated Tangem MCP read — opt-in, private, read-only.
//
// Spawns the pinned mcp-remote bridge (stdio) pointed at
// https://mcp.tangem.org/mcp, connects the official MCP SDK Client over
// stdio, lists tools, and in 'read' mode invokes at most ONE explicitly
// allowlisted balance-read tool with no arguments. The OAuth handshake
// happens in the operator's own browser window on their device — never
// automated here.
//
// Nothing raw is returned or logged: no balances, addresses, tool
// descriptions, exception bodies, or URLs leave this module.

import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const require = createRequire(import.meta.url);
const PROXY = require.resolve('mcp-remote/dist/proxy.js');

const MCP_URL = 'https://mcp.tangem.org/mcp';
const CALLBACK_PORT = '3044';
export const CALLBACK_URI = `http://localhost:${CALLBACK_PORT}/oauth/callback`;
// The operator-owned client metadata document this repo ships as a static
// asset (apps/web/public/.well-known/diversifi-mcp-client.json). It is only
// useful once published at exactly this URL — preflight verifies that.
export const DEFAULT_CLIENT_METADATA_URL =
  'https://diversifi.persidian.com/.well-known/diversifi-mcp-client.json';
const CONNECT_TIMEOUT_MS = 125_000;
const REQUEST_TIMEOUT_MS = 10_000;
const PREFLIGHT_TIMEOUT_MS = 8_000;
const MAX_TOOL_PAGES = 8;

// Exact, explicit balance-read names only — snake_case plus their camelCase
// equivalents via normalization. No fuzzy matching, no tool writes.
const BALANCE_READ_NAMES = new Set([
  'get_balances',
  'get_balance',
  'get_wallet_balance',
  'get_wallet_balances',
  'list_balances',
  'get_portfolio_balances',
]);

const SAFE_NAME = /^[a-zA-Z0-9_.-]{1,80}$/;
const SAFE_PROP = /^[a-zA-Z_][a-zA-Z0-9_.$-]{0,80}$/;
const PRIMITIVE_TYPES = new Set(['string', 'number', 'integer', 'boolean', 'null', 'array', 'object']);

// Bounded catalogue limits — discovery output is a map, not a dump.
const MAX_CATALOGUE_TOOLS = 24;
const MAX_CATALOGUE_PROPS = 24;
const MAX_CATALOGUE_DEPTH = 4;

function normalizeToolName(name) {
  return name.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
}

function safeName(name) {
  return typeof name === 'string' && SAFE_NAME.test(name) ? name : null;
}

// Conservative: only a plain object schema that provably needs nothing.
// Combinators, references, minimums, and malformed `required` all disqualify.
function takesNoArguments(tool) {
  const s = tool?.inputSchema;
  if (!s || s.type !== 'object') return false;
  if ('$ref' in s || 'allOf' in s || 'oneOf' in s || 'anyOf' in s || 'not' in s) return false;
  if (typeof s.minProperties === 'number' && s.minProperties > 0) return false;
  if (s.required !== undefined && (!Array.isArray(s.required) || s.required.length !== 0)) return false;
  return true;
}

function isReadOnly(tool) {
  const a = tool?.annotations ?? {};
  return a.destructiveHint !== true && a.readOnlyHint !== false;
}

async function withTimeout(promise, ms, signal) {
  let timer;
  let onAbort;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('timeout')), ms);
  });
  const aborted = signal
    ? new Promise((_, reject) => {
        onAbort = () => reject(new Error('aborted'));
        if (signal.aborted) reject(new Error('aborted'));
        else signal.addEventListener('abort', onAbort, { once: true });
      })
    : null;
  try {
    return await Promise.race(aborted ? [promise, timeout, aborted] : [promise, timeout]);
  } finally {
    clearTimeout(timer);
    if (signal && onAbort) signal.removeEventListener('abort', onAbort);
  }
}

// Pages tools/list with a cursor cycle guard. Returns { tools, partial } —
// partial ONLY when a repeated cursor or the page cap cut the listing short;
// a complete multi-page walk is not partial.
async function listAllTools(client, signal) {
  const tools = [];
  const seenCursors = new Set();
  let cursor;
  let partial = false;
  for (let page = 0; page < MAX_TOOL_PAGES; page += 1) {
    const res = await withTimeout(
      client.listTools(cursor ? { cursor } : {}, { timeout: REQUEST_TIMEOUT_MS, signal }),
      REQUEST_TIMEOUT_MS + 1000,
      signal,
    );
    if (Array.isArray(res?.tools)) tools.push(...res.tools);
    const next = res?.nextCursor;
    if (typeof next !== 'string' || next === '') break;
    if (seenCursors.has(next)) { partial = true; break; }
    seenCursors.add(next);
    if (page + 1 >= MAX_TOOL_PAGES) { partial = true; break; }
    cursor = next;
  }
  return { tools, partial };
}

// Sanitized schema summary: identifier-safe names, primitive types, required
// flags, nested paths to a bounded depth. Descriptions, defaults, examples,
// enums, consts, URLs, and any non-primitive keywords never leave this fn.
// Unclassifiable shapes ($ref, unions, combinators, unknown types) are
// labelled 'unknown' — never silently coerced to 'object'. `state.truncated`
// is set whenever information was dropped: unsafe names, bound hits, unknown
// shapes, or children left below the depth cap.
function summarizeSchema(schema, { prefix = '', depth = 0, required = [] } = {}, state = null) {
  const st = state ?? { out: [], truncated: false };
  const out = st.out;
  if (!schema || typeof schema !== 'object') return st;
  if (out.length >= MAX_CATALOGUE_PROPS) { st.truncated = true; return st; }
  if ('$ref' in schema || 'allOf' in schema || 'oneOf' in schema || 'anyOf' in schema || 'not' in schema) {
    st.truncated = true;
    return st;
  }
  const requiredSet = new Set(Array.isArray(required) ? required.filter((r) => typeof r === 'string') : []);
  const props = schema.properties && typeof schema.properties === 'object' ? schema.properties : null;
  if (props) {
    for (const [rawName, sub] of Object.entries(props)) {
      if (out.length >= MAX_CATALOGUE_PROPS) { st.truncated = true; break; }
      const name = typeof rawName === 'string' && SAFE_PROP.test(rawName) ? rawName : null;
      if (name === null) { st.truncated = true; continue; }
      const path = prefix ? `${prefix}.${name}` : name;
      const type = typeof sub?.type === 'string' && PRIMITIVE_TYPES.has(sub.type) ? sub.type : 'unknown';
      if (type === 'unknown') st.truncated = true;
      out.push({ path, type, required: requiredSet.has(name) });
      const hasChildren =
        (type === 'object' && sub?.properties && typeof sub.properties === 'object')
        || (type === 'array' && sub?.items && typeof sub.items === 'object');
      if (hasChildren) {
        if (depth + 1 < MAX_CATALOGUE_DEPTH) {
          if (type === 'object') {
            summarizeSchema(sub, { prefix: path, depth: depth + 1, required: sub.required }, st);
          } else {
            summarizeSchema(sub.items, { prefix: `${path}.[]`, depth: depth + 1, required: sub.items.required }, st);
          }
        } else {
          st.truncated = true; // children remain below the depth cap
        }
      }
    }
  }
  return st;
}

// Bounded, sanitized tool catalogue for the discover CLI: names + primitive
// field shapes only. Never asserts that any field is a balance, chain, or
// spendable amount — the operator reads the map and decides.
export function summarizeTools(tools) {
  const list = Array.isArray(tools) ? tools : [];
  const out = [];
  let truncated = list.length > MAX_CATALOGUE_TOOLS;
  for (const tool of list.slice(0, MAX_CATALOGUE_TOOLS)) {
    const name = safeName(tool?.name);
    if (name === null) { truncated = true; continue; }
    const inSt = summarizeSchema(tool?.inputSchema ?? {}, { required: tool?.inputSchema?.required });
    const outSt = summarizeSchema(tool?.outputSchema ?? {}, { required: tool?.outputSchema?.required });
    if (inSt.truncated || outSt.truncated) truncated = true;
    out.push({ name, inputs: inSt.out, outputs: outSt.out });
  }
  return { tools: out, truncated };
}

// 'read' means the named tool returned a non-error, meaningful response — it
// says nothing about amounts, holdings, or quotes. Blank, error-like, and
// error-structured payloads stay unconfirmed. A value of 0 is still valid.
function isConfirmedRead(res) {
  if (!res || res.isError === true) return false;
  const sc = res.structuredContent;
  if (sc && typeof sc === 'object' && (sc.error !== undefined || sc.status === 'error' || sc.status === 'failed')) {
    return false;
  }
  const content = res.content;
  if (!Array.isArray(content) || content.length === 0) {
    return sc !== null && typeof sc === 'object';
  }
  let meaningful = false;
  for (const part of content) {
    if (part?.type === 'text' && typeof part.text === 'string') {
      const t = part.text.trim();
      if (t === '') return false;
      if (/\b(error|failed|failure|denied|unauthorized|forbidden|invalid|exception)\b/i.test(t)) return false;
      if (/"?(error|status)"?\s*:\s*"?(error|fail|denied|unauthor)/i.test(t)) return false;
      meaningful = true;
    } else if (part && typeof part === 'object') {
      meaningful = true;
    }
  }
  return meaningful;
}

// Pure + injectable: given a connected MCP client, list tools and — in 'read'
// mode only — attempt one allowlisted no-argument read-only balance read.
// 'discover' mode lists and summarizes but NEVER calls a tool.
// Returns only a sanitized receipt — never raw payloads. checkedAt is taken
// when the operation completes, not before it starts.
export async function readWalletProof(client, { signal, mode = 'read', onMilestone = () => {} } = {}) {
  const { tools, partial } = await listAllTools(client, signal);
  onMilestone('tools-listed');
  const toolCount = tools.length;

  const candidates = tools
    .map((t) => safeName(t?.name))
    .filter(Boolean)
    .slice(0, 24);

  const catalogue = summarizeTools(tools);
  if (partial) catalogue.truncated = true;

  const match = tools.find((t) => {
    const name = safeName(t?.name);
    return name !== null && BALANCE_READ_NAMES.has(normalizeToolName(name)) && takesNoArguments(t) && isReadOnly(t);
  });

  if (mode === 'discover' || !match) {
    return {
      state: 'discovered',
      toolCount,
      candidates,
      catalogue,
      listingPartial: partial,
      availableAmountValidated: false,
      checkedAt: new Date().toISOString(),
    };
  }

  let res;
  try {
    res = await withTimeout(
      client.callTool({ name: match.name, arguments: {} }, undefined, { timeout: REQUEST_TIMEOUT_MS, signal }),
      REQUEST_TIMEOUT_MS + 1000,
      signal,
    );
  } catch {
    return { state: 'read-unconfirmed', failedAt: 'read', toolCount, toolName: match.name, availableAmountValidated: false, checkedAt: new Date().toISOString() };
  }

  if (!isConfirmedRead(res)) {
    return { state: 'read-unconfirmed', failedAt: 'read', toolCount, toolName: match.name, availableAmountValidated: false, checkedAt: new Date().toISOString() };
  }
  // 'read' = a completed read response from the named tool. It is NOT proof
  // of spendable dollars, positive holdings, or a current quote.
  onMilestone('tool-answered');
  return { state: 'read', toolCount, toolName: match.name, availableAmountValidated: false, checkedAt: new Date().toISOString() };
}

// --- OAuth client configuration -------------------------------------------

// Operator env vars only — never fabricated or borrowed client identity.
// TANGEM_MCP_CLIENT_ID: provider-issued public client id registered for
//   http://localhost:3044/oauth/callback (passed as --static-oauth-client-info)
// TANGEM_MCP_CLIENT_METADATA_URL: HTTPS URL of an operator-published client
//   metadata document whose client_id IS that URL (CIMD auth).
// The two are mutually exclusive. useDefault adds the shipped DiversiFi CIMD
// URL when neither env is set — the discover CLI and local read share that default.
export function resolveClientConfig({ env = process.env, useDefault = false } = {}) {
  const clientId = typeof env.TANGEM_MCP_CLIENT_ID === 'string' && env.TANGEM_MCP_CLIENT_ID.trim() !== ''
    ? env.TANGEM_MCP_CLIENT_ID.trim()
    : null;
  const metadataUrl = typeof env.TANGEM_MCP_CLIENT_METADATA_URL === 'string' && env.TANGEM_MCP_CLIENT_METADATA_URL.trim() !== ''
    ? env.TANGEM_MCP_CLIENT_METADATA_URL.trim()
    : null;
  if (clientId && metadataUrl) {
    return { kind: 'conflict' };
  }
  if (clientId) return { kind: 'client-id', clientId };
  if (metadataUrl) {
    if (!isClientMetadataUrl(metadataUrl)) return { kind: 'invalid' };
    return { kind: 'metadata-url', metadataUrl };
  }
  if (useDefault) return { kind: 'metadata-url', metadataUrl: DEFAULT_CLIENT_METADATA_URL };
  return { kind: 'none' };
}

// CIMD URLs must be clean HTTPS with a path — no credentials, query, or
// fragment (the URL is printed to the operator and sent to the auth server;
// query/hash strings are not legitimate metadata-document addresses).
function isClientMetadataUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === 'https:'
      && u.pathname.length > 1
      && !u.username && !u.password
      && !u.search && !u.hash;
  } catch {
    return false;
  }
}

// Preflight a client metadata document BEFORE spawning anything: HTTPS GET,
// bounded timeout, no redirects, no credentials. Deterministic states:
// 'configured' | 'not-found' | 'invalid' | 'unreachable'. 'configured' means
// the document is well-formed — NOT that the provider accepted it.
export async function preflightClientMetadata(metadataUrl, { fetchImpl = fetch } = {}) {
  if (!isClientMetadataUrl(metadataUrl)) return { state: 'invalid' };
  let res;
  try {
    res = await fetchImpl(metadataUrl, {
      method: 'GET',
      redirect: 'error',
      signal: AbortSignal.timeout(PREFLIGHT_TIMEOUT_MS),
      headers: { accept: 'application/json' },
    });
  } catch {
    return { state: 'unreachable' };
  }
  try {
    if (res.status === 404) return { state: 'not-found' };
    if (!res.ok) return { state: 'invalid' };
    // Exact media-type token match; optional `;` parameters are allowed.
    const media = (res.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
    if (media !== 'application/json' && media !== 'application/oauth-client-metadata+json') {
      return { state: 'invalid' };
    }
    let doc;
    try {
      doc = await res.json();
    } catch {
      return { state: 'invalid' };
    }
    const ok = doc
      && doc.client_id === metadataUrl
      && Array.isArray(doc.redirect_uris)
      && doc.redirect_uris.includes(CALLBACK_URI)
      && doc.token_endpoint_auth_method === 'none'
      && typeof doc.client_name === 'string'
      && doc.client_name.trim() !== '';
    if (!ok) return { state: 'invalid' };
    // Do not propagate remote field values — only the state is returned.
    return { state: 'configured' };
  } finally {
    await res.body?.cancel().catch(() => {});
  }
}

// --- Bridge stderr milestones ----------------------------------------------
//
// The pinned bridge logs `[<pid>] <message>` lines on stderr. We forward only
// exact allowlisted messages as sanitized milestones — the rest is drained
// and discarded. A bounded partial-line buffer splits markers arriving in
// pieces; oversized partials are dropped, never stored or logged.

export const BRIDGE_MILESTONES = {
  'Browser opened automatically.': 'browser-opened',
  'Could not open a browser automatically. Please copy and paste the URL above into your browser.': 'browser-manual',
  'Auth code received, resolving promise': 'auth-code-received',
};

const MAX_PARTIAL_LINE = 1024;

export function createMilestoneParser(onMilestone = () => {}) {
  let carry = '';
  let pinnedPid = null;
  let skippingLine = false; // an oversized line is discarded through its newline, across chunks
  return {
    // Feed raw stderr chunks. Only whole `[pid] message` lines are examined.
    write(chunk) {
      carry += typeof chunk === 'string' ? chunk : chunk.toString('utf8');
      for (;;) {
        const idx = carry.indexOf('\n');
        if (skippingLine) {
          if (idx === -1) { carry = ''; return; }
          carry = carry.slice(idx + 1);
          skippingLine = false;
          continue;
        }
        if (idx === -1) {
          if (carry.length > MAX_PARTIAL_LINE) { carry = ''; skippingLine = true; }
          return;
        }
        const line = carry.slice(0, idx);
        carry = carry.slice(idx + 1);
        if (line.length > MAX_PARTIAL_LINE) continue;
        const m = /^\[(\d+)\] (.*)$/.exec(line);
        if (!m) continue;
        if (pinnedPid === null) pinnedPid = m[1];
        if (m[1] !== pinnedPid) continue;
        // Own-property lookup only — never consult Object.prototype keys.
        if (Object.hasOwn(BRIDGE_MILESTONES, m[2])) onMilestone(BRIDGE_MILESTONES[m[2]]);
      }
    },
    flush() { carry = ''; skippingLine = false; },
  };
}

// --- Bridge spawn + run ----------------------------------------------------

function bridgeArgs(config, test) {
  const args = [
    PROXY,
    test?.mcpUrl ?? MCP_URL,
    String(test?.callbackPort ?? CALLBACK_PORT),
    '--host', 'localhost',
    '--bind-host', '127.0.0.1',
    '--transport', 'http-only',
    '--auth-timeout', '110',
  ];
  if (config.kind === 'client-id') {
    args.push('--static-oauth-client-info', JSON.stringify({ client_id: config.clientId }));
  } else if (config.kind === 'metadata-url') {
    args.push('--client-metadata-url', config.metadataUrl);
  }
  // Test-only extra flags (e.g. --static-oauth-client-info for the loopback
  // fixture). Never user-configurable — internal seam for protocol.test.mjs.
  if (Array.isArray(test?.extraArgs)) args.push(...test.extraArgs);
  return args;
}

// Spawns the bridge, connects, inspects, tears everything down.
//   mode 'read'     — list + at most one allowlisted balance read
//   mode 'discover' — list + sanitized catalogue, tools/call never sent
// onMilestone receives sanitized progress names only. `signal` aborts a slow
// connect; the bridge child is always closed with the transport.
// failedAt is a controlled enum: 'preflight' (config/metadata invalid before
// spawn), 'connect' (pairing/initialize never finished), 'list' (tools/list
// failed AFTER initialize — not an auth problem), 'read' (callTool failed).
export async function runWalletRead({ signal, mode = 'read', onMilestone = () => {}, useDefaultMetadata = true, _test } = {}) {
  const milestones = [];
  const mark = (m) => { milestones.push(m); onMilestone(m); };
  const receipt = (extra) => ({
    availableAmountValidated: false,
    // Frozen snapshot — the live array keeps growing after this return.
    milestones: Object.freeze([...milestones]),
    checkedAt: new Date().toISOString(),
    ...extra,
  });

  // Same stable default as tangem:preflight — an explicitly configured
  // alternative (env) always wins; 'none' cannot spawn at all.
  const config = resolveClientConfig({ env: _test?.configEnv ?? process.env, useDefault: useDefaultMetadata });
  if (config.kind === 'conflict' || config.kind === 'invalid' || config.kind === 'none') {
    return receipt({ state: 'config-failed', failedAt: 'preflight', reason: config.kind });
  }
  if (config.kind === 'metadata-url') {
    mark('preflight');
    const pf = await preflightClientMetadata(config.metadataUrl, { fetchImpl: _test?.fetchImpl ?? fetch });
    if (pf.state !== 'configured') {
      return receipt({ state: 'config-failed', failedAt: 'preflight', reason: pf.state });
    }
    mark('metadata-configured');
  }

  // Fresh private config dir per run — never the shared ~/.mcp-auth cache.
  const configDir = await mkdtemp(join(tmpdir(), 'diversifi-tangem-'));
  let transport;
  let client;
  try {
    const env = {
      PATH: process.env.PATH ?? '',
      HOME: process.env.HOME ?? tmpdir(),
      LANG: process.env.LANG ?? 'en_US.UTF-8',
      MCP_REMOTE_CONFIG_DIR: configDir,
      // Test-only env overlay (e.g. PATH-prefixed `open` shim). Internal seam
      // for protocol.test.mjs — not reachable from server env or CLI flags.
      ...(_test?.childEnv ?? {}),
    };
    transport = new StdioClientTransport({
      command: process.execPath,
      args: bridgeArgs(config, _test),
      env,
      stderr: 'pipe',
    });
    // Parse stderr for allowlisted milestones; everything else is drained
    // and discarded — raw bridge output is never stored or logged.
    const parser = createMilestoneParser(mark);
    transport.stderr?.on('data', (chunk) => parser.write(chunk));

    client = new Client(
      { name: 'diversifi-tangem-rehearsal', version: '0.0.0' },
      { capabilities: {} },
    );
    try {
      await withTimeout(client.connect(transport, { timeout: CONNECT_TIMEOUT_MS, signal }), CONNECT_TIMEOUT_MS, signal);
    } catch {
      return receipt({ state: 'connect-failed', failedAt: 'connect' });
    }
    mark('connected'); // initialize/initialized completed — auth is done
    let result;
    try {
      // Emits 'tools-listed' after listing and 'tool-answered' only on a
      // confirmed read — milestones are forwarded as they happen.
      result = await readWalletProof(client, { signal, mode, onMilestone: mark });
    } catch {
      // tools/list (or the page walk) failed after a successful initialize —
      // this is NOT a pairing/auth failure.
      return receipt({ state: 'discovery-failed', failedAt: 'list' });
    }
    return { ...result, milestones: Object.freeze([...milestones]), availableAmountValidated: false };
  } finally {
    try { await client?.close(); } catch { /* noop */ }
    try { await transport?.close(); } catch { /* noop */ }
    // Only artifacts this run created: the whole private dir is ours.
    await rm(configDir, { recursive: true, force: true }).catch(() => {});
  }
}
