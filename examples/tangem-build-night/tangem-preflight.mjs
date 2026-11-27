// Private operator CLI — NOT a public API, nothing is served.
//
// `npm run tangem:preflight` — checks whether the OAuth client identity for
// the private Tangem wallet read is ready, BEFORE any pairing attempt:
//   • TANGEM_MCP_CLIENT_ID set            -> configured via provider-issued
//     public client ID (we cannot verify acceptance — only the provider can)
//   • TANGEM_MCP_CLIENT_METADATA_URL set  -> fetches and validates the CIMD
//   • neither set                         -> validates the default DiversiFi
//     CIMD at https://diversifi.persidian.com/.well-known/diversifi-mcp-client.json
//     (the JSON ships in this repo at apps/web/public/.well-known/ and must
//     be published at exactly that URL first)
//
// 'configured' means the document is well-formed — never that the auth
// server accepted it. No pairing, no spawn, no network beyond the one GET.

import {
  CALLBACK_URI,
  DEFAULT_CLIENT_METADATA_URL,
  preflightClientMetadata,
  resolveClientConfig,
} from './mcp-wallet.mjs';

const config = resolveClientConfig({ useDefault: true });

if (config.kind === 'conflict') {
  console.log('Tangem client config: CONFLICT');
  console.log('  TANGEM_MCP_CLIENT_ID and TANGEM_MCP_CLIENT_METADATA_URL are both set.');
  console.log('  They are mutually exclusive — unset one and re-run.');
  process.exit(1);
}

if (config.kind === 'invalid') {
  console.log('Tangem client config: INVALID');
  console.log('  TANGEM_MCP_CLIENT_METADATA_URL must be an HTTPS URL with a path.');
  process.exit(1);
}

if (config.kind === 'client-id') {
  console.log('Tangem client config: CONFIGURED (provider client ID)');
  console.log(`  Using TANGEM_MCP_CLIENT_ID for redirect ${CALLBACK_URI}.`);
  console.log('  The ID is configured — only Tangem’s auth server can confirm acceptance.');
  process.exit(0);
}

const url = config.metadataUrl;
const usingDefault = url === DEFAULT_CLIENT_METADATA_URL;
console.log(`Tangem client config: checking ${usingDefault ? 'default CIMD' : 'CIMD'}`);
console.log(`  ${url}`);

const pf = await preflightClientMetadata(url);
switch (pf.state) {
  case 'configured':
    console.log('  CONFIGURED — the document validates: client_id matches the URL,');
    console.log(`  ${CALLBACK_URI} is a registered redirect, public client (auth method none).`);
    console.log('  This is well-formedness, not provider acceptance.');
    break;
  case 'not-found':
    console.log('  NOT FOUND (404) — the metadata document is not published there yet.');
    if (usingDefault) {
      console.log('  Publish apps/web/public/.well-known/diversifi-mcp-client.json at exactly');
      console.log(`  ${DEFAULT_CLIENT_METADATA_URL} — or set TANGEM_MCP_CLIENT_ID /`);
      console.log('  TANGEM_MCP_CLIENT_METADATA_URL to a provider-issued alternative.');
    }
    break;
  case 'invalid':
    console.log('  INVALID — the document is missing required fields or is not JSON.');
    console.log('  Required: client_id equal to its own URL, redirect_uris containing');
    console.log(`  ${CALLBACK_URI}, token_endpoint_auth_method "none", a client_name.`);
    break;
  default:
    console.log('  UNREACHABLE — HTTPS GET failed or timed out (no redirects followed).');
    break;
}
process.exit(pf.state === 'configured' ? 0 : 1);
