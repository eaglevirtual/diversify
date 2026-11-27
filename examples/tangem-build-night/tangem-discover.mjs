// Private operator CLI — NOT a public API, nothing is served.
//
// `npm run tangem:discover` — runs the real OAuth pairing + MCP handshake on
// THIS machine, off projector, then prints a sanitized tool catalogue:
// identifier-safe names, primitive field shapes, required flags — never
// descriptions, defaults, enums, raw responses, balances, or addresses.
// tools/call is NEVER sent in discovery mode.
//
// Use it to bind the REAL schema after an optional live run: compare the
// printed names/shapes with what a read would need — nothing here asserts a
// field is a balance, a chain, or a spendable amount.
//
// Requires a configured client identity — run `npm run tangem:preflight`
// first. Waits for explicit human consent before opening the pairing window.

import { createInterface } from 'node:readline';
import { runWalletRead } from './mcp-wallet.mjs';

const MILESTONE_LINES = {
  preflight: 'Checking the client metadata document…',
  'metadata-configured': 'Client metadata document validates.',
  'browser-opened': 'Pairing window opened in your browser — approve or decline it there.',
  'browser-manual': 'Could not open a browser here; the bridge printed a URL (not echoed).',
  'auth-code-received': 'Authorization code arrived at the local callback — completing sign-in.',
  connected: 'MCP handshake completed — sign-in finished, tools/list next.',
  'tools-listed': 'Tools listed — sanitized catalogue below.',
  'tool-answered': 'A read tool answered (read mode only).',
};

console.log('DiversiFi × Tangem — private tool discovery (read-only).');
console.log('This opens Tangem pairing in YOUR browser on THIS machine.');
console.log('Only tools/list is requested — no balance read, no tools/call,');
console.log('no signing request. Raw data never leaves this process.');
console.log('');

const rl = createInterface({ input: process.stdin, output: process.stdout });
const answer = await new Promise((resolve) => {
  rl.question('Press Enter to pair and discover, or Ctrl+C to cancel: ', resolve);
});
rl.close();
if (answer !== '') {
  console.log('Cancelled — nothing was sent.');
  process.exit(0);
}

// Ctrl+C / kill after consent: abort the run so the bridge child, transport,
// and this run's private auth dir are all torn down in the runner's finally.
const cancel = new AbortController();
const onSignal = () => cancel.abort();
process.on('SIGINT', onSignal);
process.on('SIGTERM', onSignal);

let receipt;
try {
  receipt = await runWalletRead({
    mode: 'discover',
    signal: cancel.signal,
    onMilestone: (m) => {
      const line = MILESTONE_LINES[m];
      if (line) console.log(`  · ${line}`);
    },
  });
} catch {
  receipt = { state: 'unavailable' };
} finally {
  process.off('SIGINT', onSignal);
  process.off('SIGTERM', onSignal);
}
if (cancel.signal.aborted) {
  console.log('Cancelled — the bridge child and this run’s private auth dir were torn down.');
  process.exit(1);
}

console.log('');
switch (receipt.state) {
  case 'discovered': {
    const c = receipt.catalogue ?? { tools: [], truncated: false };
    console.log(`Discovered ${receipt.toolCount} tool(s) at ${receipt.checkedAt}:`);
    for (const tool of c.tools) {
      console.log(`  ${tool.name}`);
      for (const p of tool.inputs) {
        console.log(`    in  ${p.path}: ${p.type}${p.required ? ' (required)' : ''}`);
      }
      for (const p of tool.outputs) {
        console.log(`    out ${p.path}: ${p.type}${p.required ? ' (required)' : ''}`);
      }
    }
    if (c.truncated) console.log('  … catalogue truncated — bounds reached, listing may be partial.');
    console.log('No field above is asserted to be a balance or a spendable amount.');
    break;
  }
  case 'config-failed':
    console.log(`Configuration failed before anything ran (${receipt.reason}).`);
    console.log('Run npm run tangem:preflight for the specific fix, then retry.');
    break;
  case 'connect-failed':
    console.log('Pairing/handshake did not complete — no tools were listed.');
    console.log('Cancel in the auth window if it is still open; check client config,');
    console.log('then retry with a fresh pairing.');
    break;
  case 'discovery-failed':
    console.log('Sign-in and connect completed, but tools/list failed. That does');
    console.log('not prove the grant was fine — the grant may not permit listing, or');
    console.log('the connection dropped. No read was attempted; do not re-pair');
    console.log('blindly — check the grant scope first.');
    break;
  default:
    console.log(`Discovery unavailable (${receipt.state ?? 'unknown'}) — nothing was read.`);
    break;
}
process.exit(receipt.state === 'discovered' ? 0 : 1);
