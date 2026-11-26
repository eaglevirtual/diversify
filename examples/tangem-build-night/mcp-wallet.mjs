// Real authenticated Tangem MCP read — opt-in, private, read-only.
//
// Spawns the pinned mcp-remote bridge (stdio) pointed at
// https://mcp.tangem.org/mcp, connects the official MCP SDK Client over
// stdio, lists tools, and invokes at most ONE explicitly allowlisted
// balance-read tool with no arguments. The OAuth handshake happens in the
// operator's own browser window on their device — never automated here.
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
const CONNECT_TIMEOUT_MS = 125_000;
const REQUEST_TIMEOUT_MS = 10_000;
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

async function listAllTools(client, signal) {
  const tools = [];
  const seenCursors = new Set();
  let cursor;
  for (let page = 0; page < MAX_TOOL_PAGES; page += 1) {
    const res = await withTimeout(
      client.listTools(cursor ? { cursor } : {}, { timeout: REQUEST_TIMEOUT_MS, signal }),
      REQUEST_TIMEOUT_MS + 1000,
      signal,
    );
    if (Array.isArray(res?.tools)) tools.push(...res.tools);
    const next = res?.nextCursor;
    if (typeof next !== 'string' || next === '' || seenCursors.has(next)) break;
    seenCursors.add(next);
    cursor = next;
  }
  return tools;
}

// Pure + injectable: given a connected MCP client, list tools and attempt one
// allowlisted no-argument read-only balance read. Returns only a sanitized
// receipt — never raw payloads.
export async function readWalletProof(client, { signal } = {}) {
  const checkedAt = new Date().toISOString();
  const tools = await listAllTools(client, signal);
  const toolCount = tools.length;

  const candidates = tools
    .map((t) => safeName(t?.name))
    .filter(Boolean)
    .slice(0, 24);

  const match = tools.find((t) => {
    const name = safeName(t?.name);
    return name !== null && BALANCE_READ_NAMES.has(normalizeToolName(name)) && takesNoArguments(t) && isReadOnly(t);
  });

  if (!match) {
    return { state: 'discovered', toolCount, candidates, checkedAt };
  }

// A 'read' receipt requires a genuinely meaningful, non-error response:
// non-empty content with real substance, no blank or error-like text, no
// error/status-error in structuredContent. A value of 0 is still valid.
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

  let res;
  try {
    res = await withTimeout(
      client.callTool({ name: match.name, arguments: {} }, undefined, { timeout: REQUEST_TIMEOUT_MS, signal }),
      REQUEST_TIMEOUT_MS + 1000,
      signal,
    );
  } catch {
    return { state: 'read-unconfirmed', toolCount, toolName: match.name, checkedAt };
  }

  if (!isConfirmedRead(res)) {
    return { state: 'read-unconfirmed', toolCount, toolName: match.name, checkedAt };
  }
  // 'read' = a completed read response from the named tool — it says nothing
  // about amounts, holdings, or any quote.
  return { state: 'read', toolCount, toolName: match.name, checkedAt };
}

function bridgeArgs() {
  const args = [
    PROXY,
    MCP_URL,
    CALLBACK_PORT,
    '--host', 'localhost',
    '--bind-host', '127.0.0.1',
    '--transport', 'http-only',
    '--auth-timeout', '110',
  ];
  // Operator-provided credentials ONLY (never fabricated, never borrowed):
  // a provider-issued public client_id for http://localhost:3044/oauth/callback
  // registered out of band, passed as client info JSON…
  // …or a user-owned published client metadata document URL covering the same
  // redirect URI (the auth server advertises client_id_metadata_document).
  const clientId = process.env.TANGEM_MCP_CLIENT_ID;
  const metadataUrl = process.env.TANGEM_MCP_CLIENT_METADATA_URL;
  if (clientId && metadataUrl) {
    // Mutually exclusive — fail before any spawn, never echoing values.
    throw new Error('conflicting Tangem MCP client configuration');
  }
  if (clientId) {
    args.push('--static-oauth-client-info', JSON.stringify({ client_id: clientId }));
  }
  if (metadataUrl) {
    args.push('--client-metadata-url', metadataUrl);
  }
  return args;
}

// Spawns the bridge, connects, reads, tears everything down. `signal` aborts
// a slow connect; the bridge child is always closed with the transport.
export async function runWalletRead({ signal } = {}) {
  // Fresh private config dir per run — never the shared ~/.mcp-auth cache.
  const configDir = await mkdtemp(join(tmpdir(), 'diversifi-tangem-'));
  let transport;
  let client;
  try {
    transport = new StdioClientTransport({
      command: process.execPath,
      args: bridgeArgs(),
      env: {
        PATH: process.env.PATH ?? '',
        HOME: process.env.HOME ?? tmpdir(),
        LANG: process.env.LANG ?? 'en_US.UTF-8',
        MCP_REMOTE_CONFIG_DIR: configDir,
      },
      stderr: 'pipe',
    });
    // Drain bridge stderr so the child never blocks; contents are not logged.
    transport.stderr?.resume();
    transport.stderr?.on('data', () => {});

    client = new Client(
      { name: 'diversifi-tangem-rehearsal', version: '0.0.0' },
      { capabilities: {} },
    );
    await withTimeout(client.connect(transport, { timeout: CONNECT_TIMEOUT_MS, signal }), CONNECT_TIMEOUT_MS, signal);
    return await readWalletProof(client, { signal });
  } catch {
    return { state: 'connect-failed', checkedAt: new Date().toISOString() };
  } finally {
    try { await client?.close(); } catch { /* noop */ }
    try { await transport?.close(); } catch { /* noop */ }
    // Only artifacts this run created: the whole private dir is ours.
    await rm(configDir, { recursive: true, force: true }).catch(() => {});
  }
}
