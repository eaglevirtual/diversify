# Tangem Build Night — invoice-coverage rehearsal (Thu 26 Nov 2026, Encode Hub London)

> Working doc for the Tangem workshop, demos at **20:00**.
>
> **Approved scope — this is a local workshop distribution experiment for
> existing Tangem holders, not a roadmap item, partnership play, or fee
> product.** One narrow question: does a holder find a *rule-before-request*
> review useful enough to want it next cycle? Everything else is staging.
>
> **Status: strict offline demo by default; this build never sends a wallet
> request.** The runnable slice is a self-contained local server
> (`examples/tangem-build-night/`, pinned local deps only) bound to
> `127.0.0.1`. Every number is a fixed illustrative constant and every submit
> ends at **"No transaction requested"**. In the default mode the page makes
> no Tangem connection at all: no pairing, QR scan, wallet read, boundary
> check, write, signing request, or balance display. The two network-capable
> rehearsal surfaces are compiled in but disabled unless explicitly re-enabled
> for a separate technical rehearsal: `TANGEM_LIVE_READ=1` for
> `POST /tangem-wallet-read` and `TANGEM_LIVE_CHECK=1` for
> `GET /tangem-boundary` (see "Optional live escape hatches" below). A real
> wallet rehearsal or live demo may follow **only after every gate below is
> met**; if any gate is unmet, stop — there is no fallback path around them.

## The scenario (the whole story)

A Tangem holder has one supplier invoice due in USD: **$1,000**. They have
already earmarked **$650** (illustrative USD valuations) toward it, leaving a
**$350 gap**, and they have **$200 available to convert** at an assumed pre-fee
value. Before anything is proposed, the holder sets a **rule**: the maximum
dollars worth converting this cycle ($0 / $50 / $100 / $250). On submit, the
page shows the chosen rule *first*, then the capped pre-fee amount the rule
would allow, the binding reason (which bound bit), the residual gap, and —
always — **"No transaction requested"**.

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
  registration endpoint**. Default pairing may therefore need either a
  provider-issued public client ID for the
  `http://localhost:3044/oauth/callback` redirect — run
  `TANGEM_LIVE_READ=1 TANGEM_MCP_CLIENT_ID=<issued-id> node examples/tangem-build-night/server.mjs`
  — or a self-published client metadata document hosted at a URL the
  operator owns, run as
  `TANGEM_LIVE_READ=1 TANGEM_MCP_CLIENT_METADATA_URL=https://YOUR-OWN-HOST.example/.well-known/diversifi-mcp-client.json node examples/tangem-build-night/server.mjs`.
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
- On failure: honest statuses only (`connect-failed`, `busy`,
  `unavailable`) — cancel in the auth window, close it, or retry after
  arranging a client ID/CIMD. Revoke the session in Tangem afterwards.

## Run & test

```bash
# One-time: install the example's own pinned deps (local dir only)
npm install --prefix examples/tangem-build-night --workspaces=false --no-audit --no-fund

# Serve the rehearsal page — builds dist/ then listens on
# http://127.0.0.1:3043 (no auto-open)
node examples/tangem-build-night/server.mjs

# Build + tests (ephemeral port; no server left running)
cd examples/tangem-build-night && npm test
```

The page mounts the **real production components** — `InstrumentShell`,
`StageBands`, the Guardian mark geometry (`guardian-mark.ts`), motion tokens,
the app's `globals.css` +
Tailwind config — compiled locally by esbuild/PostCSS into the example's own
`dist/` (gitignored), with the Inter variable font served locally from
`@fontsource-variable/inter` — no external fonts. The default story is strictly
offline: no runtime Tangem calls exist unless the corresponding escape-hatch
flag is explicitly set before launch. Deps are pinned in
`examples/tangem-build-night/package.json` (incl. `@modelcontextprotocol/sdk`
+ `mcp-remote`) and never touch the root lockfile or `apps/web`. Tests verify
the offline 404 gates, mock the wallet read and boundary fetch when those
flags are explicitly enabled — no external requests, no spawning.

## Gates for a later real-wallet rehearsal or live demo

All required before any real operation; if any is unmet, **stop** — this build
stays the artifact.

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

**Tangem MCP endpoints & auth (as reported in the original brief).**
Server `https://mcp.tangem.org/mcp` — streamable HTTP, OAuth 2.0 protected
resource (auth server `https://authentication.tangem.org`, PKCE S256). Pairing
opens a QR page — scan with Tangem app **v6.8+**, pick one wallet, Connect,
allow notifications (signing requests arrive as push notifications). Reported
capabilities: read balances/activity/tokens/addresses; writes are transfer and
swap **requests** only, each requiring physical card-tap approval in the app;
no contract calls, no message signing, keys never leave the card. Reported
subprocess path: `npx -y mcp-remote https://mcp.tangem.org/mcp` with tokens
cached in `~/.mcp-auth`. **None of this is used or re-verified tonight.**

**Schemas discovery.** `tools/list` output was never publicly documented;
enumerating and dumping exact tool schemas remains step zero for any live
variant (see gates — quote/fees/minimum/expiry must be present).
