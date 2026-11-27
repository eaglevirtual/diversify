# Tangem Build Night — invoice-coverage rehearsal (Thu 26 Nov 2026, Encode Hub London)

> Working doc for the Tangem workshop, demos at **20:00**.
>
> **Approved scope — this is a local workshop distribution experiment for
> existing Tangem holders, not a roadmap item, partnership play, or fee
> product.** One narrow question: does a holder find a *rule-before-request*
> review useful enough to want it next cycle? Everything else is staging.

## Modes at a glance

| Mode | Network | Enabled by | What it can do |
|---|---|---|---|
| **Default demo** | none | — | The four-beat story on fixed illustrative numbers; every submit ends at **"No transaction requested"**. No pairing, QR scan, wallet read, boundary check, signing request, or balance display. |
| **Page flag: boundary diagnostic** | public GET only | `TANGEM_LIVE_CHECK=1` | `GET /tangem-boundary` — anonymous check that Tangem's MCP requires sign-in. A diagnostic, not an MCP connection. |
| **Page flag: private wallet read** | OAuth pairing + `tools/list` + at most one allowlisted read | `TANGEM_LIVE_READ=1` **and** a configured client identity | `POST /tangem-wallet-read` — opt-in per click, sanitized receipt, no amounts. |
| **Operator CLI: preflight** | at most one HTTPS GET | none — independent of page flags | `npm run tangem:preflight` — validates the client identity config; no pairing, no spawn. |
| **Operator CLI: discovery** | OAuth pairing + `tools/list` | explicit Enter in a private terminal — independent of page flags | `npm run tangem:discover` — prints a sanitized tool catalogue; never `tools/call`. |

**Before attempting authenticated discovery:** from `examples/tangem-build-night/` run
`npm run tangem:preflight && npm run tangem:discover`. A non-zero preflight
exit means **do not attempt pairing** — the client identity is not ready.
`configured` via `TANGEM_MCP_CLIENT_ID` means *configured*, not *accepted* —
only the auth server can confirm. Discovery and the wallet read are not
wallet signing or transaction requests; a web quote/swap/signature remains
behind the separate future gates below. Dated evidence for what has and has
not been verified is in the
[roadmap log](./history/roadmap-log.md#tangem-build-night-private-tool-discovery-2026-11-27).

## The scenario (the whole story)

A Tangem holder has one supplier invoice due in USD: **$1,000**. They have
already earmarked **$650** (illustrative USD valuations) toward it, leaving a
**$350 gap**, and they have **$200 available to convert** at an assumed pre-fee
value. The holder picks a **rule** first — the maximum dollars worth
converting this cycle ($0 / $50 / $100 / $250) — and only then presses
review. The computation is one line of arithmetic: the proposal is always
**min(gap, cap, available)** in integer cents, the binding bound is named,
and the displayed residual gap is hypothetical, before fees. Every submit
ends at **"No transaction requested"**.

Every element is deliberate:

- **Rule before proposal.** The human writes the bound before the software
  computes anything. The review can never exceed the rule.
- **Why the amount is below the gap.** The gap is $350 but available funds are
  $200 — the review amount can never fill the invoice. This keeps the page
  honest: it is a partial-coverage tool, not a promise the bill gets paid.
- **No retrospective loss claim.** Nothing says "your money lost N%" — there is
  no historical price data in this slice and inventing one would be a
  fabrication. The case for acting is the invoice, not a narrative about the
  past.
- **The user can refuse.** Cap $0 is a first-class option ("convert nothing
  this cycle") and it renders a real result, not an error.
- **No transfer substitute.** There is no fallback where a transfer or a
  different action stands in for the review. The one action is never
  executable in this build.

## The control boundary (the demo's one argument)

Four lanes, each owned by a different authority:

| Lane | Owner | Tonight |
|---|---|---|
| Deterministic sizing | Code — `reviewInvoiceCoverage` in `packages/shared/src/services/fx-drag/invoice-coverage-rehearsal.mjs` (integer cents, no prediction, no rates) | Live in the local page |
| Phone terms (pairing, card tap, per-request approval) | Tangem app + card | **Not wired** — described only |
| Human authority | The holder, via the cap rule and (later) the card tap | Live as the cap form |
| Confirmed settlement vs decision evidence | Chain/explorer for settlement; the review record for the decision | **Not wired** — the page renders no receipts and no fake proofs |

The line to say out loud: *sizing is deterministic and boring; authority stays
with the human and the card; settlement proof and decision evidence are
different things and we never blur them.*

## What is rehearsal vs cached/recorded vs live

- **Rehearsal (tonight):** local server, fixed illustrative numbers, no
  wallet, no quote, no request, no Tangem network call. Honest label on the
  page: "Offline rehearsal · No Tangem connection".
- **Cached/recorded (fallback only):** if the room's machine can't run Node,
  play the pre-recorded capture of the same local flow and say so — never
  present a recording as live output.
- **Live (conditional, gated):** a real-wallet rehearsal or live demo is a
  possible later step, but only with separate approval and only after every
  gate below is met — otherwise stop.

## Demo script (~90 seconds, four presenter-controlled beats)

The progress rail reads **Shop / Wallet / Guardian / Your card**.

1. **Shop (15s).** "You sell in pounds. Your beans cost dollars. Friday's
   beans cost $1,000. You've set aside $650. How much can you convert
   without spending the cash you need to open tomorrow?" Point at the card
   in the art: *your wallet — not used to buy coffee.* Press **Check the
   shop's wallet**.
2. **Wallet (25s).** "What's in the wallet?" The slip is **READ ONLY** and
   labelled example: *$200 — example reserve available to convert.* Say the
   boundary plainly: "Tonight we are not connecting to Tangem. This is a
   fixed example input, so you can inspect the rule without exposing a wallet
   or depending on the room's wifi." The only forward action is **Use example
   wallet · $200**. The page states that no pairing, QR scan, wallet read, or
   signing request is part of the rehearsal.
3. **Guardian (30s).** "What is the most I should convert?" One instrument,
   three inputs: *Invoice gap $350 · Your limit · Example wallet $200.* Pick
   a limit, press **Review my rule**: "Guardian proposes $200 — only $200 is
   available; $150 would still be uncovered before fees" (or "Your $100
   limit stops the proposal here"). The smallest input is labelled **Sets
   the amount**. Try $0: **No conversion. Your rule allows $0.** Press
   **See who signs**.
4. **Your card (20s).** "The Guardian can propose. Only you can sign."
   Review on phone, sign with card — **physically lift a Tangem card and
   pause**. If the rule was $0: "nothing should be signed." **Replay the
   story** resets everything. In offline mode there is no diagnostic or
   connection panel — the closing label is explicit that no Tangem connection
   was attempted.

In the default demo there is no consent surface because there is nothing to
consent to: the wallet-read and boundary routes return **404**, the controls
are not rendered, and the $200 example is the only wallet input. No
spendable-amount schema exists anywhere in the slice.

If asked "did it do anything?" — the honest answer: it ran a deterministic
review inside the rule the presenter chose, then stopped before any request.
It did not connect to Tangem. That is deliberate: the demo proves the decision
boundary, not network reachability.

## Hard evidence (verified, distinct from the illustration)

Checked anonymously from this machine at **20:07 UTC, 26 Nov 2026**:

- `GET https://mcp.tangem.org/mcp` → **401**, `WWW-Authenticate: Bearer`.
- `GET https://mcp.tangem.org/.well-known/oauth-protected-resource/mcp` →
  **200** JSON: `{"resource_name":"Tangem MCP","resource":"https://mcp.tangem.org/mcp","authorization_servers":["https://authentication.tangem.org"],"bearer_methods_supported":["header"]}`.
- `https://mcp.tangem.com/` (public portal) → **200**.

The page's optional check can re-verify the first two live (4.5s timeout,
GET-only, no auth attempt, no wallet read) and report `confirmed` /
`unexpected` / `Live check unavailable` — never simulated. It proves
**sign-in is required** and nothing else: not card signing, not balances,
not settlement. It is a **diagnostic**, not an MCP connection. It is disabled
in the default offline demo.

## Optional live escape hatches (disabled by default)

The default server is the risk-free demo: neither network control is rendered
and both network routes return **404**. For a separate technical rehearsal,
opt in explicitly at process start:

```bash
# Authenticated MCP wallet read control + POST /tangem-wallet-read
TANGEM_LIVE_READ=1 node examples/tangem-build-night/server.mjs

# Anonymous boundary diagnostic + GET /tangem-boundary
TANGEM_LIVE_CHECK=1 node examples/tangem-build-night/server.mjs
```

The flags are independent and may be combined. They are read once when the
server starts; changing the environment later does not mutate a running demo.
Neither flag enables writes, signing requests, live quotes, or use of real
balances in the invoice calculation.

### MCP read behavior when `TANGEM_LIVE_READ=1`

The **"Read my Tangem wallet privately"** button on **02 / Wallet** POSTs to a
local-only route (`POST /tangem-wallet-read`, `no-store`), which spawns the
portal-recommended `mcp-remote` bridge (`https://mcp.tangem.org/mcp`) over
stdio with the official `@modelcontextprotocol/sdk` Client and:

- Opens Tangem's OAuth pairing **in the operator's own browser window on
  this device** — never automated. Whoever runs the demo pairs privately,
  picks a demo wallet, and can decline at the auth prompt or revoke on the
  phone afterwards.
- Lists tools (paged, bounded) and calls **at most one** tool — only if its
  name exactly matches an allowlisted balance-read (`get_balances`,
  `get_balance`, `get_wallet_balance(s)`, `list_balances`,
  `get_portfolio_balances`, + camelCase equivalents), it takes no required
  arguments, and it isn't annotated destructive / non-read-only. No wallet
  addresses or arguments ever leave the server.
- Returns a **sanitized receipt only**: `read` / `discovered` /
  `read-unconfirmed` / `connect-failed` (+ tool name & timestamp). Raw
  payloads, balances, addresses, error bodies and URLs never reach the page
  or the log. `read` means *a named tool answered* — it proves nothing about
  amounts or holdings.
- Route guards: POST only, loopback Host, matching Origin, a custom consent
  header (`X-Diversifi-Rehearsal: wallet-read`), single-flight (409 on
  overlap), no CORS, no user input. Each run gets a fresh private auth dir
  (`MCP_REMOTE_CONFIG_DIR` mkdtemp — never the shared `~/.mcp-auth` cache)
  that is deleted on teardown; the bridge child is always closed.
- Pairing prerequisites: Tangem's auth server advertises PKCE S256 and
  `client_id_metadata_document_supported: true` but **no dynamic
  registration endpoint**. The read therefore requires a configured client
  identity — an explicitly configured env always wins, and with neither env
  set it defaults to the same stable DiversiFi CIMD that `tangem:preflight`
  checks (unpublished as of the dated check in the roadmap log →
  `config-failed` before any spawn; there is no implicit registration-less
  attempt). Set exactly one:

  ```bash
  # Provider-issued public client ID (paste the ID, keep the quotes):
  TANGEM_LIVE_READ=1 TANGEM_MCP_CLIENT_ID="$ISSUED_CLIENT_ID" node examples/tangem-build-night/server.mjs

  # OR a client metadata document hosted at an operator-controlled HTTPS URL:
  TANGEM_LIVE_READ=1 TANGEM_MCP_CLIENT_METADATA_URL="$CIMD_URL" node examples/tangem-build-night/server.mjs
  ```

  `$ISSUED_CLIENT_ID` is the public client ID Tangem issued for the
  `http://localhost:3044/oauth/callback` redirect; `$CIMD_URL` is the exact
  HTTPS URL of the operator-published document below.
  The hosted document MUST set `client_id` to its own exact URL:
  ```json
  {
    "client_id": "https://YOUR-OWN-HOST.example/.well-known/diversifi-mcp-client.json",
    "client_name": "DiversiFi rehearsal",
    "redirect_uris": ["http://localhost:3044/oauth/callback"],
    "grant_types": ["authorization_code"],
    "response_types": ["code"],
    "token_endpoint_auth_method": "none"
  }
  ```
  The two env vars are mutually exclusive — setting both fails before any
  spawn. Never reuse someone else's client ID. If pairing can't complete
  the UI says so honestly — there is no simulated success.
- On failure: honest statuses only (`config-failed`, `connect-failed`,
  `discovery-failed`, `busy`, `unavailable`) — cancel in the auth window,
  close it, or retry after arranging a client ID/CIMD. `config-failed` means
  setup was wrong before anything connected; `discovery-failed` means
  sign-in and connect succeeded but `tools/list` failed — that does NOT
  prove the grant was fine (the grant may not permit listing, or the
  connection dropped); do not re-pair blindly. Failure receipts carry the
  recognized milestones reached so far, rendered as plain labels. Revoke the
  session in Tangem afterwards.

### Operator CLIs (private terminal, off projector — not a public API)

Two local commands prepare and inspect the OAuth read path without touching
the demo page:

```bash
cd examples/tangem-build-night

# 1. Is the client identity ready? One HTTPS GET at most; no pairing, no spawn.
npm run tangem:preflight

# 2. Real pairing + tools/list, printing a sanitized catalogue as it goes.
#    Waits for an explicit Enter before opening the browser window.
npm run tangem:discover
```

`tangem:preflight` resolves the client identity the same way the read does:
`TANGEM_MCP_CLIENT_ID` (provider-issued public ID — reports *configured*,
which only the auth server can confirm), `TANGEM_MCP_CLIENT_METADATA_URL`
(an operator-published CIMD — fetched and validated), or, when neither is
set, the **default DiversiFi CIMD**
`https://diversifi.persidian.com/.well-known/diversifi-mcp-client.json`.
A valid document must set `client_id` to its own URL, list
`http://localhost:3044/oauth/callback` in `redirect_uris`, use
`token_endpoint_auth_method: "none"`, and carry a `client_name`. Deterministic
outcomes: `configured` / `not-found` (404) / `invalid` / `unreachable` /
`conflict` — a failure here stops the read before any child process starts.

**Publishing the default CIMD.** The exact document ships in this repo —
[`apps/web/public/.well-known/diversifi-mcp-client.json`](../apps/web/public/.well-known/diversifi-mcp-client.json)
— but it only works once served at
`https://diversifi.persidian.com/.well-known/diversifi-mcp-client.json`
(the `client_id` field IS that URL). Local file ≠ deployed remote. Verify
from the operator machine:

```bash
curl -sS -o /dev/null -w '%{http_code}\n' \
  https://diversifi.persidian.com/.well-known/diversifi-mcp-client.json   # want 200
curl -sS https://diversifi.persidian.com/.well-known/diversifi-mcp-client.json
```

Remote preflight on **2026-11-27 01:35 UTC** returned **HTTP 404** — the
asset exists in the repo but is not yet published; `tangem:preflight`
reports `not-found` until it is. An operator-owned alternative CIMD under
`TANGEM_MCP_CLIENT_METADATA_URL` works the same way at whatever HTTPS URL it
is hosted at.

`tangem:discover` (used privately, before or during setup — never projected)
prints sanitized milestones only: `browser-opened` (a pairing window opened
on this machine), `auth-code-received` (a code arrived at the local callback —
completion still pending), `connected` (the MCP handshake finished), then a
bounded tool catalogue: identifier-safe names, primitive field types, required
flags, nested paths — **never** descriptions, defaults, enums, raw responses,
balances, or addresses, and **never** a `tools/call`. Use it to bind the REAL
tool schema after an optional live run: the catalogue is a map, not an
assertion — no field is claimed to be a balance, chain, or spendable amount,
and `availableAmountValidated` is always `false`. Cancelling with
Ctrl+C/SIGINT after consent aborts the run: the bridge child, transport, and
that run's private auth dir are torn down — no uncaught output.

**Attempted run so far (dated 26 Nov 2026):** a trial pairing verified only
that a temporarily published client-metadata document was reachable and that
the local callback listener opened — **not** a received auth code, a
completed sign-in, or any tool call. No live wallet-derived value or quote
exists anywhere. **First success criterion** for a real discovery: at least
one real tool name listed with its declared input/output field shapes (as
declared, not assumed) — anything less is still a rehearsal.

## Run & test

```bash
# One-time: install the example's own pinned deps (local dir only)
npm install --prefix examples/tangem-build-night --workspaces=false --no-audit --no-fund

# Serve the rehearsal page — builds dist/ then listens on
# http://127.0.0.1:3043 (no auto-open)
node examples/tangem-build-night/server.mjs

# Build + tests (ephemeral ports; no server left running)
cd examples/tangem-build-night && npm test
```

`npm test` covers `server.test.mjs` (offline gates, mocked wallet read /
boundary fetch, config/preflight/milestone/catalogue units — no external
requests, nothing spawned) **and** `protocol.test.mjs`, a real protocol
integration test: the pinned `mcp-remote` bridge + official SDK run —
**spawned locally, loopback only** — against a deterministic fake OAuth
issuer + HTTP MCP server on random ports. It verifies the full synthetic
flow — 401 challenge → protected-resource metadata → AS metadata → PKCE
S256 authorize → local callback → token exchange → initialize /
`notifications/initialized` → `tools/list` (never `tools/call`) — plus
catalogue redaction, complete-vs-partial pagination, and the
`discovery-failed` distinction, with a PATH shim standing in for
`open`/`xdg-open` so no real browser or network is involved. The fixture
exercises the **provider-issued client ID** path
(`TANGEM_MCP_CLIENT_ID=diversifi-test-client`); it does **not** prove hosted
CIMD acceptance — that remains unverified until the stable document is
published and a real pairing succeeds. **These tests are not live Tangem
evidence.**

The page mounts the **real production components** — `InstrumentShell`,
`StageBands`, the Guardian mark geometry (`guardian-mark.ts`), motion tokens,
the app's `globals.css` +
Tailwind config — compiled locally by esbuild/PostCSS into the example's own
`dist/` (gitignored), with the Inter variable font served locally from
`@fontsource-variable/inter` — no external fonts. The default story is strictly
offline: no runtime Tangem calls exist unless the corresponding escape-hatch
flag is explicitly set before launch. Deps are pinned in
`examples/tangem-build-night/package.json` (incl. `@modelcontextprotocol/sdk`
+ `mcp-remote`) and never touch the root lockfile; the only `apps/web` change
is the static CIMD asset linked above (unpublished). Tests verify
the offline 404 gates, mock the wallet read and boundary fetch when those
flags are explicitly enabled — no external requests; the only child process
any test spawns is the loopback bridge in `protocol.test.mjs`.

## Gates for a later real-wallet rehearsal or live demo

These gates concern **web quotes, swap requests, and signing** — a different
class of operation from the read-only discovery/read surfaces above. All
required before any request is ever formed; if any is unmet, **stop** — this
build stays the artifact.

- A **consented low-value demo wallet**, explicitly volunteered for this
  purpose.
- An **allowlisted, supported same-chain pair** only.
- `tools/list` schema confirms the request surface includes **quote, fees,
  minimum, and expiry** — fire-and-pray requests stay rejected.
- **Before any request exists:** if terms are missing, stale, or not bound to
  the reviewed rule → **no request is sent at all**.
- **On the phone:** the preview must show the **exact amount** reviewed. If
  what the phone shows doesn't match → **decline; no signature.** The request
  already exists at that point, so the failure mode is refusal, not silence.
- Paired OAuth is **not** a signed Guardian identity and creates **no
  persistent plan** — each request is individually approved.
- **After any failure: never auto-retry.** Reconcile the actual status first;
  only then take a fresh quote with fresh user approval.
- No public raw addresses, QR dumps, or token balances on screen.
- No typed-data signatures the venue doesn't support.

## What this is NOT (avoid scope confusion)

- Not a transfer tool, not a payment rail, not a custodial anything.
- Not **Nation Desk** — that is a separate, walletless *discovery* demand
  experiment (does the question attract users at all). This is a
  *distribution* experiment: do existing Tangem holders want a
  rule-before-request review in their own flow? Different audience, different
  question, different artifact. Don't mix the feedback.

## Pilot success bar

The experiment succeeds if: **a holder can explain the cap back to us
unprompted** ("I set the max it can touch before it computes anything") **and
asks to use it next cycle** — plus a named product owner on the Tangem side is
willing to pilot a quoted request through to receipt. Anything less is a
rehearsal, not traction.

## Preserved workshop notes (brief-reported, NOT validated by this build)

The following carried over from the original event brief as useful context.
None of it is exercised by the rehearsal slice — verify before relying on it.

**Event logistics.** Tangem MCP workshop at Encode Hub London, Thu 26 Nov
2026; demos at 20:00. Venue wifi assumed bad — pre-record a capture on a
hotspot as the fallback, and rehearse the full flow twice before doors.

**Tangem MCP endpoints & auth — reported vs used.** Reported in the original
brief (and consistent with the anonymous checks above): server
`https://mcp.tangem.org/mcp` — streamable HTTP, OAuth 2.0 protected resource
(auth server `https://authentication.tangem.org`, PKCE S256). Pointers:
portal `https://mcp.tangem.com/`, protected-resource metadata
`https://mcp.tangem.org/.well-known/oauth-protected-resource/mcp`, issuer
metadata `https://authentication.tangem.org/.well-known/oauth-authorization-server`.
Pairing opens a QR page — scan with Tangem app **v6.8+**, pick one wallet,
Connect, allow notifications. Reported capabilities: read
balances/activity/tokens/addresses; writes are transfer and swap **requests**
only, each requiring physical card-tap approval in the app; no contract
calls, no message signing, keys never leave the card.

**Used by this build:** the pinned local `mcp-remote` bridge (`package.json`,
never `npx -y`) with a fresh per-run `mkdtemp` auth dir — the shared
`~/.mcp-auth` cache is deliberately NOT used, the temp dir is deleted on
teardown, raw bridge output is drained and discarded, and nothing auto-retries
after failure. Reported capabilities above are *brief-reported*, not
re-verified; the only schema evidence this build produces is the sanitized
`tangem:discover` catalogue.

**Tool schemas.** `tools/list` output was never publicly documented — which
is exactly what `tangem:discover` exists to bind privately (first success
criterion above). For any live variant the request surface still must show
quote/fees/minimum/expiry before a request is ever formed (see gates).
