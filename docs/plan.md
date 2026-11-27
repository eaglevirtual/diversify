# Plan

Forward-looking work only. The trust model it serves: [`guardian.md`](./guardian.md).
Positioning: [`product.md`](./product.md). Chains, rails and settlement state:
[`architecture.md`](./architecture.md). Dated history:
[`history/roadmap-log.md`](./history/roadmap-log.md). Closed grant tracks and past
submissions: [`archive/`](./archive/) — reference, not roadmap.

**Ordering rule:** priority 1 is the work that makes the product's one claim true.
Nothing that earns money or adds surface ships ahead of it.

---

## Three priorities

| # | Priority | Why this order |
|---|---|---|
| **1** | **Make the claim true** — build useful deterministic candidates on the closed authority boundary, then decide on ERC-7710 | Verifiability *is* the differentiator; a claim that outruns the code is not tech debt, it's a lost moat. Every row below inherits this gate. |
| **2** | **Make it earn** — Phase 0 compliance exit gate, then disclosed fee capture | No swap fee is collected on any route today, so volume earns $0; and nothing that earns or promotes may ship before counsel signs off. |
| **3** | **Make the plan model hold** — exposure-based plans, chain-capability matrix | Direct user feedback (customising a philosophy doesn't work) plus both production swap bugs were chain-list class failures. |

---

## 1 · Guardian determinism — gating work

The four legacy authority paths now fail closed; the [audit](./guardian.md#where-the-model-still-decides)
records their safety boundaries. A deterministic allocation-repair optimizer now
uses authenticated wallet identity, saved targets, pinned-block balances, and
independently dated prices. It proposes same-chain, review-only moves and
quantifies pre-fee allocation drift, not returns or savings:

- Legacy research analysis returns code-owned HOLD. Model output is bounded
  commentary only, not an action, token, chain, risk level, or savings number.
- Analysis-owned swap, bridge, hedge, and simulated execution paths are removed.
  Any future execution must use verified permission and common authorization gates.
- Without validated calculations, savings are absent and portfolio risk is UNKNOWN.
  Notifications do not invent zero savings or annualize an unsupported estimate.
- Firecrawl rejects unknown sources. The stablecoin monitor independently
  retrieves provider prices and observation dates; deviations above 1% with
  evidence no older than five minutes can record measured price signals.
  Other page changes remain unverified observations. Neither path queues trades.
- Guardian's allocation inspector passes exact token quantities to Exchange,
  discards cached quotes, and leaves execution to the user's review/signature.

Next: rehearse the server measurement path against live providers, expand
source-specific adapters beyond stablecoin prices, and enforce venue/asset policy
in owner-authorized on-chain delegations before enabling richer autonomy.
Preserve the disclosed ERC-20 savings scope and fail closed on unavailable data.

**Unification** (the longer-term reasoning domain, staged with golden
tests): ONE reasoning domain — signals → deterministic synthesizer floor →
optional AI rank/explain within the gates → pure `GatesEvaluator` → one artifact +
one on-chain reasoning builder. Draft:
[`internal/guardian-reasoning-service.md`](./internal/guardian-reasoning-service.md).

**Decision to make, not work to do:** ERC-7710 on-chain policy beyond a spend
grant is the single largest gap of this shape. Either fund it as its own slot or
keep saying *bounded* rather than *constrained*. Do not let the docs drift into
the stronger word by default.

**Standing check** — the claims-vs-implementation audit for every "verified" /
"anchored" / "enforced" / "live" claim now lives in
[`guardian.md`](./guardian.md) § Standing check. Run it before any release
touching verifiability surfaces.

## 2 · Monetisation — compliance first, then fees, then the thesis layer

**Posture (2026-10-10): feeless — drive usage first.** Fee capture stays
parked behind the Phase 0 gate; money features now sit on a counsel-cleared
country allowlist (`CLEARED_COUNTRIES` in `config/jurisdictions.ts`), so the
env switch alone can never open a market.

**The feeless funnel.** install → wallet connect → **daily G$ claim** (the
zero-fiat onramp: no deposit needed, the claim flow tops up gas) →
"Protect your G$" → first protected position → graduation prompt → saved
payment cycle → business. Claim surfaces: Home's status rail (`ClaimRail`)
and Shield's empty-wallet inspector, next to the buy control.

**What usage has to prove, in order.** ~100 weekly-active protected savers
(the retention loop) → 10–20 real payment cycles (the revenue engine
exists) → then scale corridors. Registered-user counts prove neither.

**When the money question matters.** Two different thresholds: promotion
rules apply at *first marketing contact* in a jurisdiction (hence GB deny,
general-information copy, no "you should" — already in code, not a
later problem). The fee switch matters at *volume*: ~$5M/month ≈
$10–25k/month at candidate take rates — ~3.3k monthly $50 retail swappers,
or ~30–50 active importer cycles. The business path gets there at a
fraction of the headcount, which is why §5 is the destination.

**Distribution assets already shipped:** stamps/postcards + `/postcard`,
`/pair/[from]/[to]` corridor cards, the fx-drag calculator handoff, the
graduation prompt, Ask Guardian. Server-resolved numbers only — nothing to
overclaim. Measure with `pnpm funnel-outcomes` (30d outcomes + stage
counts: share→land→settle, stamps, graduation→cycle, calculator,
onboarding, chat) before building more share surface — the open question
is whether `stamp_press`/`postcard_share` show anyone cares.

**Adaptive funding.** The onramp is now an intent resolver, not a
feature: Exchange's "Exceeds balance" dead end morphs into a buy CTA
sized to the real shortfall (+~5% ramp-fee buffer, disclosed) when the
needed token is one the ramp sells (CELO/cUSD/USDC); opening the widget
persists a `pending-fund` intent (`lib/pending-fund.ts`, 7-day TTL), and
Home's `PendingFundRail` watches refreshed balances — when the asset
lands, it offers "finish the move" (user-confirmed, never silent).
Shield commits and Guardian proposals ride the same loop for free —
both hand off through `navigateToSwap`, and the paused record keeps the
full prefill (chains, reason, origin) so a funded plan move resumes
named: "finish your {plan} move". Meets `fund_started`/`fund_resumed`
events in the funnel report.

**Corridor voices — the meme layer.** `lib/corridor-voice.ts` holds the
curated registers ("japa math" NGN, "padala math" PHP, "la TRM" COP,
"custo Brasil" BRL, "el dólar blue" ARS, "the cedi's season" GHS):
epithet + lost/gained templates that wrap the SAME drift number every
other surface computes — voices carry no numbers, no dates, no claims.
They surface as the persona beat in Home's `homeBeats` rotation and as
the kicker on `/pair/[from]/[to]` share cards + OG images. The
sovereign-debt dataset is ready at
`packages/shared/src/constants/sovereign-debt.ts` (hand-sourced, dated,
12 countries) for `/debt/[code]` — counsel-gated with the rest of the
thesis surfaces.

**Still blocking usage:** card/bank onramps exist and are surfaced —
Mt Pelerin's embedded widget (prefills address + chain, no API key) in the
wallet dropdown, Home's cold-start banner, and Shield's empty-wallet
inspector. Guardarian is a real partner integration behind
`/api/onramp/guardarian-url`: set `NEXT_PUBLIC_GUARDARIAN_PARTNER_ID` +
`GUARDARIAN_PRIVATE_KEY` for the embedded Calculator v2 (RSA-signed URL),
or `GUARDARIAN_PARTNER_API_TOKEN` for the payments checkout link — both
prefill the intent's asset/network/amount and hand off the wallet as
`payout_address`. Unflagged deployments simply don't offer it; when live
it auto-wins ≤€700 buys (the no-KYC tier). The real gap is **corridor payment
methods** — neither ramp does M-Pesa / GHS / NGN mobile money; Fonbnk /
Kotani (Celo-native mobile-money ramps) stay deferred partners (§10).
Comprehension sessions are unrun (§7) — recruiting 5 corridor users is the
cheapest signal available.

Full phase detail: this section is the live summary; the original plan file is
merged here.

**Why these routes.** The savings app is a strong base and the lowest-return part
of the business. Two higher-return routes sit on the same architecture: FX spread
on volume (revenue mechanism), Guardian FX-risk management for businesses with
recurring cross-currency payables (volume engine), and the thesis layer —
"currencies are the original memes" — dated, cited sovereign-debt facts that give
retail a reason to act and share (distribution layer; every move it drives pays
the route-1 spread).

**Arithmetic of the target.** As of 2026-09-29 no swap fee is collected on any
route (LI.FI sets an `integrator` but no `fee`; 1inch/Uniswap/Mento pass none; the
Guardian executor hard-codes `swapFee = 0`). $1M/day gross at candidate take
rates: 0.10% → $365k/yr · 0.25% → $912k/yr · 0.50% → $1.83M/yr · 1.00% →
$3.65M/yr. Reaching $1M/day needs ~20,000 retail swaps at ~$50, or 20–50 business
payments at $20–50k (≈150–300 active importers on weekly/fortnightly cycles) —
i.e. the volume comes from businesses; retail is brand, trust and funnel.

**Phase 0 — compliance foundation (gates everything).** Entity + counsel opinions
on: fee-bearing non-custodial interface as regulated CASP/broker activity (EU
MiCA, Ghana VASP Act 1154, Nigeria SEC, US money-transmission/adviser); whether
Guardian proposals are personal recommendations; UK financial-promotion rules;
data protection (GDPR, Nigeria NDPA). Shipped in code 2026-09-29: jurisdiction
switches default-off (`config/jurisdictions.ts`), sanctions geo-block (451 →
`/restricted`) + wallet screening before every swap with prescreen and 20 req/min
per-IP limit, legal page drafts `noindex` until `NEXT_PUBLIC_LEGAL_APPROVED`,
retail perps off with PAXG spot substitution, no streaks/badges for real-money
swaps.
*Still open:* counsel's written answers + `[COUNSEL: …]` placeholders — the
live pack is [`internal/counsel-pack.md`](./internal/counsel-pack.md) (asked
as regulated / not / regulated-unless-X under fee-free and disclosed-fee
postures); the direct-Hetzner geo gap (heavy routes are rewritten from Vercel to Hetzner, so a
direct call to the Hetzner host bypasses the Vercel proxy geo-block — close with an
origin allowlist (Host + secret header) or GeoIP at the reverse proxy, runbook in
`reference.md` §7); rate-limit store shared across instances (Upstash Redis or
Mongo) before fees make "unavailable" fail closed. Screening is keyless today
(Chainalysis on-chain oracle on Celo, Arbitrum fallback — best-effort by
Chainalysis's own caveat; daily probe + free API key for redundancy) so autonomy is not
blocked on a missing key; `jurisdictions.ts` entries need `last-reviewed + source`
comments.

**Phase 1 — disclosed fee capture.** `config/fees.ts` bps by tier + treasury per
chain + per-jurisdiction switch; every quote shows the fee line **in-app before
the wallet prompt**, receipt repeats it, `getEstimate` returns `feeUSD`. Capture
per route: LI.FI `fee` + registered integrator/fee wallet; 1inch `fee` +
`referrer`; **Uniswap Trading API `integratorFees`** on `/quote` (up to 4
recipients, ≤500 bips total; multi-recipient needs `x-universal-router-version:
2.1.1` and exact-input) — prefer the API fee path wherever the Trading API is
already the quote source; Mento and any on-chain-only Uniswap V3 path outside the
Trading API still need a small audited `FeeRouter` (Foundry, `contracts/`) that
pulls input, routes the fee to treasury and swaps for the user in one approve +
one swap, or stay fee-free until that audit. Guardian 7710 batches add a fee
transfer leg. Invariant tests: fee shown = fee taken, every route collects or is
explicitly exempt, jurisdiction off ⇒ $0. Revenue ledger: `fee_collected` event +
`pnpm reconcile-fees`. Starting tiers to validate: ~0.5% retail, 0.15–0.3%
business (context: MetaMask 0.875%, card/bank FX 1–3%, global remittance ~6%).

**Phase 2 — thesis dataset** (curated, dated, cited):
`constants/sovereign-debt.ts` on the token-provenance pattern — per-issuer debt,
interest as % of revenue, currency drift from the corridor data, `asOf`, source
URL, 90-day re-verify; tests enforce fields; no entry ⇒ nothing renders. US live
from Treasury Fiscal Data ("Debt to the Penny") labelled with its publication
date; others hand-entered from IMF/central-bank releases. Scope: issuers the app
can execute (USD, EUR, GBP, JPY, NG, GH, KE + Mento corridors). No legal
dependency for the dataset; its surfacing has one.

**Phase 3 — in-app surfaces.** Depth layers apply: new facts enter at L2
inspector / L3 Ask Guardian. Issuer panel in the pair inspector (both sides,
dated, cited); personal framing in Home's region inspector behind the balance
privacy switch; release-driven dated `LiveLine` beats; Ask Guardian grounded via
`formatPairFacts` + debt facts with the no-prediction rules held. Persona-correct
framing is **config, not model output** — an EM saver sees "the dollar is less
safe than it looks — consider gold alongside it", never "leave the dollar".

**Phase 4 — thesis moves (monetised).** Three curated themes (e.g. Debasement
hedge, Dollar drift, Local-currency floor), each with case **and** counter-case,
the 1y/3y/5y time machine honest both ways, and a Guardian-enforced size cap
(e.g. ≤10% of savings per theme). No leverage, no perps. Adopt = one-tap proposal
→ Exchange prefilled `origin: thesis` → receipt, Phase 1 spread applies. Where
counsel requires: appropriateness check + first-time cooling-off, switched per
jurisdiction. Copy is general information + a sized scenario the user chooses —
never "you should" — and is counsel-approved before launch.

**Phase 5 — virality + engagement assets.** ✅ Stamps/postcards shipped
2026-09-29 (curated dated facts as seals pressed onto a move, one `StampSheet`
behind three L2 doors; `/postcard/[from]/[to]` + `/api/og/postcard` resolve every
number from stamp IDs, never URL params; no user text, no feed, no rewards — zero
moderation surface; open question is whether people enjoy pressing and sharing:
`stamp_sheet_open`, `stamp_press`, `postcard_share`). Remaining: `/debt/[code]`
public page + OG card (dataset-derived, no numeric params); "interest clock"
share asset derived from a cited annual figure and labelled derived (static on
the card, never a ticking in-app widget); "theme adopted" card — theme + dated
fact, never amounts or returns; Farcaster frame; referrals as recognition only.
`hasHype` guard on all thesis and share copy; no coordination language; no token.

**Revenue routes:** swap spread (tiered, disclosed) · thesis moves (same spread,
multi-leg volume) · business tier (payment-cycle protection subscription + lower
spread, KYB via partner, parallel after Phase 1) · data licensing (debt + FX-drag
datasets via the `x-api-key` gateway) · paid Protection Review ($1 artifact,
deployment-dependent) · partner shares (onramp, vault referrals — only if
disclosed and never influencing Guardian recommendations).
**Rejected:** own token, sponsored themes, paid placement, returns-bragging cards,
monetary referral bonuses, leveraged retail products.

**Metrics:** share → visit → move conversion per asset · revenue per move · fee
shown vs collected (reconciled) · volume/month retail vs business against $1M/day
· compliance health (screening blocks, geo declines, last re-verify date).

**Order:** Phase 0 gates all · 1 and 2 in parallel after 0 · then 3 · then 4 once
copy is approved, with 5 alongside 4.

## 3 · Exposure-based plans

Plans become **exposures** (USD, EUR, KES, gold…) with bands, not tickers;
holdings score by exposure on any chain; the floor is the user's anchor currency;
the Guardian suggests tilts within bands while code picks the token and chain and
validates every suggestion. Trigger: the plan-vs-philosophy separation is settled —
a named philosophy supplies an editable starting mix, Custom is a construction
path (one editor serves connected and walletless Shield; walletless entry seeds
a valid mix, never an empty commit) —
but the Guardian reads a different target model than the ring's local mix
(a separately synced, validated saved vector for measured review, not the
scheduled loop); and non-Celo recommendations lose their chain. Five PRs — design detail:
[`internal/exposure-plans.md`](./internal/exposure-plans.md).

1. **Chain-honest execution** — kill the `rebalance.ts` → cEUR coercion, carry
   `toChainId` end to end.
2. **Exposure registry + scoring.**
3. **Anchor currency** as the plan floor.
4. **Guardian tilts** within bands + the scenario suite.
5. **Custom plan persistence + Guardian sync** — shipped: the shared editor,
   atomic local save, and authenticated saved-vector sync (`On this device` /
   `Targets synced for measured review`) the measured allocation review
   consumes. Remaining honesty boundary: the scheduled loop still does not
   evaluate that vector, so no surface may claim the Guardian follows it.

## 4 · Chain-capability matrix

One `getChainCapabilities(chainId)` contract in `packages/shared` replacing five
divergent "supported chain" lists (swap-executable, wallet-addable, token-map,
RPC, `getTokenAddresses` fallback). Phase 0 ✅ shipped 2026-09-27
(`config/chain-capabilities.ts`; swap/wallet/daily-limit lists delegate; invariant
tests; fixed the daily-limit list naming retired Alfajores). Remaining: merge the
duplicated `NETWORKS`/`NETWORK_TOKENS` config between `apps/web/config` and
shared · kill the silent Celo fallback in `getTokenAddresses`/`getChainAssets` ·
surface chain notices and a swap error taxonomy in the UI.

## 5 · SME FX — the commercial destination

Thesis: any business that earns in one currency and must purchase in another
carries FX risk on working capital during the window between sale and supplier
payment. The rails for moving that money (Waza, Juicyway, Cedar Money, Yellow
Card…) are crowded and well-capitalised; the **risk quantification + autonomous
protection layer on top of them is unserved**. The Ghanaian importer is the wedge
because cedi volatility makes the bleed undeniable; the problem is not African, it
is universal — it scales with volatility, not geography.

Funnel, one person at two levels of trust: retail (trust) → business (revenue) →
protocol (rails players license the intelligence + Guardian-as-a-service). The
graduation moment is designed, not hoped for — the retail scorecard shows what
holding local currency cost, the business version shows cost per purchase cycle,
CTA is "run this on your business."

Shipped: purchase-cycle data model (wallet-signed CRUD, address derived from
signature, never a client `userAddress`), per-cycle FX drag report (Shield/Home,
walletless), cycle-aware Guardian execution with **fail-closed** scoping —
`CYCLE_PROTECTION` auto-execution restricted to Celo-only permissions and verified
Mento funding rails (KES/COP/PHP/BRL → cUSD), per-cycle idempotency, two-tick
no-double-execute tests, unsupported currencies advisory-only, second-stage
consent via `Permission.autoExecuteCycleProtection`, reserved server-origin fields
rejected on browser writes. The behaviour-based graduation prompt on Home is
**live** (`lib/graduation-prompt.ts`, `hooks/use-graduation-signal.ts`,
`pages/api/agent/business/graduation-signals.ts`, rendered in
`ConnectedOverview.tsx`) — an earlier strategy doc still says otherwise; that line
is stale.

**Shipped first slice — payment-specific protection bounds.** The
invoice-coverage rehearsal validated a product primitive bigger than its event
wrapper: the user chooses the maximum protection for a payment *before* the
Guardian proposes anything, and the resulting artifact names the binding
constraint. That primitive now lives in the existing payment-cycle object, not
a Tangem-specific page, tab, or parallel invoice flow. Trace:
`packages/shared/src/services/fx-drag/payment-protection.ts` owns the bound;
`maxProtectionAmountUsd` is optional persisted state on `PurchaseCycle` (an
explicit null clears it, so a blank input means the full-payment ceiling rather
than a fixed stale amount); the payment-cycle inspector writes it into
monitoring consent; `buildCycleProtectionContract` explains whether the payment
amount or payment cap binds; and cycle auto-execution sizes, funds, and
permission-checks only the capped USD notional. Unsupported currencies remain
advisory-only, monitoring remains separate from trade permission, and no Tangem
MCP read, pairing, write, or signing path entered the app.

Execution-integrity follow-up shipped: Celo cycle auto-execution no longer
treats local-stable token units as USD units. `deriveCycleExecutionPlan` now
sizes `amountIn` in raw KESm/COPm/PHPm/cREAL base units from a fresh dated FX
snapshot and floors at token precision instead of widening authority. Funding
sufficiency is checked against the final quote-sized raw input — not the fiat
ceiling — because a favorable live route may require less input. Missing or stale rates,
unsupported currencies, non-USD payment targets, and unfunded balances all
fail closed to advisory. The Guardian loop executes the plan's exact
token-denominated input, and permission accounting independently revalues that
input in USD before checking or recording daily/total spend; an unpriced
funding token cannot execute; the execution record also carries a hard
`maxDebitUSD` bound so sizing/valuation rate divergence cannot widen the
authorized amount.

**Quote-aware Mento execution slice shipped.** November Mento/Celo research
changed the execution posture: V3 FPMM pools are live, but the local-currency
rails DiversiFi currently uses (KESm/COPm/PHPm/BRLm → USDm) still resolve
through legacy Virtual/BiPoolManager pools on Celo. Those rails remain useful
exit liquidity while Mento's V2 deprecation and CDP migration proceed, but a
static fiat rate is not an execution rate. Cycle auto-execution therefore now
revalidates the fiat-sized authority ceiling against the live Mento route
before execution: the route must exist and pass `isRouteTradable`; a live
`getAmountOut` quote sizes the input against the capped USDm output target;
oracle market closure, paused routes, missing routes, and unavailable quotes
fail closed to advisory. When the live pool can reach the target inside the
authority ceiling, the input is reduced so quoted output does not exceed the
protected payment amount; when the pool quote is worse than the fiat-reference
rate, the independent input authority ceiling remains binding and the artifact
records partial expected coverage instead of pretending the target is assured.
Reasoning evidence names hops, pool types, pool addresses, cached route cost,
the FX snapshot date, and which constraint sized the trade. The documented
MarketHoursBreaker schedule (Friday 21:00 UTC → Sunday 23:00 UTC, Dec 25/Jan 1,
and after 22:00 UTC on Dec 24/31) is exposed only as UX/evidence metadata — it
can explain a scheduled reopening, but never substitutes for the live quote.

**Manual one-tap parity shipped.** The default review path now uses the same
live sizing boundary as autonomous execution. `POST
/api/agent/business/cycle-protection-preview` is an authenticated, read-only
preview owned by the signature-derived wallet: it verifies the saved cycle,
fresh FX evidence, live wallet balance, route tradability, final quote-sized
input, expected USDm output, pool type/address evidence, and the constraint
that sized the move. The payment-cycle inspector renders that evidence and
only exposes **Review protection in Exchange** when the preview is executable;
`market-closed`, `trading-paused`, `route-missing`, `quote-unavailable`,
unsupported currency/target, stale FX, and unfunded states fail closed without
an Exchange prefill. Opening a saved payment uses cached wallet auth only, so
it never causes a surprise signature prompt; an explicit retry may sign. A
Guardian cycle proposal's **Review this move** re-fetches the live preview at
tap time and never trusts static swap evidence embedded in the recommendation.
The handoff amount is the exact token-denominated quote-sized input, not a USD
cap treated as a source amount. Exchange still re-quotes before the wallet
signature.

Remaining Mento boundary: neither the autonomous sizing quote nor the manual
review quote guarantees that a later transaction cannot revert if market state
changes before inclusion. Execution still builds fresh Mento calldata at the
swap boundary. Legacy local FX pools are transitional infrastructure and may be
thin or migration-constrained; route type must remain visible in evidence and
unsupported/closed/paused states must stay advisory rather than falling back
to stale fiat arithmetic.

**Next Mento/Celo work, in order.** (1) Extend the payment inspector's live
market/route state into the Guardian journal and timely payment reminders —
the documented market-hours schedule can explain a likely reopening, but live
route/oracle state remains authoritative. (2) Finish token-name
canonicalization: USDm/EURm/BRLm are the current Mento brands, while legacy
cUSD/cEUR/cREAL keys remain compatibility aliases; contract addresses stay
authoritative. (3) Introduce a currency → asset → route abstraction before
adding corridors, because Celo's liquidity strategy is now multi-issuer and
USDT/USDC/Uniswap may matter alongside Mento in some corridors. (4) Monitor
Celo Governance and AP Reserve Foundation execution of the Mento V2
deprecation/CDP migration before relying on legacy local FX pools for new
supply or deeper liquidity. None of these loosen the fail-closed boundary
above.

Remaining measurement before expanding: `cycle_monitoring_enabled` now carries
coarse `cap_coverage` (`partial`/`full`, never the amount). Read whether users
lower the cap, whether a lower cap changes monitoring opt-in and proposal
review, and whether users interpret the cap as per-payment, per-move, or
per-day. Only then consider multi-move coverage schedules, measured eligible
balances, or wallet-specific approval adapters. Tangem remains a possible
approval/execution adapter and separate distribution experiment until its write
schemas, quote terms, lifecycle states, and revocation model are proven.

Remaining: the importer `FinancialStrategy` archetype (config sketch + Shield ring
morph, no new tabs — the archetype lives inside the existing app until demand
forces a split) · graduation-funnel measurement — events are wired
(`graduation_signal_detected`/`_viewed`/`_clicked`/`_dismissed` →
`cycle_report_run`); `pnpm funnel-outcomes` prints the 30-day stage counts,
what's missing is the habit of reading it ·
a GHS on/off-ramp partner (partnered, never built — partner-not-build: we stay
non-custodial intelligence, a licensed rail onboards; see the archived compliance
brief §2) · a rails design partner (LOI)
· the business dashboard + enterprise endpoints behind
`NEXT_PUBLIC_BUSINESS_DASHBOARD_ENABLED`, gated on prior phases proving per-cycle
value. Report engine is USD-targets-only today; generalise when a non-USD-target
cycle is real.

Market evidence, competitor numbers, and the HSP settlement record are archived
with their dates at [`archive/strategy-2026-07.md`](./archive/strategy-2026-07.md)
— figures there are 2024–2026 vintage with no re-verification schedule, so treat
them as dated claims, not current numbers.

## 6 · Instrument lenses

A lens is a state of a tab's existing object, entered through the transition slot
and left via an in-object "←" — preview-only (design-language §5). Shipped:
**Concentration** (Home) · **Stronger floor** (Shield) · **Decision window**
(Exchange, opens only on fresh dated macro beats ≤14 days, never a predicted
direction). Pending: **Reality** (only if the ticket's staples rows prove
insufficient) · **Scenario** (needs a curated dated `scenarios.ts` registry with
asOf + 90-day re-verify before any UI).

## 7 · Verification and open items

- **Macro signal write path — prove it in production.** All five deployed ledgers
  hold **zero** `MACRO_SIGNAL` records (1,610 scanned; only `ADVISORY_HEARTBEAT`
  and `EVIDENCE_MIRROR` families present), so the beats engine has no data source
  yet. Unblocked 2026-09-28: both Firecrawl env vars are in `required-env.json`
  (the deploy gate now fails if either is absent), the key is on the server, all 7
  monitors are registered (ECB, Fed, DeFiLlama yields, stablecoin depeg, STATIN
  Jamaica CPI, T&T central bank, NHC cyclones), the runtime is redeployed, and the
  webhook returns 401 to unsigned POSTs. Signals arrive on monitor schedules —
  exercise on demand with `pnpm rehearse-macro-signal`. The capture playbook
  depends on a real anchored signal.
- **Signal-lens shadow evaluation.** Server-only structured review of public
  macro-source changes is shipped behind `ENABLE_TYPESAFE_SIGNAL_LENS=false`.
  Free and non-authoritative: it records calibrated materiality / category /
  urgency / source-quality comparisons without touching Guardian queueing,
  permissions, or execution. Run the shadow cohort, review precision and latency
  and fallback data, then decide whether to offer a visible opt-in lens — and
  eventually monetise broader coverage, not basic safety. The paired
  Ask-the-World router (`ENABLE_TYPESAFE_ASK_WORLD_SPIKE`) routes skeletons into
  deterministic facts and never invents numbers.
- **0G Data Availability — deliberately not integrated.** Storage-first is the
  architecture: durable evidence bundles and recoverable state snapshots use the
  supported TypeScript Storage SDK. 0G DA is a distinct Go/gRPC product for
  high-throughput rollup-style availability, not a drop-in archival replacement.
  Revisit only with a concrete high-frequency execution-state workload — and never
  describe Storage as DA again (audit finding #1).
- **Yield engine.** Robinhood Earn diligence (7% insured USDG via Morpho, Lloyd's
  cover, non-custodial, Arbitrum Orbit L2) — regulatory posture and USDG
  availability in target markets before wiring; context (2026-10): Uniswap reports
  dominant DEX share for tokenized equities and deep Uniswap deposits on
  Robinhood Chain, UniswapX v3 lists chain 4663 — **watch**, not in-app execution.
  PAXGy (Paxos yield-accruing gold receipt, launched 2026-09-24) — **watch**;
  spot PAXG on Arbitrum remains the commodities leg, do not substitute; revisit
  only if it's live on an executable chain with curated provenance. Alchemy infra
  swap (better RPC + token-balance API could retire the ethers multicall in
  first-load). Parked: ZeroDev (rejoin the wallet/AA track), Dune, Fhenix. Open
  questions: payment auth for vaults.fyi x402 calls (operator wallet vs existing
  rail); resell recommendations per-call or bundled into a tier.
- **Product quality.** axe-core CI pass is unverified from the closed 14-day plan.
- **Comprehension sessions.** Not run yet. Protocol is in
  `product.md` § Comprehension sessions; recruitment is pending. Record consented
  observations verbatim — never invent conversion metrics or completed sessions.

## 8 · Track status

**Closed — archived, do not plan against these:** 0G Bridge buildathon (all five
waves delivered; 0G remains the evidence substrate and the architecture detail is
live in `architecture.md`) · HashKey Horizon (ledger deployed and seeded on chain
177 since 2026-07-10; the APAC savings rail stays behind the "coming soon" banner
until `NEXT_PUBLIC_HASHKEY_LEDGER_CONTRACT` is set, and savings decisions do not
route there before then) · Celo Prezenti · Arbitrum Open House · Future Caribbean
(rail parity, settlement execution, credit-layer embryo and liquidity bootstrap
all shipped; the partner LOI never arrived) · SERV Hackathon Ed. 01 · Qwen
MemoryAgent · Enterprise tier B2B (API-key gateway + audit export shipped; x402
settlement env-gated; no licensing customer) · 14-day product quality plan.
Material: [`archive/`](./archive/), [`history/roadmap-log.md`](./history/roadmap-log.md).

**Still live work, not tracks:** items 1–7 above.

**Codebase rule:** do not delete Arc infrastructure (`ArcAgent`, Curve/AeonDEX
strategies, `use-arc-balance`) — it keeps long-term value at Arc mainnet
independent of any submission.

## 9 · Deferred (correct but wrong timing)

| Task | Why deferred |
|---|---|
| Package split (`@diversifi/shared` → `shared-ai`, `-swap`, `-guardian`, `-data`, `-core`) | ~53K-line monolith will surface circular-dependency nightmares. Revisit at a second team. |
| API versioning (`/api/v1/`) | Zero external consumers; all routes are internal Next.js routes. Add with the first SDK or mobile app. |
| Turbopack migration | Mixing bundler changes with component refactors makes debugging untraceable. Standalone once the codebase is stable. |
| Design tokens (CSS custom properties) | Low ROI for a solo dev; revisit with a second designer or a white-label need. |
| Test coverage expansion | Integration tests for the Guardian loop and onboarding in the next cycle. |
| Active-idle fact promotion (~30s idle) | The live line already rotates facts every 7s; the return-visit lead (≥6h away) shipped instead. Build only if `stamp_press`/share data shows surfaced beats outperform rotation. Ruled out regardless: popups/toasts, countdown urgency, any event fact adjacent to the "Move savings" CTA. |

## 10 · Full-stack money infrastructure — provider map (no commitments)

DiversiFi's product today is savings protection (hold → protect → monitor). The
natural expansion completes the lifecycle: onramp → protect + grow → offramp.
Listed so the integration surface is visible and the decisions stay intentional —
**nothing here is a commitment to a provider.** Deferred because it needs counsel
sign-off and a fee route before a fiat leg makes sense. Card/bank onramps already
ship (Mt Pelerin live; Guardarian env-gated) and the adaptive-funding resolver
sizes them to intent — the remaining UX gap is **corridor mobile money**, which is
exactly what these providers exist for.

| Layer | Target | Priority providers | Why |
|---|---|---|---|
| **Onramp** (fiat → stablecoins) | Kenya, Nigeria, Ghana | Fonbnk (Celo-native, M-Pesa), Kotani Pay (Celo-native), Yellow Card | Closes the "need existing crypto" gap |
| **Onramp** (LatAm) | Mexico, Brazil, Colombia | Bitso, TransFi, dLocal | Maps to Buen Vivir / Global Diversification plans |
| **Onramp** (SE Asia) | Philippines, Singapore | StraitsX, Coins.ph | Maps to Gotong Royong; settles on the APAC rail once activated |
| **Earn / yield** (protocol) | Global | Ethena (sUSDe), Ondo (USDY — already a swap target), Aave, Fluid, Morpho | Turns idle protection into active growth |
| **Earn / yield** (managed) | Global | Yield.xyz, Veda Labs | Alternative if a managed vault suits the UX better |
| **Offramp** (stablecoins → fiat) | Africa, LatAm, SE Asia | Kotani Pay, MoneyGram (Stellar), Yellow Card (Polygon USDC) | Exit to local currency; Kotani does mobile-money cash-out on Celo |
| **Card** | Global | Rain, Wirex, Bridge | Post-revenue; needs a card-issuing partner + compliance |

Compliance posture per provider + dated regulatory backdrop:
[`archive/compliance-competitors-2026-10.md`](./archive/compliance-competitors-2026-10.md).
## 11 · Future work — build phase (Airwallex integration)

This section is the **build-phase plan for the Airwallex integration**, not a product commitment. The current code defaults to 0G / Arc / Arbitrum / HashKey / Caribbean as settlement rails; Airwallex is the new rail to add during the build phase (Oct 27 – Nov 13), and it is the work described in the hackathon submission.

| # | Future work | Where it lives | Success criterion |
|---|---|---|---|
| 1 | **Wire Airwallex global accounts + FX + virtual cards behind the Guardian spend bounds** | `apps/web/`, `packages/shared/`, `config/` | An Airwallex payout API call is made only when the existing `VaultService`/`guardian-loop` caps pass. |
| 2 | **Enforce per-agent capability credentials on-chain via ERC-7710** | `contracts/`, `packages/shared/` | Supplier/agent credentials become on-chain policy, so a compromised agent cannot spend even inside an ambiguous mandate. |
| 3 | **Multi-agent treasury demo** — 3 agents, 1 Airwallex account, limit rebalancing on supplier cost spikes | `apps/web/` demo flow | Uncredentialed agents stop; credentialed agents keep spending after a cost spike. |
| 4 | **Refresh demo-night runbook** to include the Airwallex settlement step | `docs/internal/demo-night-runbook.md` | Demo shows payee credential check → Airwallex FX/card gate → on-chain receipt. |

**Submission framing:** this is a future-work section for the hackathon idea phase. The demo and submission describe the plan; the incremental Airwallex integration is the build-phase deliverable that turns the existing bounded-autonomy agent into a multi-rail settlement product.

## 12 · Walletless front door — the unconnected experience

The culture layer (scorecards, kept-cents, dated events, the confidence poll,
the Guardian's board) was built for walletless top-of-funnel, but the Guardian
tab's watching surface is wired only inside the connected branch
(`AgentTab.tsx` → `ConnectedAgent`). A visitor can walk the entire unconnected
journey and never meet the character that is the product's voice. This section
is the plan to close that gap — all derivation over data that already exists,
no new integrations.

**Ordering rule for this section:** instrument before building (W0 gives the
baseline every later item is judged against), ship the biggest gap first (W1),
then the shareable surface (W2), then memory (W3). W4 stays deferred until
funnel evidence says return visits are the constraint.

### W0 · Funnel baseline — shipped 2026-11-06

Add allowlisted `FunnelEvent` names so the unconnected Guardian journey is
measurable before W1 changes it:

- `guardian_tab_viewed` — props `{ state: 'unconnected' | 'connected', variant: 'example' | 'replay' | 'object' }`
- `guardian_board_opened` — props `{ state: 'unconnected' | 'connected' }`
- `guardian_example_stepped` — props `{ variant, step }` (the walkthrough tap)

Connect taps already fire `walletless_connect_tapped`; board votes already
fire `sentiment_vote_cast`. Acceptance: events appear in `FunnelEvent` from
the unconnected tab; a funnel read shows tab → board → vote → connect.

### W1 · The watching layer, walletless — shipped 2026-11-06

Wire the same observation surface into the unconnected branch of `AgentTab`:

- `useProofFeed()` records → `guardianBeats({ records, cycles: [], planTokens: [], primaryLocalToken: null })` — the existing fallback already yields signal + NGN/KES watch beats with no plan.
- `usePurchaseCycles(null)` returns empty safely — no change needed.
- "What the Guardian watches →" quiet link under the object opens an
  `InspectorSheet` containing `GuardianBoard legs={[]} records={liveFeed?.recent}` — the board's own fallback ranks by fresh signals and imminent dated events.
- Winch/settle and eyes-to-line reuse where they need no wallet state; the
  example walkthrough's three decisions gain the watching → thinking → acting
  framing only where it doesn't fabricate a live claim.

Design constraint (design-language §5): morphs, never appends — the board is
an inspector sheet, beats live in the object's reading/status slots, and the
unconnected object keeps one job (demonstrate → connect CTA). Acceptance:
unconnected tab shows dated beats and the full board incl. the poll; no
wallet-gated hook runs; `legs={[]}` path covered by tests.

### W2 · Public confidence readout — shipped 2026-11-06 (OG card shipped same day)

The poll's tallies are already public per currency (`SentimentVote`, indexed
by `code`, 180-day TTL). The new surface is the cross-currency readout:

- Extend `/api/sentiment` (or a sibling route) with an aggregate read: per-code
  tallies + totals + `asOf`, no session id required.
- Render as a dated block — candidate homes: `/country` index top, or a
  board-adjacent strip. Disclose N per row; below a minimum-N threshold show
  "too few votes to read" rather than a percentage of three.
- Register stays "vibes, not a market" — never "index", "sentiment score", or
  anything implying a tradable signal. Date-stamp; tallies drift because
  re-votes upsert.
- Shareable by construction: `/api/og/sentiment-card` (nodejs runtime — the
  only data-backed OG route) renders the top tallies with the same min-N
  rule; `/country`'s og:image now points at it, so every share of the index
  carries the live public mood.

Acceptance: a dated public readout with disclosed counts; honesty footer
preserved; no geo-gate regression vs. the poll's current posture.

### W3 · Return-visit greeting — shipped 2026-11-06 (as a LiveLine lead beat, corridor grammar)

Extend `lib/since-last-visit.ts` (already the app's quiet memory — Home delta,
Shield alignment) with a Guardian snapshot of the shown beat keys. On
unconnected mount, if the snapshot is ≥ `MIN_SNAPSHOT_AGE_MS` (6h) and a beat
key is new, the LiveLine gains one `Since {elapsed} ·` lead beat — the
corridor's own return-visit grammar, not a separate status-tier line.
Storage-blocked or demo → renders nothing.

Acceptance: the line only appears on a real delta; never invents a change;
reduced-motion safe; covered by `since-last-visit` tests.

### W4 · "Watch this money" — deferred

Session-scoped watch list (localStorage) reordering the board. Deferred: the
walletless replay already keys on `currencyCode`, so implicit watching exists;
build only if W0–W3 funnel data shows board engagement without return visits.

### W5 · Board-pointer beat — shipped 2026-11-06

The board's only walletless affordance was a quiet link under the LiveLine —
discovery was the funnel's weakest link. One appended beat
(`board-reads`, "The board — kept-cents, dated events, the mood poll") joins
the rotation: names contents, no counts, always true. `board-*` keys fall
through `beatImpulseForKey` to `settle`, which has no Guardian mood — the
pointer isn't news, so the object doesn't react. First-time visitors see it
at ~14s; return visitors at ~21s.

Measurement pairs it with `guardian_board_pointer_shown` (once per mount,
via `onBeatChange`) so pointer-impression → `guardian_board_opened` is
computable. No board-open tracking in the snapshot — that's machinery for a
hypothesis not yet measured.

### W6 · Chat funnel + Home density — shipped 2026-11-06

User feedback surfaced two structural gaps: a first-time visitor never saw
the Guardian *tab* (Simple mode hides it — the FAB chat is the walletless
Guardian surface, and it was 500ing on a citizen-sdk/lz-string ESM interop
crash, fixed in `0d59c6bf`), and Home read as too many text layers.

- **Chat funnel.** `guardian_chat_opened` fires once per drawer-open
  transition (`AIConversationContext.setDrawerOpen`); `chat_send`,
  `chat_done`, `chat_error` now carry `state: connected|unconnected` so
  the walletless first-touch funnel is segmentable. The real top-of-funnel
  for Simple-mode visitors is now measured.
- **Home density.** `CurrencyMomentCard` no longer stacks the benchmark +
  horizon control row under the resting reading — comparison is L2
  exploration, so the controls moved into `CurrencyStoryInspector` as a
  "Your reading" section (`ReadingControls`, same segmented + coin
  motifs). The artefact still states the selection in its subline; the
  money/goods toggle stays inline because it is fused to the consequence
  sentence. `/currency/[code]` remains the deep what-if surface.

### W7 · The board performed — spec 2026-11-06

User feedback: the watching board must not be a drawer that expands the
viewport — no cards, no verbosity. The board occupies **time, depth, and
replacement**, not vertical space:

- **Time — board facts join the line.** Imminent dated events
  (`SCHEDULED_EVENTS`, ≤45d, max 2) become `coming-*` beats in the
  walletless LiveLine — `boardEventBeats` in `lib/live-lines.ts`. They
  carry the `coming` impulse → alert mood + lift: the Guardian notices
  what's approaching on its own timing, then yields. This is the
  agent-initiative layer — dated, sourced, rare.
- **Replacement — the reading becomes the board.** "What the Guardian
  watches →" no longer opens an `InspectorSheet`; it swaps the
  `instrument-reading` slot to `GuardianWatchView` — a compact typographic
  list (≤4 rows: flag, money name, kept-cents, provenance), no cards. The
  lead row is *narrated*: per-character masked rise (`CHAR_STAGGER_S`,
  HeadlineReveal grammar) as the Guardian reads it aloud; the mascot
  holds `thinking`. Rows 2–4 stagger-fade. "Full board →" still reaches
  the real `GuardianBoard` deck in the inspector sheet — the deep
  surface, one tap behind.
- **Depth — nothing expands.** The view is bounded (~4 lines + footer);
  the CTA never moves. Fold away returns to the reading. Beats still
  while open (`watchingAlive` already false on `boardOpen`).

Funnel unchanged: `guardian_board_opened` fires on entering the inline
view; `guardian_board_pointer_shown` still pairs with it. Deferred: the
coin-flip board (object-as-deck) — prototype only if performed beats
prove too ephemeral; agent-initiated spotlight interruptions beyond the
beat rotation.

Acceptance: no `InspectorSheet` for the board's first open; rows are
text, not cards; reduced-motion renders the final state; `coming-*`
beats classify to the alert signature; tests cover view + full-board
deck hand-off.

