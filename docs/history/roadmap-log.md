# Roadmap Log — historical waves & file deltas

### Documentation consolidation: close the event layer (2026-11-27)

The project-facing documentation now separates the product from completed
event work. The root README is a concise product entry point; the dated
HackMeridian Stellar evidence moved into
`archive/submissions/hackmeridian-2026-10.md`; the HackMeridian and
TrendSpider track records are closed; `archive/tracks/CLOSED.md` records
what remains load-bearing and what is dormant; and Airwallex is framed as
deferred provider evaluation rather than an open event build phase. Brand
asset operations remain in `design-language.md`, while detailed Stellar
operational IDs stay in `reference.md`. Documentation index rows were
shortened so archive material is discoverable without becoming roadmap.

### Tangem Build Night: private tool discovery (2026-11-27)

Event material for the Tangem Build Night workshop — details in the
[working doc](../tangem-build-night.md). Not core roadmap.

- The `examples/tangem-build-night` rehearsal gained an opt-in, local-only
  OAuth path: `tangem:preflight` (client-identity check, one HTTPS GET max,
  no pairing) and `tangem:discover` (real pairing → sanitized `tools/list`
  catalogue, `tools/call` never sent) via the pinned `mcp-remote` bridge +
  official MCP SDK. The demo page stays offline by default; the in-page
  private read and the anonymous 401 diagnostic remain behind
  `TANGEM_LIVE_READ` / `TANGEM_LIVE_CHECK`.
- **56 focused tests pass**, including two loopback protocol cases that run
  the real bridge against a fake OAuth issuer + MCP server using a
  provider-issued *test* client ID — protocol coverage only: not live
  Tangem evidence, and not proof that a hosted client-metadata document is
  accepted.
- One attempted pairing run (26 Nov) verified only that a temporarily
  published client-metadata document was reachable and the local callback
  listener opened. The attempt did not confirm receipt of an authorization
  code, successful sign-in, or tool discovery. No wallet value or quote was established.
- The default client metadata document remains unpublished: remote
  preflight on 2026-11-27 01:35 UTC → `GET
  https://diversifi.persidian.com/.well-known/diversifi-mcp-client.json` →
  **404**. The asset ships at
  [`apps/web/public/.well-known/diversifi-mcp-client.json`](../../apps/web/public/.well-known/diversifi-mcp-client.json)
  pending publication; alternatives are `TANGEM_MCP_CLIENT_ID`
  (provider-issued) or `TANGEM_MCP_CLIENT_METADATA_URL` (operator-hosted).

### One metal table, every carrier (2026-11-11)

The medallion shipped as the share artefact's object and immediately
exposed two coherence breaks it created: the link preview still drew two
flat `tokenColor` circles, and the product's most-used coin — `Coin` —
minted its own radial gradient from an accent and never visited the
foundry table. Closing those meant making `lib/foundry.ts` the single
source for metals *and* relief *and* weathering *and* geometry, then
carrying it outward.

- **`/api/og/postcard` strikes the same medallion.** Three probes
  established what satori actually renders: inline `<linearGradient>` with
  `url(#id)` fills works (userSpaceOnUse and objectBoundingBox),
  `stroke-dasharray` / `dashoffset` / `transform` / `opacity` work, a
  component returning a fragment inside `<defs>` renders *nothing*, and
  every `<div>` with more than one child needs an explicit `display` or
  the route throws ("empty reply from server"). So the OG writes its own
  gradients from `FOUNDRY_METAL_STOPS` under the same `metalPaintId` keys
  the browser carriers use, and the reeding is real dash geometry — 44
  nicks cut by `medallionReed()`, the same function the SVG carrier calls.
  `textPath` is unsupported, so the engraving sits beside the object.
- **`Coin` is now struck, not tinted.** A `token` prop takes the metal from
  the table and the weathering from the curated depreciation record; a
  `material` prop strikes a coin that is hardware rather than money.
  Coins with no token behind them (steps, archetypes, flags) keep their
  accent — the table claims metals, not every coloured disc.
- **The first patina pass failed the foundry's guardrail out loud.**
  Verdigris stroke circles
  around the rim rendered as a green edge on a 112px coin: mould, not
  weather. Removed. A coin's weathering is now a hue shift across the face
  stops and the relief (`patina × 0.14` toward `FOUNDRY_VERDIGRIS`), with
  the inner ring and gloss fading as it accrues. The arc's full overlay
  stays only where the object is large enough to carry texture.
- **`wear` and `patina` are different claims and stay separate.** A
  scrubbed reading still dulls the face it is showing (`coinWear` → gray
  desaturation + rim nicks); the drift record still weathers the metal.
  The regression test asserts both, and that a machined leg never tarnishes.
- **The Exchange scale is one metal.** Bar, post, base and the pivot coin
  were `bg-gray-400` / `white/25` wireframe; they are machined now
  (`metalGradientCss('machined')`, `to right` down the round post, a
  gradient-filled base triangle). What the beam weighs keeps its logo —
  the coins are the money, not the instrument — so the settlement ✓ stays
  emerald: it is the stamp doorway's affordance, and re-metalling it would
  trade a real verb for a material pun.
- **The Guardian's belly coin is the noble metal.** `guardian-mark.ts`
  reads `FOUNDRY_METAL_STOPS.noble` + `reliefFor('noble').light` instead of
  a hardcoded `#fcd34d → #f59e0b` ramp, and `GUARDIAN_PALETTE.ring` is gone
  with the second source of truth it was. `tsx` resolves the foundry's
  `@/config` chain, so the raster export still shares the mark's geometry
  — `pnpm render-guardian-assets` regenerated icon/preview/splash/embed.
  The SVGator builders take the same feed (`scripts/svgator/lib.ts` calls
  `metalPaint('noble')` + `NOBLE_COIN.ring`), so the animation documents
  are authored from the table too. The three brand SVGs already in
  `docs/assets/brand/` still carry the old ramp: they are SVGator exports,
  and regenerating them means the SVGator MCP render, not a local script —
  so they are stale until someone re-exports rather than quietly wrong.
  `GUARDIAN_PALETTE.gold` stays: the loop and sticker builders use it for
  brand strokes, which are a colour, not a metal.
- **Home reads the table too.** The ledger coin stage and the currency
  moment's hero + benchmark coins take `token`; the legend dot takes
  `metalMidFor`. Home's holdings strip keeps region colours — it is a
  legend, and a region→currency mapping is not something to invent here.

**Measured in the browser** (agent-browser, dev server, 1440×900). Home:
the NGN hero coin is living copper against a machined benchmark, no green
edge at 2× zoom. Exchange: the bar's computed background is
`linear-gradient(rgb(228,233,238) 0%, rgb(173,185,197) 50%,
rgb(124,137,150) 100%)` in both themes — light mode keeps it because the
previous `gray-400` was the same metal by accident. `curl` on the OG
route: `moved` renders the verdigris-edged copper band with a steel core
and the rim hallmark; `watching` inverts to a steel band with a copper
core and the ghost channel.

**Still intent, not code:** § The chronology's "strikes accumulate on the
rim" is one strike per settlement today (`strikeKey` re-punches, it does
not add). The ledger's decision count is a real counter, but putting it on
a *shared* image would claim the recipient's own history — so the
accumulation stays unwritten rather than fabricated.

Files: `lib/foundry.ts`, `components/shared/FloatingCoins.tsx`,
`components/shared/StruckMedallion.tsx`, `components/shared/AllocationRing.tsx`,
`components/shared/guardian-mark.ts`, `components/shared/GuardianMascot.tsx`,
`components/swap/PairStage.tsx`, `components/tabs/overview/HomeLedgerStage.tsx`,
`components/tabs/overview/CurrencyMomentCard.tsx`,
`pages/api/og/postcard.tsx`, `scripts/svgator/lib.ts`,
`apps/web/public/{icon,preview,splash,embed-image}.png`.
Tests: `FloatingCoins.test.tsx` (+6), `StruckMedallion.test.tsx` (8),
`GuardianMascot.test.tsx` (20, coin assertion now reads the table),
`PairStage.slow.test.tsx` (51).

Verified: `tsc --noEmit` clean (root config, so `scripts/` too), eslint
clean on the touched files. Full Vitest during the work: 3,492/3,493
across 376 files — the one red a 15s timeout in
`ProtectionTab-custom-reload.test.tsx` that passes in isolation, the same
load-contestion class as the documented `NotConnectedState` flake. The
pre-push gate then ran the whole suite green: 3,493/3,493 across 376
files. Re-run after the final wear-stop and SVGator builder changes:
`FloatingCoins` + `GuardianMascot` + `StruckMedallion` 44/44, slow
`PairStage` 51/51, slow `ExchangeTab` 38/38.

### The share artefact gets its own object: a struck medallion (2026-11-11)

The postcard had no object — it opened with two `TokenIcon`s and an arrow,
the smallest possible telling of the one story a shared link exists to
tell. An attempt to answer that with a Lottie corridor scene was
withdrawn after review: measured against the product it shared no palette
(0/20 colours), carried 23 scenery layers, and twinkled — a fourth physics
primitive the foundry never authorised. What shipped instead is built
from the material system the app already owns.

- **`StruckMedallion` — one coin, two metals.** The band is the origin's
  metal, the core the destination's, so the face *is* the conversion. Both
  halves fill from `FoundryDefs`, the same paint servers Shield's plan ring
  strikes its legs with, chosen by `foundryMaterialFor` — a medallion metal
  and a ring leg cannot drift apart.
- **Weathering had to be re-derived, not invented.** The first pass greyed
  the copper toward `#9CA3AF`; `AllocationRing` weathers living metal with a
  `#41705B` verdigris overlay. The medallion now uses that hue and scales it
  to `patinaFor × 0.3` rather than the ring's `× 0.8` — § The foundry's
  guardrail is that patina is a whisper, and at 0.8 across a face-width band
  the metal read as dirty.
- **The strike lives on the rim.** A checkmark filling the core read as a
  UI tick pasted on a coin. § The chronology puts strikes on the rim
  ("strikes accumulate on the rim"), so the mark is now a small depression
  at the foot — three lips (lit, shadowed, floor) along one path — opposite
  the legend, and the core stays the destination's polished field.
- **`watching` is an absence, not a lie.** The rim slot renders as the
  ghost inlay; nothing is punched that did not occur.
- **Machined metal got its engraving back.** § The foundry defines machined
  as "tight engraving, no patina"; a flat steel core was reading as glass,
  so the field carries concentric hairlines. Solid lines only — a dashed
  ring there would read as the app's own ghost state.
- **The legend keeps canonical casing** (`NGNm → USDm`); the first draft
  uppercased it into `NGNM`, which the token-symbol convention forbids.
- **Motion is one ceremony, bound to a cause.** Settle (`springSoft`) →
  punch (`drawIn`, +0.26s) → the band rings once → stillness. It plays on
  arrival or when `strikeKey` changes, never idle and never on a timer;
  reduced motion mounts the finished, already-struck object.
- **Two fixes kept from the withdrawn thread:** the card scopes `dark` on
  its own root (a light-theme recipient was reading navy seal ink on a navy
  field), and the picture is fluid rather than a fixed canvas.

**Measured in the browser** (agent-browser, dev server, 430×1000).
`/postcard/NGNm/USDm?m=moved`: the object renders at 248px inside a 288px
content box, band fill `metal-living-*` with the verdigris overlay at
opacity 0.299 (`patinaFor('NGNm') × 0.3`), core `metal-machined-*`, three
mark paths at the foot. `?m=watching`: mark absent, two ghost-channel
paths. `/postcard/USDm/BRLm`: band `metal-machined-*`, no overlay, core
`metal-living-*`. Reduced motion (`set media dark reduced-motion`): the
struck object lands complete, shock ring not mounted.

**Known gap, deliberately not bundled:** `/api/og/postcard` still draws the
old two-circle pair, so the link preview no longer matches the page's
object. Satori has no SVG paint servers or dash geometry, so the medallion
needs its own faithful port rather than a div approximation.

Files: `components/shared/StruckMedallion.tsx` (new),
`pages/postcard/[from]/[to].tsx`, tests in
`components/shared/__tests__/StruckMedallion.test.tsx` (8). Docs:
`design-language.md` § The foundry carrier + § Motifs have owners (the
share artefact now owns a motif, displacing nothing).

Verified: `tsc --noEmit` clean, eslint clean on touched files, full Vitest
3,488/3,488 across 376 files, slow tabs 303/303 across 9 files.

### Home's coin stage learns to read the ledger, and the floor learns to hold (2026-11-10)

The previous entry closed with two numbers: Shield's pill row and page still grew
**21px** on `Verify`, and Home grew **186px** because it had not been morphed at
all. Both are closed here, and the second is the one that mattered — Home is the
tab a first-time visitor lands on.

- **Shield's floor holds the object, not the control.** The reserved slot is the
  reading, and the pill row rides *below* it, so the control keeps its own height
  and the legend's row cap comes from the plan legend it replaces (`maxLegs` from
  the ring's own leg count) — the 21px is gone. Two `exhaustive-deps` gaps found
  on the way were real staleness, not lint noise: neither Shield file recomputed
  `ledgerViewFrom` when its shape changed (`shape` connected, `ringCompact`
  walletless), so switching plan↔picker↔compare kept a stale arc cap.
- **A band with nothing to read withdraws its pill.** Walletless Shield offered
  `Live` over an empty slot — `shieldBeats` yields nothing without feed records
  or a watch stamp — so the pill now appears only with a reading behind it
  (`liveBandOffered`), and the ledger is the one door that always has.
- **Home's `Verify` rewrites the coin stage.** `HomeLedgerStage` puts the two
  tokens the read window named most where the local and benchmark coins were,
  the window's count where the delta was, and the ledger's own rows where the
  consequence line was — same grid, same `COIN_BASE_PX` (now single-sourced in
  `overview/moment-stage.ts`, shared with `CurrencyMomentCard`), only the
  measure changes. Below it the band keeps the staged verdict: seal, the
  Guardian's last public record, the count of decisions on one shared ledger,
  then the two doors.
- **The holdings strip survives the band.** Extracted from `HomeRiskTheater` as
  `HomeHoldingsStrip` so the presenter can keep it mounted while the stage above
  it reads something else: what belongs to the user is not part of the reading.
  It also removed the ~200px of reserved air the morph first left.
- **Walletless Home has a trust door.** `NotConnectedState` carried no `Verify`
  at all — the first tab a visitor reaches was the one tab that could not show
  the ledger. The ledger is public, so the same band and the same morph run
  without a wallet.
- **`humanizeLedgerAction` translates `KIND:SUBTYPE`.** Records actioned as
  `MACRO_SIGNAL:FX_MOVE` rendered their raw enum in the ledger legend,
  `LiveProofCard` and the verdict ("macro signal:fx move"); each part now maps
  through the label table.

**Measured in the browser** (agent-browser, dev server, 1440×800, geo Lagos).
Walletless Home, Story↔Verify: coin stage top `y 119 → 119`, pill row `y 694 →
694`, page `963 → 963`. Connected (sample plan, Nigeria selected): the 682px
theater (strip 140) becomes ledger 312 + strip 140 + verdict 243, pill `y 878 →
878`, page `1135 → 1135`. Two honest residuals: the floor is measured, so it
learns — the first switch to a denser band settles once (37px walletless) and
every switch after moves nothing; and connected Home's pill row sits at `y 878`,
below an 800px viewport, because the coin stage alone is 682px tall.

Files: `tabs/overview/{HomeLedgerStage,HomeHoldingsStrip}.tsx` + `tabs/overview/moment-stage.ts` (new),
`tabs/overview/{ConnectedOverview,NotConnectedState,HomeRiskTheater,CurrencyMomentCard}.tsx`,
`tabs/ProtectionTab.tsx`, `tabs/protect/ProtectionNotConnected.tsx`,
`constants/proof-feed.ts`, deleted `tabs/overview/HomeVerifyBand.tsx` (its two
branches collapsed into the staged panel), tests in `tabs/overview/__tests__`,
`tabs/protect/__tests__`. Docs: `design-language.md` §5 rail 2 + §7 chain-agnostic
trust, `AGENTS.md` trust bullet. Verified: `tsc --noEmit` clean, eslint clean on
touched files, full Vitest 3,480/3,480 across 375 files (the two names that went
red in a partial run — `NotConnectedState`'s CountryPicker dismiss and
`ProtectionTab-custom-reload` — passed in the full pass), slow tabs 185/185.

### Shield and Home join the presenter grammar, and Shield's ring learns to mean the ledger (2026-11-10)

The Exchange entry above left two tabs out of contract. Reviews of the
fold found the reason: what shipped was a **slot-swap, not a morph**.
`InstrumentShell` has no controls slot, so a band's content and its pill
row rendered inside the object's column *below* the object, nothing
reserved the height, and every band switch reflowed the page — Shield's
coins climbed ~200px when `Verify` opened. The rule was already in §5
("modes transform, never append"); the implementation had not honoured
it. This wave fixes the grammar first, then the object.

- **Shield and Home are presenters.** `ProtectionTab` /
  `ProtectionNotConnected` present `Live | Guardian | Verify` and
  `ConnectedOverview` presents `Story | Settings | Verify` through the
  same `StageBands` control Exchange learned — one reading slot, one pill
  row, active pill = exit, floor band = the resting reading, a band with
  nothing to read withdraws its pill.
- **The plan's verdict joins the object.** Shield's status is now a
  `StatusBadge` punched into the ring header (`statusBadge`), and the
  `Verify` band replaces it with `VerifierSealChip` — so the object wears
  the verdict it is currently making. `ShieldStatusTier` and
  `UnconnectedStatusTier` are **deleted**; neither tab has a foot tier in
  either state, and the since-visit line became a `Live` band line. Two
  surviving foot links went with them: "Explore this plan with Guardian"
  (the Guardian pill is that door) and "How confident are you in the
  naira? →" (the coin's Story ↗ is).
- **The ring re-slices into the ledger.** `ledgerViewFrom`
  (`lib/shield-ledger-view.ts`) buckets the read window by canonical
  token — aliases folded through `canonicalToken`, so `USDm` and `cUSD`
  are one arc, tail folded into a quiet `Other` past `MAX_LEDGER_ARCS` —
  and `ProtectionPlanRing` draws those as its slices: same metals, same
  hatching, one arc per token the ledger decided about, sized by that
  token's share of the window. The hole counts the ledger's own
  `stats.totalRecommendations` (tweened, not snapped), the legend rows
  read decisions instead of allocations, and an unreadable feed leaves
  the plan on screen — fail closed, never an empty ring. The flip verb,
  the projections footer and the plan controls all withdraw for the
  ledger reading; band-local arc selection belongs to the reading, not to
  the tab's slice machinery.
- **The stage gets a floor.** `useReservedHeight` holds a slot at the
  height it measured at rest while another band fills it, so a band that
  swaps in shorter can't pull the tab up under the user's thumb.

**Three defects the fold's verification pass missed** — each invisible
because no suite reached the path:

1. `useReservedHeight` was called *after* Shield's loading early-return,
   so the first loaded render ran more hooks than the skeleton render:
   `Rendered more hooks than during the previous render` — a crash for a
   connected visitor on first load. Moved above the return and covered by
   a `ProtectionTab` test that renders skeleton → loaded; restoring the
   old order reproduces the exact error.
2. `lib/__tests__/shield-ledger-view.test.ts` was red and never run — it
   sits outside the two suites the pass covered, and its fixture used
   `USDC` where the alias is `USDm`, so the arc it asserted could not
   fold.
3. `ProtectionNotConnected.slow` mocked `VerifiedEvidence` without the
   new `VerifierSealChip` export.

**Measured in the browser** (agent-browser, dev server, sample plan,
1440×660): the ring's origin is fixed at `201,119` across Live→Verify and
exit returns the identical footprint. Residual: the ledger legend carries
5 rows where the plan carries 4, so the pill row and page still grow
**21px** — a floor only stops a band shrinking, never one growing. Home,
not yet morphed, grows **186px** on the same switch, which is the defect
in its original form.

Files: `components/shared/StageBands.tsx` (new), `hooks/use-reserved-height.ts` (new), `lib/shield-ledger-view.ts` (new) + its test, `tabs/protect/{ShieldVerifyBand,ShieldGuardianBand}.tsx` (new), `tabs/protect/ProtectionPlanRing.tsx`, `tabs/protect/ProtectionNotConnected.tsx`, `tabs/ProtectionTab.tsx`, `tabs/overview/{ConnectedOverview,CurrencyMomentCard}.tsx`, `shared/VerifiedEvidence.tsx`, `swap/SwapInterface.tsx`, deleted `tabs/protect/ShieldStatusTier.tsx` + `shared/UnconnectedStatusTier.tsx` (+tests), tests in `tabs/__tests__`, `tabs/protect/__tests__`, `tabs/overview/__tests__`, `lib/__tests__`. Docs: `design-language.md` §5 rails 2/5/8 + primitives table, §7 chain-agnostic trust, `AGENTS.md` trust bullet. Verified: `tsc --noEmit` clean, eslint clean on touched files, full Vitest 3,479/3,479, slow suite 303/303.

### The Exchange stage becomes a presenter, the verifier an object (2026-11-10)

Follows the same-day "verifier becomes a mode of the marquee object"
entry, and answers two reviews of it: the resting card still collected
foot links ("FX netting: match currencies directly", "Explore a sample
plan"), and the verifier opened on its plumbing — five chain chips,
three hex strings and a hash field the visitor had no way to fill.

- **Four-band presenter.** `SwapInterface` replaces the strip-under-the-
  stage arrangement with one reading slot + one pill row:
  `Story | Pairs | Journey | Verify` (`StageBands`, `stage-band-<id>`).
  `Story` is the floor and the exit; the corridor line, the
  `StoryPairStrip`, the journey rail and the verifier are now states of
  the same slot instead of three blocks stacked below the beam. `Pairs`
  earns a pill only when the curated dataset has stories for the pair;
  `Verify` withdraws once a wallet connects.
- **Verifier: verdict → check → hex.** `VerifiedEvidencePanel` gains
  `presentation="stage"`. The verdict is the face — seal (Rive at 72px
  stage / 40px inline), the Guardian's last public record, the count-up
  of decisions on one shared ledger — with two doors beneath it:
  `Check a receipt →` prefills that record's hash and derives its chain
  (verifying is a tap, not a typing task), `Technical detail` keeps the
  network dots, addresses and `Guardian #1` — the only place hex appears.
  `← Verdict` closes both. The status-rail `inline` presentation is
  unchanged. Fail-closed copy: "Nothing has settled on the ledger yet"
  when the feed is empty, "the chain hasn't confirmed this receipt" when
  the RPC check doesn't land, "Showing the last read, not a fresh one"
  when stale. The Agent tab's verify view uses the same `stage`
  composition.
- **The foot tier is gone.** Walletless Exchange renders no `status` at
  all. Netting reaches the visitor from the pair inspector's **Match**
  tab; the decision-window prompt rides *inside* the story reading that
  describes it (`PairStage` `decisionDoor`, threaded through
  `SwapTab`/`SwapInterface`) so the lens stays reachable with no footer;
  acting still supersedes verifying (any intent that wakes the ticket
  closes the verifier).
- **Sample plan is app chrome.** `AppHeader` gains `SamplePlanToggle`
  beside the balance eye — one global control, `aria-pressed`, walletless
  only, and it renders nothing outside `DemoModeContext` rather than
  throwing. Removed from Home, Shield, Exchange and the Guardian foot
  tiers (it is an app-wide state, not a per-tab hand-off).
- **Tests:** `AppHeader.test.tsx` gains the 4-test switch describe;
  `ExchangeTab.slow` asserts the foot tier is gone and that the door
  rides in the stage; `ProtectionNotConnected.slow` updated for the
  removed demo link. The Stellar network test was fixed on the way (it
  queried a `role="group"` label; the control renders pills — click
  `Stellar testnet`).

Not done: decision #2's "object scales into freed space" — with the strip
and rail folded into bands the resting card has slack, and the beam does
not yet grow into it. Open pending the pixel review.

Docs: `design-language.md` §5 (motif owners, unconnected morph, Exchange
lens order), §7 Placement; `AGENTS.md` chain-agnostic-trust bullet;
`exchange-instrument.md` (stage composition, trust band, journey band).
Verified: `tsc --noEmit` clean, eslint clean on changed files, full suite
3476 passed across 375 files, plus `ExchangeTab.slow` 38,
`ProtectionNotConnected.slow` 37, `SwapInterface.slow` 36 and a broad
45-file/611-test run; screenshots at 1440px reviewed for all eight
surfaces.

### The verifier becomes a mode of the marquee object (2026-11-10)

Design-contract wave following the Guardian presenter control (e1f17250).
Three fixes, all in the same direction — the tab's object is what
changes, never what grows:

- **Trust as mode, not accordion.** Both walletless trust surfaces used
  `VerifiedEvidence`'s height accordion, which pushed the viewport open
  below the card. `VerifiedEvidence.tsx` split: `VerifiedEvidencePanel`
  (the disclosure without the chrome) + `VerifiedEvidence` (trigger +
  accordion, unchanged for connected rails). Exchange's resting pair
  stage now carries one centered caption line with a `Verify evidence`
  verb; tapping it swaps `PairStage` itself for the panel
  (`stage-verifier`) with `← Pair` as the exit — the same morph the
  ticket uses, and any intent that wakes the ticket closes it. The
  Guardian's presenter control gains a third pill, **Verify evidence**,
  which rewrites the reading slot the way the board and example pills do
  (active pill = exit; `setVerifyMode(false)` on board/example pills,
  address change, and hand-off). The unconnected Guardian and Exchange
  shells no longer pass a trust rail. `UnconnectedStatusTier`'s docstring
  records the rule: a tab whose first object hosts the verifier passes
  `trust={null}` — Shield keeps the tier.
- **CTA beneath the beam.** `PairStage` renders
  `instrument-composition pair-stage is-stacked` (new CSS: centered flex
  column, `max-width: 34rem`, centered `.instrument-reading` and
  corridor line) so "Explore this move" / "Move savings" sits under the
  money-balancer instead of beside it.
- **Network toggle is a connected control.** `ExchangeTab` drops
  `Wallet networks` / `Stellar testnet` when there is no wallet — the
  visitor has no wallet network to pick. Tests in the
  "Exchange network selector" describe now connect a wallet.

Also: `FunnelEvent` gains `guardian_example_opened` (the walletless tab
lands on the board, so opening the labelled example is its own tap).
Docs: `design-language.md` §7 Placement, `AGENTS.md` chain-agnostic
trust bullet, `exchange-instrument.md` (stage composition, verifier
mode, connected-only selector). Verified: `tsc --noEmit` clean, eslint
clean on changed files, full suite 3463 passed (the three failures were
the known full-suite timing flakes plus the allowlist entry, each green
on re-run), `SwapInterface.slow` 36/36, `ExchangeTab.slow` +
`PairStage.slow` 90/90, `AgentTab-unconnected` 10/10; screenshots at
1440px and 390px reviewed in-browser.
**Repo warning:** this repo has no Prettier config and HEAD is not
Prettier-clean (lines up to 301 chars, mixed quote styles) — running
`prettier --write` on an existing file produces ~1900 lines of churn.
Format by hand or don't format.

### Guardian film, currency cards, foundry reel and sticker pack (2026-11-09)

Four new off-app SVGator families under `docs/assets/brand/`:
`film/guardian-loop-{16x9,1x1}.mp4` + `guardian-loop.svg` (~590 KB /
456 KB / 94 KB — the full Guardian loop in 12.5 s, composed
modes-transform-never-append: the gauge becomes the ring, the −60%
hands off to the NGN leg's label, everything clears for the end card);
`cards/<code>.mp4` ×10 (4.5 s each, generated from the curated 5-year
vsUSD figures in `currency-risk.ts` + `CURRENCY_RISK_DATA_AS_OF` — a
static render, regenerated on each dataset review; coin area =
purchasing power via `√kept`, textured `patinaFor` verdigris); `foundry/` reel (7 s, four coins with
clipped sweeps/glints); `stickers/` ×6 (seamless ≤3 s loops). Sticker
WEBMs carry real alpha — `ffprobe` reports `yuv420p` because VP9 alpha
is a side channel; `ALPHA_MODE=1` is the marker (verified by overlaying
frames on white). Hard-won SVGator fact: `transform.origin` is both
pivot *and* the position of local (0,0) — appending origin keyframes to
a statically-positioned element teleports it unless the first key seeds
its static origin. Later the same day all rendered binaries were moved to
Lens Grove storage (`chain_id=1`, immutable) to keep the repo lean — only
SVGs and `scripts/svgator/` generators stay tracked; upload map in
`.perch/svgator-lab/lens-manifest.json`, local mirror in
`.perch/svgator-lab/final-media/`.

### Animated Guardian brand assets via SVGator (2026-11-09)

The mark now has produced motion for surfaces that can't run the app's
own animation stack: `docs/assets/brand/guardian-wake.svg` (4,387 B
CSS-animated SVG — eyes power-on, blink, glance, coin shine, 2400ms,
once, `forwards`), `guardian-wake.png` (93,220 B animated PNG, 512²
30fps), `guardian-og.svg` (3,598 B CSS SVG — emergence + eyes, 3000ms)
and `guardian-og.mp4` (35,620 B, 1200×630 h264), with copies in
`apps/web/public/brand/`. `index.tsx` gained `og:video` tags pointing at
the MP4 (og:image/twitter unchanged). Every SVGator CSS export carries
an appended `@media (prefers-reduced-motion: reduce)` rule that lands
viewers on the final pose — `animation:none` would freeze on keyframe-0
(eyes shut, mark invisible). Keyframes were hand-set in the editor and
re-keyed through SVGator's MCP connection. The "Stamp press" seal stayed
in code: SVGator flattens `<textPath>` to straight text on import, so
rim text can't be authored there. Off-app media only — the app still
owns motion via framer-motion/Rive. The PNG/MP4 binaries (and the copies
in `apps/web/public/brand/`) were later moved to Lens Grove storage to
keep the repo lean; `og:video` now points at the Grove gateway URL and
the upload map lives in `.perch/svgator-lab/lens-manifest.json`.

### The board performed — plan §12 W7 (2026-11-06)

User feedback: the watching board must not be a drawer expanding the
viewport — no cards, no verbosity. The board now occupies time, depth,
and replacement, not vertical space:

- **Time.** `boardEventBeats` (`lib/live-lines.ts`) performs imminent
  `SCHEDULED_EVENTS` (≤45d, max 2) as `coming-*` beats in the walletless
  LiveLine — dateline grammar ("Oct 4 🇧🇷: Brazil general election"),
  alert signature via the existing impulse map. The Guardian notices
  what is approaching on its own timing, then yields.
- **Replacement.** "What the Guardian watches →" no longer opens an
  `InspectorSheet`; it swaps the `instrument-reading` slot to
  `GuardianWatchView` (`components/agent/GuardianWatchView.tsx`) — ≤4
  typographic rows (flag, money name, kept-cents, provenance), no cards.
  The lead row is narrated per-character (`CHAR_STAGGER_S`, HeadlineReveal
  grammar); the mascot holds `thinking`. "Full board →" reaches the real
  `GuardianBoard` deck in the sheet one tap behind; closing it returns
  to the strip.
- **Depth.** Nothing expands — the view is bounded, the connect CTA
  never moves, beats still while open.
- **Funnel unchanged** — `guardian_board_opened` fires on entering the
  inline view; `guardian_board_pointer_shown` still pairs with it.
- **Tests.** Rewrote the board test for view → deck → back; added a
  fold-away test and `boardEventBeats` coverage (soonest-first, empty
  calendar, `coming` impulse). jsdom note: the deck's live content can
  stall the sheet's `height:auto` exit spring — the test asserts the
  close initiated (sheet inert) rather than unmount.
- Deferred per plan: coin-flip board (object-as-deck), agent-initiated
  spotlight interruptions beyond beat rotation.

### Walletless Guardian front door — plan §12 W0–W3 (2026-11-06)

The Guardian tab's watching surface was wired only inside the connected
branch; a walletless visitor never met the product's voice. Plan:
`docs/plan.md` §12. All shipped in one wave, all derivation over existing
data — no new integrations.

- **W0 funnel baseline.** Three allowlisted `FunnelEvent` names
  (`guardian_tab_viewed` {state, variant}, `guardian_board_opened` {state},
  `guardian_example_stepped` {variant, step}) + call sites in `AgentTab`.
  Connect taps reuse `walletless_connect_tapped`; votes reuse
  `sentiment_vote_cast`.
- **W1 watching layer, walletless.** The unconnected morph now carries the
  same observation surface: `useProofFeed` records → `guardianBeats` with
  empty plan legs (signal + NGN/KES fallback beats), a `LiveLine` under the
  reading, beat→face moods (alert/thinking/wince, eyes down to the line),
  and "What the Guardian watches →" opening an `InspectorSheet` with
  `GuardianBoard legs={[]}` — the board's own signal/event fallback ranks
  the queue. Morphs, not appends: the board is a sheet, beats live in the
  reading slot.
- **W2 public confidence readout.** `GET /api/sentiment` (no code) returns
  the dated aggregate board; `components/country/ConfidenceBoard.tsx`
  renders it on `/country` — counts disclosed, percentages only at ≥10
  votes per row ("too few to read" below), "vibes, not a market" register.
- **W3 return-visit greeting.** `guardian-watch` snapshot (beat keys) via
  `since-last-visit`; a key new since ≥6h earns one `Since {elapsed} ·`
  lead beat in the LiveLine — corridor grammar. Demo/storage-blocked →
  silent.
- **Tests.** +5 (board opens walletless, live line present, return-lead
  positive/negative, sentiment aggregate route). W4 (session watch list)
  stays deferred pending funnel evidence.
- **Same-day follow-ups.** `/api/og/sentiment-card` (nodejs — the first
  data-backed OG route) renders the public mood with the same ≥10-vote
  rule; `/country` og:image now points at it. Push-gate flakes fixed:
  explicit 20s budgets on the two full-directory picker tests
  (`NotConnectedState`, `CurrencyMomentCard`) that timed out under
  full-suite parallel load.
- **W5 board-pointer beat.** The walletless LiveLine gains a
  `board-reads` beat naming the board's contents — discovery was the
  funnel's weakest link. `board-*` → settle → no mood (a pointer isn't
  news). `guardian_board_pointer_shown` fires once per mount when the
  beat is shown, pairing with `guardian_board_opened` for a
  pointer → open rate.
- **Advisor 500 root-caused + fixed.** User feedback: a first-time
  visitor never saw the Guardian tab (Simple mode hides it by design —
  the FAB chat is the walletless Guardian surface) and the chat
  answered "Analysis Unavailable". Cause: `@goodsdks/citizen-sdk` is
  ESM and named-imports `compressToEncodedURIComponent` from CJS
  `lz-string`, whose exports Node's ESM loader can't detect — every
  route reaching `GoodDollarService` crashed at module load. Fix:
  `transpilePackages` now bundles citizen-sdk so bundler CJS interop
  resolves it. Verified `next build` + `next start` → advisor 200.
- **W6 chat funnel + Home density.** `guardian_chat_opened` (drawer-open
  transition) + `state` prop on `chat_send`/`chat_done`/`chat_error` —
  the Simple-mode walletless funnel is now measurable end to end.
  Benchmark/horizon controls demoted from `CurrencyMomentCard`'s resting
  stack into `CurrencyStoryInspector` ("Your reading" → `ReadingControls`);
  the artefact still names the selection in its subline.

### Streaks endpoint auth + L1 vote invite (2026-11-06)

- **`/api/streaks/[address]` is now wallet-authed.** The route keyed every
  method on the caller-supplied URL address — anyone could read, inflate
  or delete another wallet's streak. `requireWalletAuth` (the same signed
  `x-wallet-auth-*` header contract as agent memory) must now recover the
  URL address or the request 401s, and the "dev only" DELETE is actually
  env-gated (404 in production). Client side: `use-streak-rewards` signs
  via `getWalletAuthHeaders` + the wallet context's `signMessage` (the
  sessionStorage-cached session proof, one signature); `fetchStreakFromApi`
  and `patchActivity` in `packages/shared` take an optional headers param.
  Public aggregate `/api/streaks/stats` is untouched. +2 tests: missing
  auth and wrong-wallet signatures both 401.
- **L1 invite for the poll.** `CurrencyMomentCard` gained a
  "How confident are you in the {money}? →" line under the LiveLine —
  discovery invites at L1, the poll itself stays in the story inspector
  (L2), hidden while the coin is mid-scrub or the sheet is open.
- **`Permission.ts` docstring corrected** (commit `85bbb1a8`): it still
  described the deleted Privy Safe / `VAULT_PRIVATE_KEY` path and pointed
  at a doc removed 2026-08-31 — rewritten to the two-layer model
  (app gates everywhere, on-chain caveats on kit-supported chains).

### Nation desk — culture-layer surfaces + dead-analytics cleanup (2026-11-06)

First wave of the MVP defined in `docs/internal/mvp-plan-2026-11.md`
(context: pre-PMF, pre-entity — the layer's job is demand validation, not
revenue). All public, walletless, server-derived; no money surface was
touched.

- **Architecture (revised same-day).** The culture layer lives INSIDE the
  existing instrument, not on standalone pages: the poll, ways-to-hold,
  sovereign-debt block and weigh-in link mount below `CurrencyInstrument`
  on `/currency/[code]` — the one route that is both the in-app depth
  surface and the public landing. `/country` stays as an index of links
  into `/currency/*`; `/country/[code]` became a moment-style doorway
  (meta + OG card → redirect into the instrument); `/compare` was folded
  into the existing `/pair` doorway and deleted. OG card kept:
  `/api/og/country-card`.
- **Confidence poll.** `models/SentimentVote.ts` (one vote per anonymous
  session per currency, 180-day TTL) + `/api/sentiment` (GET tally, POST
  upsert; codes allowlisted against the curated dataset) +
  `lib/sentiment.ts` + `components/country/SentimentPoll.tsx`. Anonymous
  session shared with funnel analytics; SENTIMENTS lives in a leaf lib so
  mongoose never enters the client bundle.
- **Ways to hold.** `lib/holdable-assets.ts` scans swap-executable chains'
  token lists through the unroutable list — routable mirrors only
  (NGN→NGNm, MXN→MXNB, XAU→PAXG; unroutable USDY never offered). No rail
  → honest absence + `convert_intent` fake door. Rows deep-link Exchange
  `?tab=exchange&to=…&src=nation_desk`.
- **Derivations.** `lib/compare.ts` (same cross-rate family as the
  corridor; kept-cents unclamped so gains read honestly; gold is a
  benchmark priced via the dollar's own vs-XAU track, not a country).
  `MXNB:'MXN'` added to `corridor-context`'s fiat mirror map.
- **Geo gates.** Epithets + the debt block drop via
  `featureDenied('thesis', country)` on all three routes (GB stays clean
  pending finprom advice); numbers stay — they're dated facts.
- **Funnel.** Six events (`country_scorecard_view`, `country_compare_view`,
  `sentiment_vote_cast`, `nation_share`, `convert_tapped`,
  `convert_intent`) + a 'nation desk' group in `pnpm funnel-outcomes`.
- **Cleanup.** `hooks/use-analytics.ts` deleted — a dead console-only
  queue that never reached a sink; call sites removed (`Tooltip`,
  `use-app-shell`, `TabContentRouter`; `peer-stable-ratio` comments
  updated). The `/country` ↔ `/currency` overlap resolved as hierarchy:
  scorecard is the public front door, `/currency/[code]` stays the deeper
  in-app instrument, cross-linked from the scorecard footer.
- **Tests:** +3 files, 24 cases (`compare`, `holdable-assets`,
  `sentiment`).

### One motion clock, one budget, one route seam (2026-11-04)

The feed read as uneven: tabs blinked on hand-off, durations were hand-typed
per component, and every jump between surfaces hard-cut. What changed:

- **One clock.** `lib/motion-tokens.ts` gained `duration` (`instant` 0.1 /
  `fast` 0.18 / `base` 0.28 / `settle` 0.5 / `slow` 0.8) and `easing`
  (`out` — the house curve, `[0.16, 1, 0.3, 1]`, `inOut` for symmetric
  returns), plus `revealBase`, `PANE_TRAVEL_PX` (40) and
  `paneTransition(direction, reducedMotion)`. Migrated call sites: `Tooltip`
  (instant), `MoreOptions` (fast), `AskAIButton`, `ContextualBanner`,
  `PickerSheetShell`, `shared/LiveLine`, `ui/EmptyState`, `ui/ErrorState`
  (base). No component keeps a hand-typed duration.
- **The blink was the pane hand-off.** `TabContentRouter`'s `TabPane` and
  `KeepMountedPane` now share `paneTransition`: the entering pane travels
  40px from the movement direction on `base` while the leaving pane clears
  on `fast` with a 0.99 recede — overlap instead of a sequential
  out-then-in.
- **One budget.** `hooks/use-motion-budget.ts` (`useMotionBudget` →
  `{ motion, velocityBlur }`, pure `motionBudgetFor` for tests) reads
  reduced-motion + device cost once on mount. `TabContentRouter`,
  `InspectorSheet` and `CurrencyInstrument` derive `reducedMotion` from it
  instead of each calling `useReducedMotion`; only the velocity-driven blur
  drops for cost, because data motion is meaning.
- **The route seam.** `lib/route-transition.ts` (`canTransitionRoutes`,
  `pushWithRouteTransition`, `useRouteTransition`) wraps `router.push` in
  `document.startViewTransition` — a default root crossfade (no named
  element pairs; multiple coins per surface make names ambiguous), one at a
  time behind a `data-dfi-route-transition` guard cleared on `finished`, and
  a plain push when the browser lacks the API, motion is reduced or the
  seam is busy. `styles/globals.css` owns the `::view-transition-old/new
  (root)` keyframes under `prefers-reduced-motion: no-preference`.
- **Every in-app link uses it.** `components/shared/RouteLink.tsx` is a
  `next/link` that pushes plain left-clicks through the seam (modified
  clicks, `#hash`, `target`/`download` and `defaultPrevented` keep browser
  behaviour). Wired on: currency instrument page + `CurrencyInstrument`
  CTAs + `CurrencyStoryInspector`, postcard, pair, moment, receipt,
  restricted, terms, rwa-vaults, fx-drag-calculator, `LegalPage` footer,
  `MoreOptions`. Postcard citation anchors stay external `<a>`. There is no
  `/debt/[code]` page, so the sovereign-debt curation has no link surface.

Verified: `tsc --noEmit` clean in `apps/web`; eslint clean on every touched
file; 92 tests green across `route-transition` (5), `RouteLink` (3),
`CurrencyStoryInspector` (30), `MoreOptions` (13), `CurrencyInstrument`,
`moment-page`, `pair-page`, `receipt`. `CurrencyStoryInspector`'s test now
mocks `next/router` (a `RouteLink` needs the router mounted, like the
`MoreOptions`/`CurrencyInstrument` suites already did). No visual check was
run — the crossfade itself is unverified in a browser.

### Testnet surface cleanup — Stellar becomes the only user-facing testnet (2026-10-26)

A product review of the auth/network-switching UX found the EVM testnet
surfaces contradicting the Stellar design: Stellar testnet is flag-gated,
session-scoped, lazy-loaded and endpoint-allowlisted, but three legacy EVM
paths still leaked testnets to production users. What was broken and what
changed:

- **`NetworkSwitcher.tsx` deleted.** Its comment said testnets are "ALWAYS
  shown in both dev and production" — Celo Sepolia, Arc Testnet and Robinhood
  Testnet were one tap away for every user, alongside Base/Ethereum/RH
  Mainnet which aren't even executable per `ChainDetectionService.isSupported`.
  Its only mount was `TabHeader` (`TabComponents.tsx`), itself dead code with
  no live consumer — the switcher props were stripped from it. This was the
  duplicate-switcher sin the `AppHeader.tsx` comment claimed was already fixed
  in the 2026-09-28 ChainPill removal.
- **`WalletButton.tsx` toggle no longer lies.** "Switch to Testnet" on
  mainnet with the Stellar flag off used to fall through to requesting Celo
  *mainnet* — a no-op switch with a misleading toast. The toggle now renders
  only when it does something: "Switch to Stellar testnet" (flag on, mainnet)
  or "Switch to Mainnet" (in Stellar mode or stranded on a legacy EVM testnet).
- **Legacy per-user opt-in purged.** `diversifi-testnet-opt-in` (localStorage,
  no expiry) kept the amber testnet banner alive in production for anyone who
  had tapped the onboarding dev option. `optIntoTestnetUi` removed;
  `hasTestnetOptIn` now purges the key on read and returns the dev flag only
  (`NEXT_PUBLIC_SHOW_TESTNET` / development build). `DetectPhase`'s dev-menu
  Arc switch still works, it just no longer persists anything.
- **`AppShell.tsx` banner** no longer labels every unknown testnet "Robinhood
  Testnet" with a Robinhood faucet link — it names the three configured
  testnets explicitly and falls back to a neutral "Testnet" + Circle faucet.
- **`swap/ChainSelector.tsx`** dropped HashKey (settlement rail, not an
  execution chain) and gates testnets on the explicit flag instead of
  `NODE_ENV` alone — same discipline Stellar already had.
- **`use-wallet.ts`** cached-chain restore (`diversifi-last-chain-id`) skips
  testnet ids, so a stale Arc/Sepolia session can't resurrect on reload.
- **Docs:** `docs/reference.md` §1.4 rewritten ("Test Drive" → "Testnets":
  Stellar user-facing, EVM dev-only) and `NEXT_PUBLIC_SHOW_TESTNET` added to
  the authoritative env table + `.env.example`.

Verified: tsc clean, eslint clean on touched files, 327 tests green across the
affected suites (testnet helpers, WalletButton.chain, AppShell banner,
SwapTab, ExchangeTab, AppProviders, hooks). Files: `NetworkSwitcher.tsx`
(deleted), `TabComponents.tsx`, `WalletButton.tsx`, `constants/testnet.ts`,
`AppShell.tsx`, `swap/ChainSelector.tsx`, `use-wallet.ts`, `DetectPhase.tsx`,
`use-multichain-balances.ts` (comment), `docs/reference.md`, `.env.example`,
plus three updated test files.

### Vercel cleanup — Vercel becomes frontend-only (2026-10-26)

**The name is the hazard here.** The repo and the Vercel project are
`diversify` (with a y); the production domain is `diversifi.persidian.com`
(without one), and the `*.vercel.app` alias is `diversifiapp.vercel.app`.
Three spellings, one product — and the code had the alias hard-coded in
~50 places.

What was actually broken: `diversifi.persidian.com` (the canonical custom
domain) was serving all along — a Vercel custom domain is exempt from SSO
under `all_except_custom_domains`. But `diversifiapp.vercel.app` — the alias
the **code** hard-codes — pointed at a **deleted deployment** and returned
`DEPLOYMENT_NOT_FOUND`. So the agent identity manifests
(`public/.well-known/agent.json`, `erc8004.json`), the Farcaster embed
metadata, the Privy logo URL, the OG image, the Stellar wallet `url` and
`docs/guardian.md` all pointed at a URL that did not resolve, while the
working domain was named nowhere in the source.

What changed:

- **Alias re-pointed** at the current production deployment, and the canonical
  host is now `diversifi.persidian.com` everywhere in source and docs:
  the `.well-known` manifests, `pages/index.tsx` OG + Farcaster metadata,
  `privy-host.tsx`, `use-allowance.ts`, `lib/stellar/wallet.ts`, the
  share/receipt/postcard page fallbacks, `StoryCard`, the two `register-*`
  scripts, `README.md` and `docs/guardian.md`.
  `NEXT_PUBLIC_APP_URL` was set to `https://diversifi.persidian.com` on
  production, preview and development (it was the alias). The deployed client
  bundle carried **4** references to the alias and **0** to the canonical
  before this change.
  The video capture records under `videos/**` were left alone — they are
  what was actually recorded, and rewriting them would falsify the capture.
- **SSO protection** → `{ deploymentType: "preview" }`. Production is public
  on both hosts; previews stay team-only. Under the old
  `all_except_custom_domains` the `*.vercel.app` alias was team-gated, so
  the hard-coded URL would have 302'd to `vercel.com/sso-api` for anyone
  outside the team even after the alias was fixed.
- **Signer keys removed from Vercel** — `VAULT_PRIVATE_KEY` and
  `ARC_AGENT_PRIVATE_KEY` deleted from production, preview and development.
  The signer belongs to the runtime that writes on-chain; shipping it inside
  serverless functions was the largest unnecessary exposure in the project.
- **The macro tick moved to the VPS**: `CRON_SECRET` generated on the box and
  added to the runtime `.env`; `/home/deploy/bin/diversifi-macro-cron.sh`
  (mode 700) reads the secret from the env at run time rather than inlining
  it in the crontab; crontab entry `0 6 * * *`. Verified end to end — an
  unauthenticated `GET` returns `401`, the authenticated `GET` returns
  `fx_moves_recorded` and wrote 2 new anchors on Celo while correctly
  detecting 2 duplicates. The `crons` block was removed from `vercel.json`,
  so there is exactly one scheduler.
- **Legal pages are now deindexed server-side.** `_app.tsx` gates the page
  render behind a `ready` flag, so the served HTML for every route is the boot
  shell — the pages' own `noindex` meta never reached a crawler. Added
  `X-Robots-Tag: noindex, nofollow` for the draft legal pages, `/restricted`,
  the dev pages and `/receipt/*` in `next.config.js` `headers()` (gated on
  `NEXT_PUBLIC_LEGAL_APPROVED`), plus `apps/web/public/robots.txt`.

Follow-ups landed the same day, in priority order:

- **The runtime stopped faking evidence.** `DIVERSIFI_DEV_FALLBACK=enabled` on
  the box meant a failed 0G Storage upload returned a *random* CID and the
  ledger recorded it as `evidenceUploaded: true` — a fake anchor presented as
  a real one. Now `disabled`: a failed upload throws, the CID stays empty, and
  surfaces say "anchor recorded WITHOUT evidence CID". The 0G signer
  (`0x8037…B8F2`) still has no balance on mainnet (chain 16661), so the runtime
  anchors nothing right now — and now says so instead of inventing a CID.
- **The API origin got a sanctioned-location gate.** It had none — no
  `geoip2`, no `451`, no list — and the client called it directly for most
  API traffic, so the gate was bypassed for the API, not just for the
  rewritten routes. `scripts/nginx-diversifi-geo.conf` (a `map` on Cloudflare's
  `cf-ipcountry`) plus the vhost's `set_real_ip_from` + 451 close the
  country-level half. Verified live: `CU`/`IR`/`KP`/`SY` → 451, everything
  else 200, declines recorded in the access log. The origin lockdown
  (`scripts/nginx-diversifi-cf-only.conf`) is staged and **not** enabled — it
  goes live only after the Cloudflare record is proxied, which is also what
  makes `cf-ipcountry` unforgeable. Sub-national (UA) subdivisions stay
  page-path only.
- **~85 API routes stopped being Vercel lambdas.** The rewrite was an
  `afterFiles` array, which Next checks *after* the filesystem — so a
  non-dynamic API page could win. It is now a `beforeFiles` catch-all
  (`/api` and `/api/:path*`), applied **only on Vercel** (`VERCEL=1`): the
  Hetzner runtime *is* the API origin, and a rewrite there would loop on
  itself. A locally built artifact — what `deploy-to-hetzner.sh` ships —
  carries no rewrite, verified in `routes-manifest.json`. A Vercel build
  without `HETZNER_API_URL` now **fails the build** instead of quietly
  serving the API from lambdas, which is how the heavy routes stopped being
  proxied once already.
- **The client stopped asking the page origin for the API.** Every client
  call now goes through `apiUrl()` (`apps/web/lib/api-url.ts`, 44 call sites
  across 30 files) instead of splitting between `NEXT_PUBLIC_API_BASE_URL`
  and relative `/api/…` fetches. A tripwire test
  (`apps/web/lib/__tests__/api-url-guard.test.ts`) fails the build if a
  relative fetch reappears — verified by injecting one and watching it fail.
  The Auth0 OAuth `redirect_uri` is deliberately left on the page origin: it
  is a browser redirect, Auth0 has it registered, and the callback must land
  where the session cookie is.
- **The on-chain agent identity was repointed.** agentId 9654 on the Celo
  ERC-8004 Identity Registry still held
  `agentURI = https://diversifiapp.vercel.app/.well-known/erc8004.json` — a
  deployment-scoped alias. The registered owner turned out to be
  `ARC_AGENT_PRIVATE_KEY` on the runtime box (`0x3542916a…`), so the update
  ran from there: tx
  [`0xd981abb3…ff01f0`](https://explorer.celo.org/tx/0xd981abb3f1359b63a4316301a56c14d57f758364e8ea9a974a8e8d5cb3ff01f0),
  status 1, now `https://diversifi.persidian.com/.well-known/erc8004.json`.
  Worth noting: that same key was on Vercel until it was removed — the
  exposure was the agent registry owner, not just a settlement signer.
  The AgenticID ERC-721 on 0G needs nothing: token #1's metadata is a
  content-addressed CID with no host reference.

Same-day follow-through on the leftovers:

- **The Cloudflare flip was attempted and reverted.** Orange-clouding
  `api.diversifi.famile.xyz` broke public TLS immediately: it is a
  second-level subdomain (`*.diversifi.famile.xyz`), and the free
  Universal SSL cert covers only `famile.xyz` + `*.famile.xyz`, so the
  edge refused the handshake (alert 40). The record went back to grey;
  the API is public again. The geo gate stays **installed but inert**
  (`cf-ipcountry` absent → map `""` → allow). Re-proxing needs Advanced
  Certificate Manager / Total TLS (~$10/mo) or a first-level hostname.
  One durable change kept: `/etc/hosts` on the box now pins the API
  hostname to `127.0.0.1`, so the Guardian cron and probes never
  hairpin through the edge — restored them mid-outage, kept permanently.
  The staged cf-only snippet gained `allow 127.0.0.1` for the same reason.
- **The 0G signer is funded.** `0x8037…B8F2` holds ~5 0G on mainnet
  (chain 16661, nonce 640) — the "unfunded" line in the earlier entry was
  already stale. Anchoring can proceed; `DIVERSIFI_DEV_FALLBACK=disabled`
  still means failures throw rather than fabricate a CID.
- **`NEXT_PUBLIC_APP_URL` is set and cache-proof.** It had been created as
  a *sensitive* env var holding an empty value — unreadable by design and
  inert at build time. Recreated as `encrypted` with
  `https://diversifi.persidian.com`, verified via `vercel env pull`.
  `turbo.json` `globalEnv` now lists `NEXT_PUBLIC_*` so every inlined
  public var is a cache input — an env change busts the turbo hash instead
  of silently replaying a stale bundle.

### Stellar depth layer wired (2026-10-26)

- `scripts/lib/stellar-smart-account.mts` extracts the OZ smart-account auth
  machinery (AuthPayload signing, resimulate-assemble, context-rule listing,
  policy install, SAC balance/transfer) so scripts share one implementation.
- `scripts/stellar-guardian-execute.mts` (`pnpm stellar-guardian-execute`) is
  the wired path, not a demo: a Guardian corridor decision executes as a
  bounded XLM transfer THROUGH the policy-bound smart account — the
  spending-limit policy on `CallContract(XLM SAC)` enforces the cap
  on-chain, so over-cap rejects at the contract, never at the app. On
  success, `sha256(reasoning)` anchors on the Soroban `RecommendationLedger`
  under the same agent identity (the script verifies the keyring alias
  matches `STELLAR_AGENT_SECRET` before recording).
- Constraint documented in reference.md: the policy scope admits only
  `CallContract` — `createClaimableBalance` is a classic op and cannot route
  through the account, so the claimable-balance corridor stays a separate
  classic-op demo. The policy demo (`stellar-smart-account-policy.mts`)
  remains the self-contained both-legs repro.
- Follow-up (same day): zero-env run — secrets resolve from the stellar
  keyring (`--agent-alias`/`--fee-alias`, defaults `guardian-agent` /
  `testnet-user`); `STELLAR_*` envs are overrides and `STELLAR_SMART_ACCOUNT`
  defaults to the deployed address. Live-verified end to end: the rule's
  registered signer decodes to the `guardian-agent` key (`GDGS…OO5N`), and
  a 0.1 XLM execution rejected with `Auth InvalidAction` — the ~1-day
  spending window was already consumed; the policy refused at the contract,
  which is the enforcement evidence itself.

### Session + logout correctness (2026-10-26, shared push — lower half)

- `PrivyProvider` not-ready `logout()` was a silent no-op — it now delegates
  through `ensureReady` like `login`, and if the host never comes up it
  clears the local session hints (`privy:token`, `privy:refresh_token`,
  privy-typed wallet preference) so a stale hint can't resurrect auth, then
  still reports the failure. `clearPrivySessionHints` only runs on failure —
  a real `privy.logout()` owns the tokens.
- `WalletButton` renders the Stellar family: a Stellar-only session (no EVM
  wallet) reads connected with the G-address + Stellar tag, the EVM chain
  selector hides when there's no EVM chain to switch, Copy Address falls
  back to the Stellar account, and Disconnect tears down both families —
  pending Stellar records survive (they key to the prepared account).
- `StellarModePanel` reads the session store (`useStellarSession`) instead
  of the NavigationContext mirror, and the unconnected state connects
  in place through the shared picker instead of routing to Exchange.
- Tests: `lib/stellar/__tests__/session.test.ts` (restore semantics,
  generation-guarded teardown, lazy disconnect),
  `context/__tests__/PrivyProvider.logout.test.tsx` (hint-clearing on
  unreachable host, non-privy preference preserved),
  `components/wallet/__tests__/WalletButton.stellar.test.tsx`
  (stellar-only connected state, disconnect-all, pending survives).
- Cleanup pass caught a real ordering bug: the session-follow effect ran
  before the recovery effect in the same commit and flipped `connect →
  ready`, so pending adoption (gated on `phase === "connect"`) could never
  fire — and the explicit-connect path had the same hole, since its busy
  flag blocks both effects while the session write lands. The follow effect
  now leaves the phase alone when the incoming session owns a durable
  pending record, and the lookup itself is `startPendingRecovery`, shared by
  the effect and the post-connect transition. StellarExchange/Pending copy also went
  wallet-agnostic ("Connect a Stellar wallet", "Sign … in your wallet",
  "Awaiting wallet approval") — the picker covers six wallets, not just
  Freighter. `session.ts` teardown wraps `adapter.logout()` in
  `Promise.resolve().catch` so a rejecting bridge can't surface an
  unhandled rejection. `StellarExchange`/`useStellarExchange` tests now
  reset the module store per test and exercise pending recovery through a
  live session (explicit connect or silent restore), including the
  foreign-owner negative case.

### Multi-wallet Stellar connect (2026-10-26)

- `lib/stellar/wallet.ts` gains `createWalletsKitBridge` — the
  StellarWalletsKit 2.5 auth modal (`@creit.tech/stellar-wallets-kit`,
  dynamically imported like the freighter-api leaf) covering Freighter,
  LOBSTR, xBull, Albedo, Hana and Rabet. `adapter.walletBridge()` prefers
  the kit and degrades to the direct Freighter bridge only if the kit
  chunk fails to load. Signing contract unchanged: prepared XDR +
  testnet passphrase in, `signedTxXdr` out.
- WalletConnect wallets (mobile LOBSTR, Freighter mobile) join the picker
  when `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` is set — `allowedChains`
  pinned to `stellar:testnet`; the id is public metadata, not a secret.

### Stellar UX polish (2026-10-26)

- Unfunded Stellar accounts now get a real action, not a dead end:
  `lib/stellar/friendbot.ts` funds any testnet G-address; "Get test XLM"
  surfaces in `StellarExchange` (issues → action → refresh) and
  `StellarModePanel` (empty-account state). No external-link detour.
- Delight: a confirmed Stellar settlement publishes
  `settle-stellar-<txHash>` to the beat bus — the mascot plays the settle
  posture once per tx, same physics as instrument beats.
- `StellarModePanel` gains an "{Ask Guardian} — walk me through Stellar"
  hand-off (opens the advisor drawer) — the panel is honest *and* guided.
- Perf: `FloatingControls` vault/session/tier hooks moved into
  `GuardianFabButton`, which mounts only when the desktop FAB can render —
  mobile no longer pays the guardian-state fetches for a hidden button.

### Stellar depth layer — contracts, policy enforcement, anchors (2026-10-26)

- **Soroban RecommendationLedger** (`contracts-stellar/`, soroban-sdk 26):
  per-agent keyed commitments — `record(agent, reasoning_hash) → seq`,
  `count`, `get`; agent self-authorizes its own writes. Deployed testnet
  `CDQUT55I…WT6`; records anchored via `scripts/stellar-ledger-record.mts`
  (SHA-256 commitment on-chain, text off-chain — same convention as EVM).
- **OpenZeppelin smart account + spending policy** on testnet
  (`scripts/stellar-smart-account-policy.mts`): account `CBH5NT2H…AVC2`,
  sole signer = external Ed25519 verifier (agent key, no passkey needed
  headless), `CallContract(XLM SAC)` rule + `CABXBY…P5G` spending-limit
  policy (2 XLM / 17,280 ledgers). Within-limit 1 XLM transfer succeeded;
  over-limit 5 XLM rejected with policy error #3221. Implementation notes:
  `TransactionBuilder` mutates `Account.sequence` (refetch before resim);
  auth entries signed via kit's `computeEntryAuthDigest` +
  `Ed25519Signer` → AuthPayload ScVal; `smart-account-kit` is ESM-only so
  the script is `.mts`.
- **Claimable-balance corridor** (`scripts/stellar-claimable-balance.ts`):
  create → claimant-only claim, real txs `ffde38e3…` / `0b8927b8…`.
- **SEP-24 discovery** (`scripts/sep24-anchor-discovery.ts`): toml →
  TRANSFER_SERVER_SEP0024 → /info. testanchor advertises USDC deposit +
  withdraw; read-only — a listed rail is not proof of redeemability.
- **Keys**: `guardian-agent` (agent key), `testnet-user`, `alice` in the
  stellar CLI keyring; secrets never committed — scripts take them via env.
- Toolchain note: this machine's rustup default is the Solana SBPF
  toolchain; Stellar contract builds need
  `PATH=~/.cargo/bin:$PATH RUSTUP_TOOLCHAIN=stable-aarch64-apple-darwin`.

### Agent surface + instrument refactor (2026-10-26)

- **Shield state machine**: ~15 interacting flags in `ProtectionTab`
  collapsed into `protect/use-shield-mode.ts`
  (`rest | slice | floor | compare | tilt | custom | cycle`); the render
  guards are `mode.kind` checks and mode collisions are impossible by
  construction. `use-shield-intent` dispatches actions. Behaviour deltas:
  closing a vault slice steps back to the sleeve; a focus hand-off exits
  compare; wallet/plan changes reset the whole mode.
- **Exchange**: pre-instrument chrome deleted from `SwapTab` (Action Hub
  header, demo banner, Simple header, chain balances, search, AI banner,
  GoalAlignmentBanner; `instrument` prop removed — it was always on).
  `ChainBalancesHeader`, `GoalAlignmentBanner`, `NetworkSwitcher`,
  `TabHeader` left orphaned on disk.
- **Copy pass**: "Use starting mix" → "Use this plan" (design-language
  contradiction fixed), "Shape/Build my mix" → "Adjust/Build my own
  plan", "stood down/stand-downs" → "held off", floor → reserve
  wording, `Replay` label → `Past data replay`. Tests/docs updated.
- **Affordances**: floor door + reserve prompt raised to `text-2xs`
  readable register; hatched sleeve wedge gets a one-time visible cue
  via new `useFirstUseCue` (`dfi:cue:*`, SSR-safe).
- **Mascot as Ask Guardian FAB**: live tier mood (idle/funded/
  monitoring), thinking while the advisor chats, beat posture from any
  tab's LiveLine via a new `publishBeat/subscribeBeats` bus in
  `lib/beat-impulse.ts`; tap = talk when voice is configured.
- **Voice verbs**: `lib/voice-verbs.ts` grammar + `VoiceVerbContext`
  per-tab registry. Speech inspects/navigates/previews/drafts only —
  never commits (stated in the file header + design-language amendment);
  confirmations name the tap that would persist. Home already covered
  by `guardian-interaction`.
- **MCP server**: `POST /api/mcp` — hand-rolled stateless JSON-RPC,
  10 tools (`fx_risk_moment`, `corridor_signals`, `token_provenance`,
  `fx_cycle_report`, `ledger_verify`, `ledger_recent`, `rwa_market`,
  owner-only `plan_alignment`, `guardian_journal`, `propose_move`).
  Owner tools verify `walletAuth` signatures; `propose_move` enqueues a
  `source:'mcp'`/`manual_review` proposal and the loop hard-refuses
  `origin:'mcp'` — external agents can never execute. x402 metering
  deferred (TODO in `lib/mcp/server.ts`); per-IP rate limit instead.
- **Chronology**: `planCommittedAt` persisted on commits → rim
  engraving ("Struck {date} · N days"); one hallmark per anchored
  ledger record arcs the ring rim (≤12, chronological). Previews and
  walletless rings stay unstruck.
- **Agent cards**: `.well-known/agent.json` + `erc8004.json` rewritten —
  real endpoints, proposal-by-default trust language ("auto-executes"
  removed), correct chain roles, MCP service advertised.
- Verification: `tsc` clean, eslint 0 errors. vitest NOT run this wave —
  new suites (`use-shield-mode`, `voice-verbs`, `mcp/server`,
  `use-first-use-cue`, rim strikes) compile only; rim-strike cap test is
  the weakest (DOM attribute scan).

### Stellar first-class network mode (2026-10-26)

- Wallet picker: Stellar is the only user-visible testnet row; selecting it
  sets `exchangeNetwork` and lands on Exchange (no fake EVM chain switch).
  Mainnet/Testnet toggle routes to Stellar in both directions; Arc,
  Robinhood and Celo Sepolia stay supported but hidden from the picker.
- `NavigationContext.stellarAccount`: session-scoped Freighter account
  published by `useStellarExchange` (cleared on disconnect/unmount/EVM).
- `StellarModePanel`: honest Stellar-mode surface for Home and Shield —
  real G-address and XLM/USDC balances when connected, Exchange hand-off
  otherwise. Wallet button face shows `G…` account under Stellar mode.
- Guardian: `getView` carries `network: 'stellar:testnet'` so advisor
  answers acknowledge the mode.

### Stellar testnet adapter hardening + Exchange integration (2026-10-25)

- Adapter/types: ledger-derived reserve/fee, strict account parsing,
  full-body prepared validation (fee-bump/signed/non-v1 rejected),
  provenance-bound settlement (result-XDR actual output, charged fee
  bound to result XDR ≤ reviewed max), `expired_unseen` via latest-ledger
  `closed_at` + second lookup, module-level submit coalescing, durable
  `pending.ts` recovery (prepared action only, never signed XDR), unified
  `prepare`/`prepareTrustline`/`sign`/`submit`/`getSettlement`.
- UI: `exchangeNetwork` in `NavigationContext` (session-persisted,
  flag-gated, EVM hand-offs force EVM), `EvmExchangeTab` split + lazy
  `StellarExchange`, `useStellarExchange` (generation + sync guards,
  mount-time lookup-only recovery, immutable pending), `PairReceipt`
  Stellar branch in `PairStage` (inert controls, exact amounts),
  `open_stellar` local guardian intent (navigation only, no signing).
- Verification (unit only — no live wallet, browser, or build): 234
  focused vitest tests green across `lib/stellar` adapter (43), shared
  types (13), `use-stellar-exchange` (13), `StellarExchange` (9),
  `PairStage` (51), `ExchangeTab` (39), `NavigationContext` (14),
  `guardian-interaction` + interaction boundary + guardian-review chat,
  `use-guardian-interaction-stellar` (3). `pnpm --filter
  @diversifi/web typecheck` clean; eslint on changed files clean.
  Live Freighter/Horizon sign + settle (Gate 2/3) remains open.

### First-session journey rework — onboarding → Home → Shield → Guardian (2026-10-27)

The onboarding → first-run surfaces were rebuilt around "same money, less
buying power" as one before/after object, replacing the dense multi-benchmark
risk card. Reviewed against `docs/design-language.md`; no financial logic,
approval boundaries, or provenance claims changed.

- **Risk phase is one object.** An unchanged local amount priced in benchmark
  units (US$100 → US$37) with coin areas proportional to units bought
  (`benchmarkBuyingPower` in `lib/narrative/currency-moment.ts` — pure, tested
  at the boundary: +7 → 107, −100 → 0, NaN → withheld). The gold
  counterfactual, sparkline, comparison bars, event list, business waitlist,
  and funding line all left this step. "How to read this" is a one-sentence
  closed disclosure; live vs curated provenance is one gated line.
- **Directional phase transitions + shared press grammar.** `phaseVariants`
  slides ±y by travel direction via `changePhase`; `controlMotion` in
  `lib/motion-tokens.ts` gives every control the same `press`/`springPress`
  tap and zero-motion under reduced motion; haptics fire once per real change.
- **Phase entry resets scroll and focuses the incoming heading**
  (`data-phase-heading` scoped to the entering phase — `AnimatePresence
  mode="wait"` keeps the outgoing heading mounted). The modal container no
  longer steals focus on mount or carries `aria-live`.
- **Onboarding drafts survive reload/remount** in sessionStorage
  (`onboarding-draft.ts`, version-gated, validated, cleared on finish).
  A saved `user-country-code` beats the first-render IP guess during restore.
- **Country picker is the full ISO directory.** `packages/shared/src/
  constants/countries.ts` holds the IANA iso3166 list (identity only — no
  eligibility or currency claim); `constants/country-options.ts` joins it to
  the curated histories. Countries without a researched comparison select
  honestly and route to plans. The shared `PickerSheetShell` gains focus
  capture/restore, an in-dialog Tab trap, and a `vault` tone.
- **Shield walletless:** one compare entry (the plan badge); the unfunded
  ring hole is a static readout. Home: `currency-theater` reading scale, a
  coin "Story ↗" label that never scales with the delta, and an explicit
  "Ask Guardian about this reading" door. Guardian drawer: plan-aware
  context line that is the way back, numbered starter prompts, per-tab
  placeholders, focus restoration to the opener on close.
- **Allocation detail morphs in place.** `PlanPreviewCard` chips rewrite the
  header into the selected currency's object (share, region, verbatim `why`,
  one risk line, "Preview only"); `InspectorSheet` no longer hides the
  source behind a generic header. Home's currency story is one stage with
  a `Moments / 1Y path / Headlines` selector; event pills are year-only with
  full aria-labels.
- **Reduced-motion hydration fixed:** `ShellCoinField` keeps `shine="once"`
  stable server/client; CSS (a final `!important` media rule after the
  keyframes) owns suppression.

**Verification:** ~500 focused tests across the touched files pass
(onboarding, risk, plan preview, country options, currency story, Guardian
chat, ring/not-connected suites); `pnpm --filter @diversifi/web typecheck`
clean; changed-file lint clean. Browser passes at 390×844 and 1440×960 —
real pointer clicks through detect → risk → plan → Shield → Home → Guardian
drawer, reload-restores-draft, 125 s idle stability, reduced-motion reload
with no hydration errors. Not exercised: real wallets, AI replies,
production build.

### Stellar testnet adapter, unsigned (2026-10-25)

Developer B's Gate 1 slice of the [HackMeridian execution plan](../archive/tracks/hackmeridian-2026-10-execution-plan.md). The adapter can quote and prepare a classic testnet conversion. It has not signed or submitted one. A live receipt is still Gate 2.

- **Boundary.** Types and integer parsing live in `packages/shared/src/types/stellar.ts` with no SDK import. `@stellar/stellar-sdk@16.3.0` and `@stellar/freighter-api@6.0.1` are pinned in `@diversifi/web` only. The browser leaf is `apps/web/lib/stellar/`. There is no EVM chain id, no Celo token fallback, and no six-decimal USDC assumption. Circle testnet USDC stays 7 decimals, issuer `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`.
- **What a quote is.** Strict-send only, same account, allowlisted XLM → Circle testnet USDC. Missing trustline, unfunded account, or no path returns a typed error and no price. A payment is a separate object: same asset, reviewed destination, equal amounts. A failed conversion does not become a send.
- **What a signature is.** Freighter is called with `networkPassphrase` only. The signed hash and operation body must match the reviewed proposal. Wallet rejection is `cancelled`. A timed-out submit is looked up by hash. Confirmed output is decoded from the path-payment result, not copied from the quote. `reasoningEvidence` is `"none"`.
- **Fixtures for A5.** `apps/web/lib/stellar/fixtures.ts` exports `notConnected`, `disabled`, `readyAccount`, `trustlineRequired`, `quote`, `paymentQuote`, `prepared`, `rejected`, `pending`, and `confirmed`. Public builds do not render these as a receipt.
- **Not done.** No Freighter session was opened, no trustline was created, and no transaction was signed or submitted. Smart Account Kit was not installed. Voice still has no Stellar command; A5 binds the review control to `sign()`.

**Verification:** 17 focused tests passed (`packages/shared/src/types/__tests__/stellar.test.ts`, `apps/web/lib/stellar/__tests__/adapter.test.ts`). A read-only Horizon probe is `pnpm check-stellar-routes`. It does not sign.


> Extracted from roadmap.md during the doc consolidation. Advisory log of what shipped per wave; **not** the forward plan — see [roadmap.md](../plan.md).

### Contextual Guardian controls and voice lifecycle (2026-10-25)

Local implementation of the interaction and audio foundation in the [HackMeridian execution plan](../archive/tracks/hackmeridian-2026-10-execution-plan.md). This is the UI/voice milestone; Stellar execution and live-device acceptance remain separate gates.

- **One command path.** Typed messages and microphone turns now reach the same `use-agent-chat` dispatcher. Long currency/navigation commands work locally; “compare that with euros over five years” keeps the selected currency. An ambiguous peso request asks which currency, and the following “Philippine peso” resolves that choice without a model. The pending choice expires after the next turn. Currency exploration is session-only: it changes neither country preference nor visit memory. Normal conversational follow-ups also carry the selected currency/benchmark/horizon into the advisor, where the server validates them and rebuilds currency facts.
- **Interpretation is bounded.** [`guardian-interaction.ts`](../../packages/shared/src/services/ai/guardian-interaction.ts) defines the reversible vocabulary and exact-key validator. [`use-guardian-interaction.ts`](../../apps/web/hooks/use-guardian-interaction.ts) validates again before applying UI callbacks. The new `/api/agent/interaction` operation uses `AIService` provider failover, a server-owned currency catalogue, rate limiting, and an IP or verified-demo allowance. It does not send interpretation/transcripts through evidence or memory decorators. Invalid output and changed view context cannot dispatch. Financial approval remains a review instruction, never a signer call. Legacy swap prefills now retain source/destination order and canonical symbol spelling; ambiguous numeric formats cannot silently become a different positive amount.
- **One audio owner.** [`GuardianVoiceContext.tsx`](../../apps/web/context/app/GuardianVoiceContext.tsx) owns microphone permission, recording, transcription, pending speech, playback, and cleanup. Stop/replacement/unmount/page hiding invalidate late results and release resources. A recording that reaches 30 seconds is discarded rather than submitted as a clipped instruction. Playback URLs are revoked, private speech/transcription results bypass shared cache, and hiding balances stops speech. The microphone meter reflects actual input through a MotionValue rather than rerendering the app on every sample.
- **The instrument stays visible.** A compact Guardian control carries transcript, reply, microphone, replay, stop, and end-session controls after a voice navigation. Compact follow-ups do not force the drawer open. Chat activity disables new recording while an answer is pending, avoiding silently dropped turns. The expanded drawer uses its existing transcript instead of repeating the same text in another card.
- **Currency expression is chosen.** The story heading can switch between the currency name and its existing curated local phrase, including NGN's “japa math” and BRL's “custo Brasil.” The choice resets for another currency, changes no financial reading, and respects the existing thesis jurisdiction gate. Motion uses the shared Framer Motion tokens and reduced-motion controls.
- **Speech readiness is accurate.** ElevenLabs transcription works with an API key alone; output additionally requires a voice ID and a compatible model. The upload path uses Scribe v2 with the actual recorded container, and TTS defaults to Flash v2.5. Long spoken responses use complete sentences and disclose that the full answer is in the transcript. No realtime connection or client-side provider secret was added.

**Verification:** the full repository suite passed **3,590 tests across 359 files**. After the final refinements, **271 focused tests across 18 files** passed; the web typecheck and the three-package production build passed. Lint reports **0 errors / 12 existing warnings**. `validate-agent` reports `isValid: true`, with missing optional data-provider credentials. The build was checked with `HETZNER_API_URL` empty so verification did not depend on forwarding API requests to production. Real microphone/provider playback, x402 runtime smoke scripts, user trials, and a Stellar transaction were not exercised. Repository-wide whitespace checking still reports the pre-existing blank EOF lines in `README.md` and `docs/plan.md`.

**Integration handoff for Developer B:** return the account/network/readiness, quote, prepared-proposal, error, and confirmed-receipt payloads and fixtures specified in the plan. The consumption point is `useGuardianInteraction`; no Stellar money action is exposed by its current vocabulary. A5 will add proposal handling against the actual adapter and available assets, then bind the review and receipt UI to those results. Do not represent the existing EVM prefill as a Stellar proposal. `GuardianVoiceProvider.stop()` is available to interrupt audio at the signing boundary; it is not authorization.

**Configuration handoff for B's environment documentation:** input uses the existing OpenAI/ElevenLabs provider fallback. Output requires the existing ElevenLabs key and voice ID. The optional server setting `GUARDIAN_TTS_MODEL` accepts `eleven_flash_v2_5` (default) or `eleven_multilingual_v2`; V4 Turbo is deliberately unsupported by this HTTP transport. When Hetzner forwarding is configured, `interaction`, `speak`, and `transcribe` now join `status`/`advisor` on that backend, so deploy the matching API implementation before relying on those routes. Package manifests, the lockfile, and environment documentation were left with B.

**Remaining acceptance:** integrate B's real adapter (A5), then rehearse on the target device with microphone permission, interruption, denied permission, playback failure, ambiguous currency choice, and wallet rejection. Realtime Scribe has not been implemented or validated; the upload path is the current baseline. Three user trials and the real-receipt demo/video remain A6.

### First-use teaching and walletless sample outcome on Shield (2026-10-17)

A UX review found the tabs read as static: Shield's coin details were behind an undisclosed second tap, the Home hint floated over the content, and the walletless picker had no way to see what a plan would do. Shipped under the existing contract (first-use teaching local to its object, one focal motion, no new text at rest). The Home hint is now a static dot on the Shield dock button (ends at the first Shield visit). A previewed coin shows "Tap again for details" until the sheet opens. The planless picker instruction leaves once a coin is previewed. A walletless preview offers "See a sample outcome", which reuses Shield's calculator on the previewed mix with an example USD amount; its CTA is "Back to plan", so no second commit button exists. Shield's resting lines now name the next step ("Pick a plan to see what it would hold."; "Add funds to start. Nothing moves without your approval."). Home, Exchange and Guardian copy was deliberately left alone: Home's line is a dated, sourced beat, and the others have word-budgeted resting lines. Ask Guardian's starters were audited and already render at rest. `TabNavHint.tsx` is removed. Funnel: `shield_cue_used`, `philosophy_details_opened`, `starter_tapped` (allowlisted). Files: `components/ui/TabNavigation.tsx`, `components/tabs/ProtectionTab.tsx`, `components/tabs/protect/{ProtectionNotConnected,PhilosophyCoinRail,ShieldStatusTier}.tsx`, `components/agent/AIChat.tsx`, `hooks/use-tab-discovery.tsx`, `models/FunnelEvent.ts`, +tests. Verified: vitest over tabs, agent, shared and funnel allowlist (860 pass); eslint and `tsc --noEmit` clean. Browser checks (agent-browser, dev server): at 390px and 1280px the walletless picker, sample-outcome open/close, and the Shield dot passed; the dot was found hidden on Home during checks (it was tied to the tab-bar hint) and fixed to show until Shield is visited; reduced motion ran zero infinite animations. Open: the sample-outcome sheet's "Back to plan" CTA sits below the fold (y≈925 at 390px, ≈898 at 1280px), so it needs a scroll; "Tap again for details" was not browser-verified (connected view only).

### Arc mainnet deploy-readiness research + ledger deployed (2026-10-13)

Research pass + first Arc mainnet contract deploy ahead of activating the Arc settlement rail. **`RecommendationLedger` deployed to Arc mainnet (5042) at [`0xB393Fb70BE3DDE41e3238339E69A27A01Caa2996`](https://explorer.arc.io/address/0xB393Fb70BE3DDE41e3238339E69A27A01Caa2996)** (tx `0xa809a284…553bd`, ~0.068 USDC gas at 40 gwei estimated — above the 20 gwei floor, charged ~$0.07) — a separate deployment from the `0x3BCf…369C` ledger on Celo/Arbitrum/0G (it shares its address with the Arbitrum Sepolia ledger via the same deployer+nonce). Deployer `PRIVATE_KEY`/`LEDGER_PRIVATE_KEY` (`0x8037…B8f2`) already held ~4.96 USDC on Arc — no CCTP funding needed. `ARC_MAINNET_LEDGER_CONTRACT` added to `.env.example` (with the address) and `.env.local`. Findings folded into `reference.md` §3.4 (executed runbook) and `architecture.md` § Arc (protocol differences):

- **Live-verified against `rpc.mainnet.arc.io`:** chainId `0x13b2` (5042), base fee exactly 20 gwei, `eth_gasPrice` ≈ 20.000001 gwei. Arc's mempool **silently drops** transactions under the 20 Gwei `maxFeePerGas` floor — no error, never mined; the hazard is any hardcoded gas price, not ethers' dynamic `feeData` reads. Deploy cost at the floor ≈ $0.02–0.04 USDC per contract.
- **Arc Foundry is the documented toolchain**, not vanilla forge: `github.com/circlefin/arc-foundry` ships precompiled `forge`/`cast`/`anvil` binaries renamed to `arc-*` on install; vanilla `anvil` can't simulate Arc's protocol differences. Two install caveats hit on macOS: the binaries need arm64 `libusb` (built from source, repointed via `install_name_tool`), and `PRIVATE_KEY` must be *exported* or forge silently falls back to the root `.env` key (first broadcast attempt correctly failed insufficient-funds on the wrong wallet — no tx). Contract verification: `explorer.arc.io/api/` is behind a Cloudflare managed challenge — programmatic verify confirmed broken today; manual UI path remains (contract currently unverified).
- **No mainnet faucet** — deployer funding is the repo's own `scripts/cctp-transfer.ts --from arbitrum --to arc --forward` (needs `CCTP_SIGNER_PRIVATE_KEY`, an EOA holding USDC on Arbitrum). `RecommendationLedger` deploys clean under Arc's value-transfer rules (no `payable`, no native transfers); `ARC_MAINNET_LEDGER_CONTRACT` and the `SETTLEMENT_NETWORK=ARC`/`SETTLEMENT_ENV=mainnet` env slots are already wired — only the funded deploy, the address, and one real settled payment stand between current state and a verifiable live rail.
- **USDC has two interfaces, one balance** (18-decimal native, 6-decimal ERC-20 at `0x3600…0000`): a zero `balanceOf` does not mean a zero balance — sub-USDC fractions truncate. Also confirmed: `PREVRANDAO` → 0, no blob txs, address(0) value sends revert, runtime USDC blocklist, Osaka baseline + EIP-7708 Transfer logs for native moves.
- **First real settlement + anchor on Arc (local gateway, `SETTLEMENT_NETWORK=ARC`):** an `fx_protection` purchase (1.000 USDC, `freeLimit: 0` — always paid) settled via EIP-3009 mandate: settlement tx [`0x3d77572c…cc0f3`](https://explorer.arc.io/tx/0x3d77572c991d7b60add6cd604ff17e4018b445d8ac78221a868b2dbe4a8cc0f3) (buyer `0x8037` → merchant `0x1e17`, VAULT signer paid ~$0.002 gas; receipt shows both the native 18-dec and ERC-20 6-dec Transfer events). Anchor record id 1 (`PROTECT`/`USDC`, evidence CID `0xc00bc0ae…c5e0`) written to the Arc ledger: tx [`0x7605aa5f…a691`](https://explorer.arc.io/tx/0x7605aa5f0fd41e85d7528a7e73dda4113b4aca6848c00d0bd61d0eb79957a691). Note: `macro_analysis` quotes `0.000` while its `accepts` advertises the 0.001 floor — free-tier sources return a 200 quote, not a 402.
- **PRODUCTION ACTIVATED (same day).** The Hetzner gateway (`api.diversifi.famile.xyz`) already ran `SETTLEMENT_NETWORK=ARC`/`mainnet` but `ARC_MAINNET_LEDGER_CONTRACT` pointed at `0x3BCf…369C` (the Celo/Arb/0G address — nonexistent on 5042, so anchors would have failed). Fixed to `0xb393…2996`, `pm2 reload --update-env`, healthz green. Production `fx_protection` purchase then settled + anchored end to end: settlement [`0x79b28dda…8359`](https://explorer.arc.io/tx/0x79b28dda65bf0f8ad7e3131c0099698c4a6442297423a0ccdc4c5bd5468c8359), anchor record #2 [`0xa4b30e64…90ae7`](https://explorer.arc.io/tx/0xa4b30e6413fbd0d92039bc0a9309e31b32225717a67db2a9c0811bdcf5890ae7) — both on `explorer.arc.io`. The live gateway now reports `eip155:5042`, EIP-3009 mandates, and writes to the real Arc ledger.

### Guardarian partner integration + thesis gate wiring (2026-10-10)

Two changes on top of the adaptive-funding wave:

- **Guardarian becomes a real partner integration.** The homepage stub is gone: `GET /api/onramp/guardarian-url` resolves every Guardarian URL server-side so partner secrets never reach the browser — `GUARDARIAN_PRIVATE_KEY` (RSA PEM) signs Calculator v2 widget URLs embedded in the shared `OnrampModal`; `GUARDARIAN_PARTNER_API_TOKEN` falls back to a `payments.guardarian.com` transaction link in a new tab; neither → 501 and the provider isn't offered. `lib/guardarian.ts` maps app symbols to ticker/network pairs verified against Guardarian's live `/v1/currencies` (cUSD isn't listed → USDC fallback, never a ticker the checkout would ignore); buys prefill asset/network/intent-sized amount + `payout_address`. `GuardarianOnramp` resolves its URL on mount so the click stays synchronous (the repo's no-`window.open`-after-await rule); Mt Pelerin's ~150-line modal extracted to `OnrampModal` with a brand prop. `UnifiedOnramp` offers Guardarian only when `NEXT_PUBLIC_GUARDARIAN_PARTNER_ID` is set, auto-winning ≤€700 buys when live. Open verify-items in code comments: exact signature payload, `payout_address` as a URL param.
- **The `thesis` deny is now real + geo plumbing.** `GB: { thesis: false }` was a marker nothing read. `proxy.ts` forwards `x-vercel-ip-country` into a `dfi-cc` cookie (country only); `lib/geo.ts` reads it server-side (header-first, cookie fallback — also the dev simulation path) and `useGeoCountry` client-side. New `featureDenied(feature, country)` — live-by-default surfaces withdraw where denied, unknown geo ≠ denial — wired to: persona beats in `homeBeats`, `PairShareLine`, `StampSheet`'s share row, `pairCardContent` epithets on `/pair` meta + OG, and the graduation prompt. Dated facts stay (information, not flavor); pressing stamps stays (the *propagation* is gated). `JURISDICTION_NOTICES` + `JurisdictionNotice` render counsel-supplied verbatim copy in Home's trust tier — empty until advice lands, and the tier mounts no slot when there's no notice. Counsel-pack question 4a added: the s.21 banner's legal read + whether GB needs a promo restriction or a product restriction.
- Verified: 52 gate/geo/live-lines/pair-card tests, 167 component tests across touched surfaces, `@diversifi/web` typecheck clean.

### Counsel-gated money features + adaptive funding + corridor voices (2026-10-10)

Posture shift recorded in `plan.md` §2: the product stays **feeless** while it proves ~100 weekly-active protected savers and 10–20 real payment cycles; the fee question is a volume threshold (~$5M/month ≈ $10–25k at candidate rates), not a user count. Two builds landed on that footing:

- **Compliance gates by advice.** `config/jurisdictions.ts` split into two models — money features (`fees`) require a counsel-cleared `CLEARED_COUNTRIES` allowlist (env switch alone opens nothing, unknown geo fails closed, deny wins); non-money features keep global-switch + deny, with `GB` denied for `thesis` pending UK finprom advice. New `featureConfigured()` separates "on somewhere" from "on for this user" (`use-swap` screening fail-closed only arms once fees can exist). `docs/internal/counsel-pack.md` is the live pack: fact sheet filled from code, regulated/unless-X questions, the discretionary-portfolio-management sub-question on ERC-7715, UK finprom, and a split privacy pack (GDPR + NDPA + Ghana DPA + Kenya DPA).
- **Adaptive funding.** The onramp is now an intent resolver: `MtPelerinOnramp`/`UnifiedOnramp` take `neededAsset`/`neededAmountUsd`/`onBuyStarted` (widget `wdc`/`amount` from the intent, `MTP_BUYABLE` a verified-destination set, Guardarian honestly an outbound link). Exchange's "Exceeds balance" morphs into a buy CTA sized to the real shortfall (+~5% disclosed ramp buffer) when the token is ramp-buyable; `lib/pending-fund.ts` persists the paused intent (7d TTL, full `SwapPrefill` resume — chains/reason/origin survive); Home's `PendingFundRail` watches balances, shows an honest waiting state, and offers a coin+spring seal "finish your {plan} move" when the asset lands — user-confirmed, never silent. Shield commits and Guardian proposals ride the same loop via `navigateToSwap`. `fund_started`/`fund_resumed` join the funnel allowlist + `funnel-outcomes` report.
- **Corridor voices + debt dataset.** `lib/corridor-voice.ts` curates each currency's own register ("japa math" NGN, "padala math" PHP, "la TRM" COP, "custo Brasil" BRL, "el dólar blue" ARS, "the cedi's season" GHS) — epithet + lost/gained templates wrapping the same drift number, no voice-invented facts; surfaces as the persona beat in `homeBeats` and the kicker on `/pair` OG cards/pages. `packages/shared/src/constants/sovereign-debt.ts` readies the 12-country `/debt/[code]` dataset (dated, named sources, no fabricated urls) — counsel-gated with the thesis surfaces.
- Verified: 13/13 jurisdiction, 42 lib tests (pending-fund/corridor-voice/sovereign-debt/live-lines/pair-card), 203 component tests, `@diversifi/web` typecheck clean.

### Uniswap ecosystem scan — Trading API fees, PAXGy, Japan gateway (2026-10-03)

Doc-only research pass against Uniswap Labs' early-October update (no app code). **Useful now:** Trading API `integratorFees` (up to 4 recipients, ≤5% total; multi-recipient needs Universal Router 2.1.1 + exact-input) is the preferred Phase 1 fee path for `/api/swap/uniswap/*` instead of a custom FeeRouter on that route; proxies still send `x-universal-router-version: 2.0` today. `BRIDGE` routing + `/swap_5792`/`/swap_7702` are UX/cross-chain candidates to evaluate later — Arc arrival stays Circle CCTP, not Uniswap bridge, until proven. UniswapX v3 lists Arc (5042) and Robinhood (4663); both remain non-execution for retail. **Watch:** PAXGy (Paxos Labs gold-accruing receipt on PAXG, 2026-09-24 — not a PAXG substitute; X Layer–centric at launch); tokenized-equity volume concentration on Uniswap / RH pools (reinforces research rail only); SMBC Nikko × Nethermind × Uniswap v4 Japan DeFi Gateway MoU (mid-2027 target, compliance-in-hook on Base — HashKey stays APAC savings rail; JPYm on Mento stays yen exposure). **Ignored for backlog:** OUSD (payments stablecoin), cirBTC-on-Arc liquidity trivia, Spark PYUSD/USDS pool stats. Docs updated: `integrations.md` § DEX & Routing / Uniswap Trading API / Adjacent assets; `monetisation-plan.md` Phase 1 capture; `rails.md` Japan watch under APAC trust model; `roadmap.md` monetisation row + yield open items.

### Transparent supplier-payment journey, savings trade-offs, and onboarding continuity (2026-10-03)

Deepened SME supplier-payment and savings contracts across onboarding and Shield to eliminate hidden assumptions and unconsented actions. Supplier-payment flow in `PaymentCycleReport` is reduced to three essential inputs: local earning currency, USD target invoice amount, and due date. The scenario outcome surfaces via `PaymentScenarioReading` with side-by-side comparison ("Convert early reference" vs "Wait in this scenario" via `paymentScenarioComparison` in `@diversifi/shared`), accompanied by explicit cost assumptions (50 bps early ramp, 150 bps bank spread). Saved cycle review mode (`openSavedPayment`) reopens historical scenarios from local state without triggering unprompted live rate fetches; explicit "Refresh scenario" controls recalculation. Consent boundaries separate payment saving, monitoring toggling, and Guardian recommendations with explicit fallbacks and ref synchronization. In Shield's `PlanFloorControl`, reserve dial changes dynamically derive plain-English explanations of displaced exposure or yield legs (e.g. naming specific asset drops and splits). Onboarding now carries currency-scoped benchmark selections and horizons into Home's moment card via `sessionStorage` (`readMomentBenchmark`/`writeMomentBenchmark`). Honesty guarantees preserved: Rive protection seal stamps only on explicit user commitment ("Plan saved"), sample/preview modes never persist or arm execution, and duplicate selection haptics are removed. Verification: tree-sitter AST syntax validated across 51 TS/TSX files with 0 syntax errors, 352 import paths verified, and clean git diff check. Full Vitest suite, TypeScript compilation, and browser visual tests remained unrun under the active runtime restriction.

### One picker chrome — country sheet joins the token sheet (2026-10-02)

Home's country control was a native `<select>` (OS-rendered dialog, matching nothing) while Exchange opened a bottom sheet for the same job. New `components/shared/PickerSheetShell.tsx` holds the shared chrome both pickers now use — portal, scrim-as-sibling, dialog, drag handle, search with autofocus, scroll lock, topmost-only dismissal. `TokenPickerSheet` was reworked onto the shell with identical props, rows, testids, and aria labels (its 4 tests pass unchanged — Exchange renders pixel-identical). New `components/tabs/overview/CountryPicker.tsx` is a drop-in for the deleted `CountryOverrideSelect` (same props): quiet trigger button with chevron + `aria-haspopup="dialog"`, sheet rows use the coin motif (currency-code coin + country name, selected pinned first, search across name/code/ISO2), no flag emoji. Swapped at all 4 Home sites (moment card, inflation fallback, geo-failed fallback, unconnected). Tests rewritten from combobox interaction to dialog interaction (open → choose → commits ISO2 → closes; dismiss-without-choosing is inert). Verification: `tsc` clean, `eslint` 0 errors, 3,055 passing across 309 files.

### Function storage diet — barrel imports to deep leaves, lazy 0G SDK (2026-10-02)

Vercel function storage was ~5.3 GB per deployment: all 82 API routes traced 60–72 MB each, including `healthz` (63.6 MB, 8,105 files) and `status` (60.2 MB). Root cause: 37 files imported the `@diversifi/shared` barrel, and NFT traces file reachability rather than tree-shaken usage — one named import shipped the whole AI/swap/chain graph, including 24.4 MB of 0G storage SDK, into every function. Three changes: (1) all 37 barrel imports rewritten to `@diversifi/shared/src/...` deep leaves; (2) the 0G SDK load in `zero-g-anchoring-decorator.ts` made lazy (dynamic import at anchor time, following the file's existing ledger pattern — constructor is side-effect-free, failures degrade to warn-and-skip inside the existing fire-and-forget catch); (3) 22 of 30 `outputFileTracingIncludes` SDK entries removed after verifying each dropped route's static graph never reaches `AIService.chat()` (the sole path to anchoring) — the 8 keep-routes genuinely anchor. The barrel eslint rule was promoted `warn` → `error` with the serverless rationale in its message. Result: 82 functions total **0.87 GB** (healthz 63.6 → 12.3 MB, −81%). A ~3 MB partial SDK trace remains on non-covered routes via NFT's dynamic-import following; accepted as the floor. Verification: `tsc` clean, `eslint` 0 errors, 3,054 passing (one pre-existing flaky focus test fails only under full-suite load), production build succeeded with per-route NFT re-measurement. Test mocks retargeted from the barrel to the leaf specifiers the handlers use (plus an `importOriginal` spread where an intra-package cycle needed it). No Guardian runtime, settlement, or anchoring semantics changed — keep-routes still ship the full SDK and anchor identically.

### UI/UX review fixes — honesty dates, coin encoding, one action hue (2026-10-01)

An external UI/UX review of the production screenshots surfaced eight issues; all were fixed, verified in unit tests, and two (stage height, status-row position) in a locally served production build at 1440×900. Honesty: `CURRENCY_RISK_DATA_AS_OF` moved `2025-07-01` → `2026-09-26` (it had sat 15 months behind its own re-verified trails), plus `isCurrencyRiskDatasetStale()` so a curated reading past the 90-day window discloses itself instead of sitting quiet, and `check-data-freshness.mjs` now flags a dataset date older than its newest trail and a stale dataset. Home instrument: both coins share one 104px base size (the old 112/72 mismatch cancelled the shrink — the two rendered identical at −60% and the mapping inverted for mild depreciation), the horizon rides on the number (`−60% 5 YEARS`) so it can't read as a spot rate, and four stacked sample-data disclosures collapsed to one line. Stage: `.instrument-shell` carries the `min-height` in both inspector states and the workbench centres the content group so the status tier travels with the object; `PhilosophyCoinRail`'s empty state is a quiet `Philosophy` caption (the ring hole keeps its documented "Choose a philosophy"). Colour: one `--action` token + `bg-action` Tailwind spelling, Shield/Exchange teal CTAs and the green FX-netting link unified to it (teal now means verified/ready only), `.link-handoff`/`.link-quiet` grammar separates product hand-offs from the demo entry (now gray, not blue). FlickScrollRow fade widens to the chevron gutter with glass chevrons; a `padding-right` attempt was reverted when it broke `atEnd` edge detection. Eye toggle and Money|Goods gained visible labels; pair selectors and the pivot gained hover `title`s. Files: `constants/currency-risk.ts` (+staleness helpers), `components/tabs/overview/CurrencyMomentCard.tsx` (+tests for both branches and the shared coin size), `styles/{globals,tokens}.css`, `tailwind.config.js`, `components/{shared/{FlickScrollRow,UnconnectedStatusTier,BalanceVisibilityToggle},tabs/{ExchangeTab,ProtectionTab,protect/*},swap/PairStage,business/FxNettingRail}.tsx`, `scripts/check-data-freshness.mjs`, date-expectation updates across pair/corridor/moment/stamp/og-card tests. Verification: `tsc` clean, `eslint` 0 errors, full Vitest suite 3,054 passing (one pre-existing flaky InspectorSheet focus test fails only under full-suite load, passes 9/9 in isolation); two `pnpm build`s succeeded. Deliberately NOT changed: the ring-hole "Choose a philosophy" copy (team-documented, tested decision), the `≈ NGN 9,000,000` consequence in accent colour, and the small coin provenance chips.

### Instrument trust and walletless Guardian teaching mode (2026-10-01)

Follow-up work aligns Shield’s inspector with the ring’s exposure-bucketed holdings and preserves chain provenance from enclosing portfolios. Over-target positions are no longer labeled on target. Exchange pair reporting is stable and idempotent, exited tab panes leave layout and interaction immediately, profile persistence waits for hydration, and allowance broadcasts happen after React commits. Guardian’s walletless example is instructional, explicitly not live monitoring, and has no fabricated receipt. Verification and deployment status are recorded separately below.

Verification (local, 2026-10-01): 238 focused tests across 12 files passed; `eslint` clean on touched files; `pnpm --filter @diversifi/web typecheck` clean; `pnpm build` succeeded. A locally served production build confirmed exiting panes leave layout on fresh load and reload, a committed walletless plan persists reload, the Shield inspector reads the exposure-bucketed 65% with inherited chain labels, and the Guardian example is labeled "not live monitoring" with no receipt. Not deployed remotely.

### Expressive clarity, readable instruments, and matching focus (2026-10-01)

Commits `2b485d16` and `53e86e73` replace quiet-by-default guidance with one dominant story across object, reading, selection, and action. Home’s purchasing-power number gains a sign-aware plain-language reading, readable consequences, labeled benchmark coins, and Review protection plan. Shield’s philosophy rail exposes full names and a complete selected-plan tagline; the ring distinguishes Your holdings, Your plan targets, and Preview allocation, and walletless Connect sits before the legend. Wallet connection errors become one attempted-button-owned guidance panel with retry/dismiss, configured-path tooltips, and no raw red provider text. Counterparty matching separates Your need from Details, keeps observer disclosures and settlement controls, labels avoided costs as estimates, and suppresses retained results during a new or failed check. The pre-push gate passed TypeScript and 3,023 tests across 308 files. GitHub reports the Vercel production deployment of `53e86e73` completed; a production smoke test is a separate verification, not implied by that status. No API, settlement engine, Guardian runtime, environment, or Hetzner deployment changed in this release.

### Responsive instrument workbench — equalise interaction, not page height (2026-09-30)

Desktop feedback split the instruments into "too short" and "too long". The old `layout="calibrated"` flag was the wrong contract: Home/Shield carried a 580px opt-in while Exchange/Guardian stayed natural, and every inspector still grew the page vertically. `InstrumentShell` now owns one shared workbench: a viewport-aware resting stage at `lg`, object/inspector/status slots, and — only when the shell itself reaches 720px — a two-column inspection state that keeps the artefact beside its selected detail. Object-level `.instrument-composition` splits artifact/reading at a real 560px container width, with controls spanning below; `.instrument-inspect-hidden` lets secondary object content yield during inspection. Mobile keeps the fold-down grammar. Home loses its duplicate horizon baseplate; Shield's `Other` view replaces the legend in place; Exchange gets a wider pair stage, a semantic From/pivot/To ticket row, and a segmented pair inspector whose Story/Route/Match views own separate jobs; Guardian's mark composes with its state while inspector ownership prevents duplicate CTAs. Stillness is unified: live lines, tilt and shine stop once the user acts or inspects. The misleading `Test defense`/`Reserve ready` preview is removed rather than pretending an illustrative shock computed a result. Wallet menu dismissal moved from a fixed backdrop to outside `pointerdown` so menu actions stay reachable. Regression coverage was authored for the shell, Exchange views/ticket, Guardian CTA hand-off, Home stillness, Shield Other/stress removal and wallet dismissal. `tsc --noEmit` and the focused Exchange/Guardian Vitest files passed before push.

### Return-aware corridor line + privacy re-hide (2026-09-29)

Two small memory rules on the same `since-last-visit` substrate, plus one honesty fix. **Corridor lead beat:** `CorridorLine` now snapshots its beat keys + imminent (≤14d) event ids per pair under `corridor:{from}-{to}`; on a return (snapshot ≥6h old) the line leads once with `Since {elapsed} ·` + the new beat — a scheduled event that entered the 14-day window (nearest first), else a fresh signal beat it didn't know — while the normal rotation continues unprefixed. The lead beat keeps its `stampId` and ✦. Demo views never read or write; nothing leaves the device. **Balance re-hide:** `BalanceVisibilityContext` writes `diversifi.balances.everHidden` the first time a user hides and `lastActiveAt` on every hide/pagehide; coming back after ≥60s re-masks — on `visibilitychange`→visible live, and inside the layout-effect hydration on a fresh mount so a stale visible balance never paints. Users who never hid are untouched. **Honesty:** `resolveStamps` now renders expired scheduled dates as "was scheduled for {Mon D, YYYY}" instead of "held …" — a past date is not a verified outcome (Nigeria's already moved once). Files: `components/swap/CorridorContext.tsx` (`corridorReturnLead`, `corridorVisitValueFor`, snapshot effect), `context/app/BalanceVisibilityContext.tsx` (everHidden/lastActiveAt/re-hide), `lib/stamps.ts` (wording), tests in `lib/__tests__/corridor-context.test.tsx` + `context/app/__tests__/BalanceVisibilityContext.test.tsx`, `/stamps-test` gains a `rest-return` view.

### Stamps: press cited facts onto a move and share the postcard (2026-09-29)

An experiment in expression with zero moderation surface: **no free text anywhere** — a stamp is a circular seal for one curated, dated, cited fact, resolved from the two symbols alone. `lib/stamps.ts` is the single resolver (shared by the sheet, the public page and the OG image): scheduled sourced dates from the new `constants/scheduled-events.ts` (INEC/IEBC/TSE/US midterms/FOMC — hand-sourced, 90-day re-verify), corridor drift vs USD and vs gold, the goods anchor, the risk-event trail, and token provenance watch/keys. Same-fiat and unknown pairs yield `[]`; every stamp carries a named source and a date or it's omitted. `resolveStamps` validates ids for shared links (dedupe, caller order, max 3) and still renders expired events as "held …" for old postcards. The affordance is L2-only: "Stamp your why ✦" on `PairReceipt` and "Stamp what you're watching ✦" in the pair inspector, both opening `StampSheet` (`moved`/`watching`) — postcard + 3 dashed slots over a `FlickScrollRow` tray; a press flies by `layoutId`, lands scale 1.15 → 1 with a deterministic −8°..8° tilt and an ink-bloom ring (reduced motion: instant), haptic on press, a 4th press shakes the slots. Sharing derives url + text from ids and curated names only — `navigator.share`, else WhatsApp/X/copy — landing on `/postcard/[from]/[to]` (SSR-resolved, invalid → neutral brand postcard, "Facts cited by DiversiFi · dated · not advice") with `/api/og/postcard` rendering the seals server-side. Measurement is coarse and demo-gated: `stamp_sheet_open`, `stamp_press`, `postcard_share`. Ships to all users — the question it answers is whether people enjoy it.

Same-day iteration — one fact primitive, two states: a fact flows on a tab's LiveLine (L1) and can be pressed as a stamp (L2); a stamp is a beat you keep. `lib/stamps.ts` now carries a `sentence` per stamp in the dateline grammar and exports granular builders (`comingStampsForFiat`, `watchStampForToken`, `pastStampsForFiat`, …) that `lib/live-lines.ts` composes — `watchBeatForToken` and the risk-event beat are the same fact object, text unchanged, and `LiveBeatText` gained `stampId` (fresh MACRO_SIGNAL beats never get one: 14-day beats can't anchor a durable postcard). Sourced coming events join `homeBeats` and the corridor beats (each side's nearest ≤120 days, beats capped at 4). Doors became "transform, don't append": the receipt's ✓ seal IS the affordance (a ≥44px button beside the flip target, taught once per device via `localStorage['diversifi.stamps.taught']` — three dashed rings bloom once after the confirm, a caption fades for ~4s; reduced motion: no bloom, static caption), and each stampable corridor beat carries a trailing ✦ whose press stills the line and opens `StampSheet` watching-mode with that stamp pre-pressed (`initialStampIds`, validated via `resolveStamps`, no fly on open). `StampSheet` takes a required `entry` (`receipt`/`beat`/`inspector`); `stamp_sheet_open` props became `{mode, entry}`.

### Compliance foundation: geo blocks, sanctions screening, no gamified trading, legal scaffolds (2026-09-29)

Phase 0 before any monetisation — everything defensive and default-closed. **Single source of truth:** new `packages/shared/src/config/jurisdictions.ts` holds the sanctioned list (`CU IR KP SY` + UA sub-regions Crimea/Sevastopol/Donetsk/Luhansk, ISO 3166-2 "43"/"UA-43" accepted) and the `fees`/`thesis`/`perps` env switches — all off unless the env is exactly `'true'`, with a counsel-set per-country override table (empty today). **Edge:** Next 16's renamed `proxy.ts` reads `x-vercel-ip-country[-region]` and rewrites blocked locations to a new plain `/restricted` page at **451**, logging `[compliance] geo_block` (country/region/path, no IP). `/restricted`, the four legal pages, `_next` and static assets stay reachable; everything else — API routes included — blocks. Missing headers pass (local dev). **Screening:** `sanctions-screening.service` hits Chainalysis's free API (`public.chainalysis.com/api/v1/address/{addr}`, `X-API-Key`, 5s timeout, 24h memory cache of `clear`/`blocked` only); any failure is `unavailable`, never a throw. `/api/compliance/screen` serves it; `use-swap` calls it before any wallet prompt — `blocked` aborts with an honest message, `unavailable` is tolerated only while fees are off (fail-closed once `NEXT_PUBLIC_FEATURE_FEES`). Vault autonomy screens the owner and both non-clear outcomes throw `VaultExecutionUnavailableError`, so declines ride the existing journal. **Perps gate:** `getRankedStrategies` drops `HyperliquidPerp` unless `NEXT_PUBLIC_FEATURE_PERPS`; `getChainAssets(998)` returns empty and strategy `prioritizeAssets` lists lose GOLD/SILVER/OIL/COPPER, so no surface proposes an unroutable choice. **No gamified trading:** `use-swap-controller`/`SwapTab` no longer POST swap streak credit (the unread `diversifi_today_swaps_*` localStorage write also removed); the streaks POST rejects non-`claim` sources with 400, and `first-swap` awards only on testnet — mainnet swaps still count toward `totalSwaps`/`totalVolume` stats. `ExperienceContext.recordSwap` stays (a mode change, not a reward); `PairReceipt` stays (a confirmation, not a celebration). **Legal scaffolds:** `/terms`, `/privacy`, `/risk`, `/fees` share one `LegalPage` layout — `noindex` + "Draft — under legal review" banner until `NEXT_PUBLIC_LEGAL_APPROVED`, which also unhides a Terms·Privacy·Risk·Fees row in Home's `MoreOptions`. Factual sections are written true to the code today; unknowns are `[COUNSEL: …]` placeholders. Privacy inventories every user-linked Mongo model, localStorage key, and third party (AI providers, Chainalysis, Blockscout, Privy, Tablestore/Cognee). Docs corrected: `product.md` Fees table and `guardian.md` no longer claim a 0.10% swap spread — none is charged today. Files: `jurisdictions.ts` (+tests), `sanctions-screening.service.ts` (+tests), `proxy.ts` (+tests), `pages/{restricted,terms,privacy,risk,fees}.tsx`, `components/legal/LegalPage.tsx`, `pages/api/compliance/screen.ts` (+test), `pages/api/streaks/[address].ts`, `hooks/use-swap.ts`, `hooks/use-swap-controller.ts`, `components/tabs/SwapTab.tsx`, `components/shared/MoreOptions.tsx`, `lib/vault/executor.ts`, `config/index.ts`, `swap-orchestrator.service.ts`, `strategy.service.ts`, `AGENTS.md`, `product.md`, `guardian.md`, `.env.example`.

Same-day switch: screening is now keyless. `sanctions-screening.service` reads Chainalysis's public on-chain oracle (`isSanctioned(address)` at `0x40C5…C8fb`, same address on Celo and Arbitrum, US/EU/UN designations — a best-effort list Chainalysis doesn't guarantee) via `ProviderFactoryService` — Celo first, Arbitrum on failure or timeout — with the HTTP API demoted to an optional fallback that runs only when both oracle reads fail AND `CHAINALYSIS_SANCTIONS_API_KEY` is set. `source` (`oracle-celo`/`oracle-arbitrum`/`api`) rides the result for decline logs. Why: with no key the API-only path answered `unavailable` and vault autonomy failed closed on every move; the oracle needs no key, so autonomy works again.

Follow-up: the check no longer costs the swap tap anything. `/api/compliance/screen` now rate-limits 20 req/min per IP (429 + `Retry-After`; in-memory per Vercel lambda instance, best-effort like `analytics/event`). Client-side, `lib/compliance-screen.ts` memoises `clear`/`blocked` for 30 min and never caches `unavailable`; `use-swap-controller` prescreens the connected address (silent, skipped in demo mode), so the tap reads a warm cache. A fail-closed 429 surfaces "try again in N seconds". The proxy matcher now skips `_next/static`, `_next/image`, favicons and file extensions — the Node proxy no longer runs on assets; API routes and pages still match, verified live against `next start`. And with perps gated, `prioritizeAssets` substitutes perp symbols with a single PAXG (spot, physically-backed gold) in place — Africapitalism/Buen Vivir keep a routable Commodities leg instead of a gap.

### Shield states one number and the user's total can be hidden (2026-09-29)

Testers said Shield had "too much text" and — separately, more seriously — that for an app *about* FX risk and savings, **the total was hard to find and impossible to hide** in a public place. Both were verifiable in code. The ring's centre stacked five layers in a 152px hole (number `text-2xl` + archetype name + hint sentence + since-visit drift + "Compare plans ▾" kicker), and the *name* was printed twice — badge **and** hole — contradicting its own comment ("the hole never repeats it"). Every added fact had forced the type *down* to `2xs`/`3xs`, which is exactly what "too much text" felt like. Meanwhile the total appeared in three shapes across the app (Home full-mode dial `$${n.toFixed(0)}`, a `2xs` "Your savings ·" strip line, replaced entirely by a diversification % in Simple mode) and nowhere at all on Shield except `· ≈ $2,000` hint fragments; grep confirmed **no privacy control existed anywhere**.

**Cut, not shrink.** The hole is now one fact at a time: `$12,480` / "your savings" at `text-3xl` (`text-2xl` for six-figure totals), with the plan name living once in the badge above, the "of your money follows the plan" sentence deleted (it restated the score), the `3xs` compare kicker retired, and the since-visit drift moved to `ShieldStatusTier`'s transition tier as context rather than a number layer. Legend rows lost the duplicate per-chain percentage (region only at L1; chains are L2), the `Other` row lost its second percentage, and the two-clause projections sentence became "3-year path, projected · the plan keeps $X the current mix loses $Y". The `Test defense` chip lost its dead desktop-only `title` tooltip (`aria-label` + sr-only description already carried it).

**Rotation as flip, not carousel.** The idle hole carries a second face — alignment at `text-4xl` / "aligned" — reached by tap, the flip verb already used by `ProvenanceCoinBack`, with a rotateX+blur swap keyed on the face. The dwell is a one-shot preview — 8s idle swaps to alignment, ~3s hold returns to the total, never repeats; the first tap, slice selection, legend row or plan-badge tap latches stillness permanently, reduced motion skips the auto-swap entirely, and two face dots under the label mark which face is showing. The total itself counts through `useCountUp` when balances change. An auto-rotating ticker was rejected: §5 bans feeds, and the flip already serves discoverability. Consequence: the hole's tap is no longer the compare entry — the badge directly above is (same `onHoleTap`, same action), and the kicker only returns when the hole *cannot* flip (unfunded or unscored rings), where it is the only affordance label.

**Privacy: `BalanceVisibilityProvider` + a header eye.** New persisted context (`diversifi.balances.hidden`, default visible, `localStorage` best-effort) exposes `hidden` and `formatMoney`; the new `BalanceVisibilityToggle` (eye / eye-off, `aria-pressed`, amber-tinted while hidden) sits in the header's control group. Masking is `••••` — deliberately not a fabricated `Balance: 0.0000` (honesty contract) and not a blur, since `TrustFootnote` already claims blur as "a stillness affordance, not a hide". Percentages, plan verdicts, and slice shares stay readable: privacy covers *how much you have*, not what the product thinks. Wired through Shield's hole, gap money hints, `Other` total and projections footer, Home's savings strip, concentration lens, region-inspector amounts, and the fallback hero — all now sharing `lib/money-format.ts` so the total can't drift per surface again. Follow-up sweep closed the leaks that first pass missed: Shield's biggest-gap CTA, slice inspector, and the RWA sleeve's held amount now route through `formatMoney` too, and the provider reads stored state in a layout effect so a saved "hidden" never flashes visible. Deliberately deferred: Exchange's balance chips and the Guardian bounds sheet still show raw amounts (helper exists, call sites untouched) — flagged rather than half-done. Six-figure totals (`$123,456`) step down to `text-2xl` so the face fits the 152px hole. Verified: tsc 0, eslint 0 errors; first pass vitest 71 files / 829 tests green across protect/tabs/app/agent/context/shared/swap/ui; follow-up pass 16 files / 258 tests green across protect/tabs/use-count-up, with new ring tests (flip, one-shot preview returns and never repeats, mid-preview tap latch, badge-tap latch, reduced-motion, mask, six-figure size step, face dots) and a ProtectionTab test that the gap CTA masks. Files: `ProtectionPlanRing.tsx`, `ShieldStatusTier.tsx`, `ProtectionTab.tsx`, `RwaVaultSleeve.tsx`, `HomeRiskTheater.tsx`, `ConnectedOverview.tsx`, `AppHeader.tsx`, `AppProviders.tsx`, `ProtectionPlanRing.test.tsx`, `ProtectionTab.test.tsx`, `design-language.md`, `AGENTS.md`, new `BalanceVisibilityContext.tsx`, `BalanceVisibilityToggle.tsx`, `money-format.ts`.

### Header decluttering: chain state, mode toggle and voice move out of always-on chrome (2026-09-28)

Testers doing an Arc-arrival rehearsal reported the app "getting busier" — not the dock, the header above it. An audit found 8 simultaneous widgets in one 48px bar on every tab, at every size: logo, wordmark, streak badge, a verified dot AND a duplicate "Verified" text chip, the Simple/Full toggle, a voice button, a `ChainPill` (Celo/Arbitrum only), and the wallet button — whose own dropdown already contained a *second*, more complete chain switcher (`ChainSelector`: 5 chains). Two controls doing the same job with different chain lists was a real bug, not just density. **Cuts, not rearrangement:** `ChainPill` deleted; the wallet button's closed face now shows the current chain's icon + short name itself, so "see the chain without hunting" (the 2026-09-03 tester feedback that added `ChainPill` in the first place) survives on the one control that owns chain state. The Simple/Full toggle moved out of permanent chrome into Home's `MoreOptions` disclosure — which, in wiring it up, surfaced that `MoreOptions` (and the `setUserRegion`/`REGIONS` props already threaded through `ConnectedOverview`) had never actually been rendered in production; region selection is reachable for the first time as a result. The header's `VoiceButton` (global, fed `handleTranscription`/`useVoiceIntent` — open wallet tutorial, navigate, set swap prefill) is removed; voice stays only where it's contextual (Ask Guardian's embedded button, chat-only). `useVoiceIntent`'s broader intent-parsing is left intact in `use-app-shell.ts` but is now unreachable from global chrome — a deliberate scope tradeoff, not an oversight, flagged here since it's a capability loss. The redundant "Verified" text chip is gone; the status dot alone carries the meaning via `title`/`aria-label`. `StreakNavBadge`'s header variant collapses to the flame icon alone when idle and expands to the day count on tap/hover/focus — an L0→L1 promotion matching the app's own disclosure grammar; `canClaim` and the rail variant stay fully expanded since those are real actions, not ambient status. Net: 8 header widgets → 3 (logo, one collapsed status signal, wallet button). Verified: tsc 0, lint 0 errors, vitest 281 files / 2,610 tests, `next build` clean. Files: `AppHeader.tsx`, `ChainPill.tsx` (deleted), `WalletButton.tsx`, `StreakNavBadge.tsx`, `MoreOptions.tsx`, `ConnectedOverview.tsx`, `AppShell.tsx`, `design-language.md`, new `WalletButton.chain.test.tsx`/`StreakNavBadge.test.tsx`, rewritten `AppHeader.test.tsx`, `ChainPill.test.tsx` deleted.

### Arc becomes a deposit rail: Arc USDC → CCTP → your wallet on Arbitrum (2026-09-28)

The pitch was "Arc USDC → bridge → protected portfolio on Celo". Checking Circle's current domain tables killed the Celo leg: **Celo is neither a CCTP nor a Gateway domain**, and USDC isn't in the app's Celo token lists. Arbitrum is a CCTP domain, an executable chain, and holds the protective assets, so Arc money lands there. **Built:** Exchange's status tier gains one line, shown only when the wallet really holds ≥ 1 USDC on Arc (a single plain JSON-RPC `balanceOf`, no ethers). It takes the transition slot and the previous occupant drops to the rail. The line opens an inspector: amount (decimal keyboard, Max that leaves 0.05 USDC Arc gas plus the fee), Circle's live forwarding fee ("up to $X · you receive at least $Y"; no quote → no burn, never a guessed `maxFee`), and one CTA. The trip renders as three steps (sign on Arc → Circle delivers → arrives on Arbitrum). The burn hash is persisted before anything else, so a reload resumes the delivery watch. If Circle attests but doesn't forward (after 5 min or `forwardState: FAILED`), "Finish on Arbitrum" mints with the user's signer. Arrival shows both explorer links and "Protect it — move into gold (PAXG)", which prefills the ticket USDC → PAXG on Arbitrum, and says so when the wallet has no Arbitrum ETH for that swap. Cancels are silent, failures buzz once, arrival confirms. ethers + `cctp-service` load only on the tap. **Fixed:** `cctp-service.burn()` defaulted to Fast Transfer, which Circle lists as N/A when Arc is the source. Chains now carry `fastTransferSource` (Arc false → Standard, no protocol fee), and `feeEntryFor` never lets a Fast burn borrow a Standard price. **Step 1 cleanup:** the never-read `ARC_NETWORK`/`PREMIUM_DATA` flags are deleted (setup.md no longer tells anyone to set `NEXT_PUBLIC_ENABLE_ARC`). The research-funding rail, true but invisible, gets one L2 row in Guardian's Limits & controls (`ResearchFundingLine`, renders nothing without a real balance or draw); IntelligenceHistory's "Funding wallet" is now "USDC on Arc". **Gate:** `NEXT_PUBLIC_ARC_ARRIVAL` = `mainnet` | `testnet` | `off`. The default is testnet in development and off in production and tests, so production stays off until one small real mainnet transfer has been made end to end. Arc stays out of `isSupported`; the wallet visits Arc only to sign the burn and is parked back on Arbitrum. Not verified: no live transfer on either network yet. The Arc mainnet RPC/explorer URLs come from existing config. Iris `forwardState` handling follows the docs' field names untested. Next: gasless first swap on arrival; Celo leg via LiFi only on demand. Verified: tsc (web + shared) 0, lint 0 errors, vitest 278 files / 2,590 tests, `next build` clean, CCTP/Iris code absent from first-load chunks. Files: `cctp-service.ts` (+tests), `lib/arc-arrival.ts` (+tests), `hooks/use-arc-arrival.ts`, `components/swap/ArcArrival.tsx` (+tests), `ExchangeTab.tsx`, `ResearchFundingLine.tsx`, `GuardianBoundsSheet.tsx`, `AgentTab.tsx`, `IntelligenceHistory.tsx`, both `config/features.ts`, `.env.example`, `rails.md`, `roadmap.md`, `integrations.md`, `setup.md`, `AGENTS.md`.

### Feel pass: instant first paint, sheets that follow the finger, haptics that reach iOS (2026-09-28)

A rubric audit (perceived performance, motion, platform conventions, resilience) scored the design contract high but the "feels instant" plumbing low. This wave fixes the plumbing; the bulk of it rode into `02f23084` by accident (a parallel `git add -A`), this entry is its record. **First paint:** Inter was configured in Tailwind but never loaded — every device got its own fallback; now `next/font` self-hosts it with a metric-matched fallback, exposed as `--font-sans` on `:root` so portalled sheets inherit it. The pre-hydration theme script picked dark by time of day while `ThemeContext` followed the OS, so the page flipped after mount whenever they disagreed — both now read `prefers-color-scheme`; `theme-color` gets light/dark media variants and the duplicate iOS status-bar tag is gone. The `_app` ready-gate rendered nothing server-side; it now server-renders the `InstrumentWait` coin ("Opening DiversiFi", `animateIn={false}` because framer serialises `opacity: 0` into the HTML). **Cold start:** Privy + Wagmi + React Query + viem chains moved to `context/privy-host.tsx`, a lazily loaded chunk mounted as a *leaf sibling* of the app (mounting it later never remounts the tree); `context/PrivyProvider.tsx` is now a facade whose `usePrivy`/`useWallets` return a not-ready snapshot until the host reports. Returning Privy sessions mount it immediately, walletless visitors on idle, and a Connect tap mounts-and-waits (`useEnsurePrivyReady`) so the first tap still opens login. Verified Privy is absent from `/` + `/_app` first-load chunks. Dock neighbours preload on idle and on pointer-down/hover (`lib/tab-preload.ts`, skipped under Save-Data). **Sheets:** `InspectorSheet` and `TokenPickerSheet` track the finger from their handle (`dragControls`, ~1:1 downward elastic), dismiss on 80px or a >500px/s downward flick, spring back otherwise, and tick once when a drag crosses the dismiss line (`useDismissDetent`). `hooks/use-dismissible-layer.ts` gives every layer Escape and back-gesture close, topmost-only, by pushing one same-URL history entry consumed via `Router.beforePopState`; UI closes pop it again, and never when the app already navigated away. **Resilience:** `OfflineBanner` (one quiet line, "Back online" on return); `executeSwap` refuses offline before any wallet prompt and gains a ref latch so two taps in one frame can't start two swaps; `lib/query-client.ts` sets the React Query policy (pause offline, ≤2 retries with backoff, never on 4xx, mutations never retry) — today it governs wagmi's internal queries only. **Tokens:** semantic `--surface-page|raised|sunken`, `--ink|-muted|-subtle`, `--line` (RGB channels, dark overrides in `.dark`) wired as `bg-surface`/`text-ink-muted`/`border-line`; `text-2xs`/`text-3xs` (rem) replace 405 `text-[11px]`/`text-[10px]`; `--tap-min` (44px) backs `min-h-tap`/`min-w-tap`/`size-tap`, replacing 139 arbitrary values — pixel-identical at default root size. **Compositor:** the receipt travel coin animates `x` on a full-width carrier (was `left`), five progress bars animate `scaleX` (was `width`), `springPress` joins the motion tokens and ~25 inline springs now use tokens (`BEAM_SETTLE`, `MOOD_SPRING`, `GAZE_SPRING` stay as deliberate named characters). **Haptics:** `lib/haptics` routes to the Farcaster host's native `sdk.haptics` once `use-app-init` confirms the capability — the only path to the Taptic Engine on iOS, where `navigator.vibrate` doesn't exist; `VoiceButton`'s ad-hoc `actions.hapticFeedback` cast (a non-API call) is replaced, dropping its static SDK import. Swap outcomes are now felt once per attempt: success → confirm, real failure → error, cancel → silent. Not changed: `height:auto` accordions, and nothing was browser-tested on device. Verified: tsc 0, lint 0 errors, vitest 276 files / 2,571 tests, `next build` clean. Files: `_app.tsx`, `_document.tsx`, `tailwind.config.js`, `tokens.css`, `PrivyProvider.tsx`, `privy-host.tsx`, `query-client.ts`, `tab-preload.ts`, `use-dismissible-layer.ts`, `use-online-status.ts`, `OfflineBanner.tsx`, `InspectorSheet.tsx`, `TokenPickerSheet.tsx`, `InstrumentWait.tsx`, `TabContentRouter.tsx`, `TabNavigation.tsx`, `use-wallet.ts`, `use-swap-controller.ts`, `haptics.ts`, `use-app-init.ts`, `VoiceButton.tsx`, `motion-tokens.ts`, `PairStage.tsx`, the five bar components, 11 spring call-sites, ~90 files for the token codemod, new `lib/__tests__/feel-and-resilience.test.ts`.

### Guardian memory providers get honest availability + the real Cognee Cloud API (2026-09-28)

The production smoke run (`pnpm smoke-guardian-memory --url … --allow-remote`) exposed three lies: the providers endpoint reported `available` from config alone, the Cognee client targeted a non-existent API (`https://api.cognee.ai` accepted TCP and timed out — every call was `fetch failed`), and the Cognee adapter's `add` returned facts as remembered even when the write failed. Fixes: `GuardianMemoryProvider.health()` adds a ~2 s authenticated probe (Tablestore `listMemories` on a `guardian_probe` tenant; Cognee `GET /api/v1/datasets/`), cached 10 min on success / 2 min on failure, and `listAvailableProviders()` reports `available = configured && healthy` with `reason: not_configured | unreachable` — the UI shows "Unavailable right now" and the footer "— unavailable" rather than letting users pick a dead backend. `add` on both providers returns only confirmed writes, so the extract endpoint's `remembered` is reality. `cognee-memory-service.ts` was rewritten for the tenant-scoped Cloud API — `COGNEE_API_URL` is now required (`https://<tenant>.aws.cognee.ai`, no default), `X-Api-Key` + optional `X-Tenant-Id` headers, `POST /api/v1/add` as multipart (`datasetName` + repeated `raw_data`), datasets/data managed under `/api/v1/datasets/` — and the guardian-facts adapter stores one data item per fact with native `DELETE …/data/{data_id}` and no cognify (the single-JSON-doc strategy is gone). Tablestore's ops docs corrected back to `cn-beijing` with a note that the RAM user `diversifi-memory-agent` must be enabled. The smoke script now prints each provider's `reason` and skips unavailable providers (exiting non-zero if nothing passed).

### Guardian memory becomes opt-in, consent-scoped, and provider-portable (2026-09-28)

The advisor previously keyed memory on the unauthenticated request-body `address` — enabling the backend would have let anyone inject another wallet's memories into their own advice — and it wrote implicit transcripts (`persistInteraction` in advisor-core and the guardian loop, plus a webhook Cognee write). Now memory is a user choice, default Off: "This device" keeps ≤12 facts (140 chars, 30-day expiry) in localStorage and sends them with each question; "Across devices" stores the same facts server-side under the signature-verified address at the user-picked provider — Tablestore (`guardian_facts` scope, native per-fact delete) or Cognee (`guardian_facts_<address>` dataset, single marked JSON doc rewritten on change, dataset deleted on forget). Extraction runs after a reply via a small JSON LLM call with a server-side secrets backstop; remembered facts surface as quiet "Remembered: … · Undo" lines. `/api/agent/memory` gained providers/list/extract/remove endpoints; bare DELETE still forgets everything including legacy scopes. `memoryConsolidationService` and the guardian-loop sweep were left untouched — they no-op without raw memories.

### Macro-signal rehearsals stop producing news or side effects (2026-09-28)

A production audit of `pnpm rehearse-macro-signal --send --allow-remote` found the path exercised too much: 8 authenticated webhook calls, 2 rehearsal echoes (one pending, one record #208), zero intents queued, zero executions, zero decisions, and zero active permissions at the time — record #208 had anchored `MACRO_SIGNAL:RATE_CUT` and echoed readable fake news into `ledgerreasonings` (and Cognee) because the model dropped the "[Rehearsal]" label. The webhook now detects rehearsal payloads by `metadata.rehearsal` or the `rehearsal.local` source host (`lib/macro-rehearsal.ts` is the one source; `corridor-context.ts` imports its constants), walks the same eligibility count but reports it as `usersWouldUpdate` with `usersUpdated: 0` — no `enqueueRecommendation`, no event-bus publish, no Cognee write — and anchors under `MACRO_SIGNAL:REHEARSAL` with a server-forced `[Rehearsal — not a market event]` echo. Readers filter by action, not text: `corridorSignalsFor`, `use-macro-signals`, and the health check's silence alarm all exclude `MACRO_SIGNAL:REHEARSAL` (the text filter stays as backstop). `send-test-macro-signal.ts` reports rehearsal and macro rows separately and prints `usersWouldUpdate`; remote targets still require `--allow-remote` because the run writes one permanent, clearly typed on-chain record.

### Shield compare/picker becomes a ring transformation, not a card row (2026-09-28)

Compare mode used to grow downward: full ring, then a row of 260px `ProtectionPlanGallery` cards, then a tap opened an InspectorSheet — ~1,000px on a phone and the ring re-sliced out of view (and for funded wallets it didn't re-slice at all — the ring drew holdings, never the previewed plan). Now it's a transformation: the ring goes compact (130px, hole kept) with the current plan as a faint concentric outline behind it (`ghostLegs`), the onboarding `LensCoinSelector` slides in as a scrollable coin rail (drag-guarded via `useDidDrag`, tap reports its centre to `useAmbientOrigin`), a coin previews — `forcePlanLegs` fixes the funded-wallet bug — a second tap opens the details sheet (delta sentence deleted; the hole carries name + `compactPlanDelta`, "+15% PAXG · −10% KESm"), and "Use this plan" commits. Hole tap exits compare. Same grammar walletless: hole tap enters compare, coin previews (no longer instant-commit), "← Your plan" exits. `ProtectionPlanGallery` deleted; `protection-cards/` stays for share/OG images. Files: `ProtectionPlanRing.tsx` (compact/ghostLegs/forcePlanLegs/holeOverride/holeActionLabel + framer `layout`), `LensCoinSelector.tsx` (scrollable/onTapPoint), new `PhilosophyCoinRail.tsx` + `philosophy-lenses.ts`, `plan-preview.ts` (`compactPlanDelta`), `ProtectionTab.tsx`, `ProtectionNotConnected.tsx`, `ShieldSliceInspector.tsx` (plan-delta gone), tests, `design-language.md` §5.

### StableFX evaluated: business execution venue, not a retail one (2026-09-28)

StableFX went live on Arc mainnet on 2026-09-22, so the "parked" note in `rails.md`/`roadmap.md` was stale. Research against Circle's docs and public OpenAPI spec: RFQ across competing makers (<500 ms), atomic PvP escrow on Arc, 24/7, settlement windows of 30 min / 1 h / 24 h, 10 USDC minimum, permissioned (KYB takers, individually owned wallets), non-custodial signing (EIP-712 / Permit2), plus `reference` quotes and a `delegate` funding mode. Fit: execution for KYB'd business users behind the payment-cycle report, a 24/7 route where Mento reports `market_closed`, and new MXN/KRW/SEK/TRY corridors. Not a fit: retail savers, NGN/GHS/KES/XOF/COP/PHP, or forward protection beyond 24 h. `rails.md` gains a StableFX section and a corrected Arc currency roster; `integrations.md` gains the business pilot plan (sandbox probe → one business pilot → weekend route → executable pricing) gated on seven open questions for Circle; `roadmap.md` phase 4 is now "under evaluation". No code changed.

### Two experience modes, cycle inspector restructure, dead persona settings (2026-09-28)

Three cleanups in one pass. **Two modes:** `UserExperienceMode` collapses `beginner | intermediate | advanced` into `simple | full` — intermediate and advanced showed the same dock once Learn retired. Stored values migrate on hydrate (`beginner`→`simple`, the rest →`full`, storage rewritten); the swap-count auto-upgrade fires at 3 swaps (the 10-swap tier is gone) in both the mount effect and `recordSwap`. The header's emoji mode button + stale "power analytics" tooltip are replaced by the same Simple | Full radiogroup the plan floor uses, shown in both modes at `sm+`; a Guardian hand-off from Simple now switches to Full (was intermediate). `HomeSections` drops `isStandard`/`isAdvanced` (`isBeginner` → `isSimple`); slippage and every former advanced/intermediate gate now key off `full`. **Cycle inspector restructure:** `PaymentCycleReport` loses its teal card shell and "Payment readiness" eyebrow — the result is the object with one CTA (watch / watching · Stop / quiet connect line), and Guardian recommendation + consent + Markdown/CSV export + saved cycles sit one tap deeper as in-sheet view swaps ("Details & export →" / "Your cycles…") — the lens pattern, no accordions. Post-report the form collapses to a one-line summary with Edit. `ShieldSliceInspector` no longer embeds a second copy of the report under a payment-cycle slice — a text doorway opens the shared inspector. `AIChat`'s `open_cycle_review` finally works: `navigateWithIntent('protect', { lens: 'cycle' })` + `setFocusedCycleId` (a bare `setActiveTab` left the report unmounted and the focus lost); focus opens the cycles view and highlights the row. `LastCycleDrag` validates inline (`role="alert"`), clears stale results on currency change, drops the "converting on arrival" box that restated the hero, and folds `totalDragPct` into the hero sub-line. **Dead persona settings:** `content.hero` (+ `HeroContent`/`buildHeroContent`), `primaryCTA`, `tabLabels`, `displayCurrency` and `currencyFlag` leave `AdaptiveConfig` — the config is now `{ persona, content: { contextualBanner, shieldMorph } }`; `TabNavigation` labels come only from `TAB_LABELS`, and ConnectedOverview's geo-failed fallback (which rendered a raw "🔄 cycle" enum) is deleted in favour of the standard shield CTA. Files: `types.ts`, `ExperienceContext.tsx`, `constants/tabs.ts`, `guardian-visibility.ts`, `use-home-sections.ts`, `TabContentRouter.tsx`, `AppHeader.tsx`, `TabComponents.tsx`, `SwapInterface.tsx`, `TokenSelector.tsx`, `PaymentCycleReport.tsx`, `LastCycleDrag.tsx`, `ShieldSliceInspector.tsx`, `ProtectionTab.tsx`, `AIChat.tsx`, `use-signal-detector.ts`, `AdaptiveContext.tsx`, `ConnectedOverview.tsx`, `TabNavigation.tsx`, `FloatingControls.tsx`, `ProtectionNotConnected.tsx`, tests, `AGENTS.md`, `design-language.md` §5.

### Tab strategy: Guardian on request, fixed dock, Learn retired, Shield business morph (2026-09-28)

Four settled navigation changes landed together. **Guardian on request:** a hand-off or `?tab=agent` in beginner mode used to bounce to the first dock tab (the hidden-tab effect snapped `activeTab` back); now `TabContentRouter` promotes beginner → intermediate so the dock grows by one and Guardian opens with its `guardianContext` intact. **Fixed dock order:** the dock is always `TAB_IDS` clipped by visibility — `content.tabOrder` and both `adaptiveOrder` sorts are deleted from `ContentRouting`, `AdaptiveContext`, `TabContentRouter` and `TabNavigation`, so personas morph surfaces but never reorder the dock. **Learn retired:** `info` leaves `TAB_IDS`/`TAB_LABELS` (dock is Shield / Home / Exchange / Guardian in every mode); `InfoTab`, its skeleton and test are deleted; `LEGACY_TAB_MAP.info → protect` applies to both `?tab=` and the saved tab so old links and stored sessions land on Shield; the wealth calculator survives as Shield's empty-wallet inspector (`ProtectionCalculator`). **One Shield setting for business:** `ContentRouting`'s `shieldSections`/`showBusiness`/`showYield` collapse into `shieldMorph: "plan" | "cycle"` (`guardianMode` removed too — it had no consumer). Importer/BPO personas and `upcoming_payment` get `"cycle"`: `ShieldStatusTier`'s rail then offers "What FX timing costs your next payment →" (opens the payment-cycle inspector, plan-independent) in place of the RWA rail, connected and walletless. The `ExperienceModeNotification` upsell card is deleted (its copy named the wrong feature; the header toggle and swap-count auto-upgrade stay). `ExperienceContext` now exposes `hydrated`, and the router's hidden-tab effect waits for it — the provider starts at `'beginner'` before reading storage, so a restored `activeTab: 'agent'` could otherwise downgrade an advanced user (or, before this change, bounce them off Guardian). Verified: tsc, lint (0 errors), full vitest 266 files / 2,425 tests. Files: `constants/tabs.ts`, `TabContentRouter.tsx`, `TabNavigation.tsx`, `use-signal-detector.ts`, `AdaptiveContext.tsx`, `NavigationContext.tsx`, `SwapTab.tsx`, `ShieldStatusTier.tsx`, `ProtectionNotConnected.tsx`, `ProtectionTab.tsx`, deleted `InfoTab`/`InfoSkeleton`/`ExperienceModeNotification` (+tests), `AGENTS.md`, `design-language.md` §5, `product.md`.

### One FX-drag tool: the standalone calculator folds into the cycle inspector (2026-09-28)

Two surfaces used to answer "what does FX timing cost my payment cycle?" — the public `/fx-drag-calculator` page and Shield's payment-cycle inspector — linked by full-page reloads. Now the inspector owns both: a two-segment control ("Next payment" | "Last cycle") styled on `PlanFloorControl` switches bodies on the same draft. The historical engine is `LastCycleDrag` inside `PaymentCycleReport`; its window is computed by the new shared `representative-cycle.ts` — a trailing 73-day window ending 2 days before today (the open dataset publishes with a lag), replacing the page's hard-coded 2025 window that was never disclosed. No sample prefill: a GHS 15.90 rate against a 2026 window was nonsense, so all fields start empty. "Track your next payment →" seeds the draft amount and flips to the forward report in place — no navigation. `/fx-drag-calculator` is now a thin doorway (Head + `router.replace('/?tab=protect&cycle=last')`, same contract as `/rwa-vaults`) that preserves currency memory by seeding the draft from `fx-drag-currency` or onboarding's country. `?cycle=last` opens the inspector in 'last' mode; `?cycle=1` and the `lens: 'cycle'` intent stay 'next'. FxNettingRail's footnote — which sent "weighing a future payment?" visitors to the historical page — now `navigateWithIntent('protect', { lens: 'cycle' })`. Files: `representative-cycle.ts` (+test), `LastCycleDrag.tsx`, `PaymentCycleReport.tsx`, `ShieldSliceInspector.tsx`, `ProtectionTab.tsx`, `use-payment-cycle.ts` (`readPaymentCycleDraft`), `fx-drag-calculator.tsx`, `FxNettingRail.tsx`, `RiskPhase.tsx`.

### Coherence pass from a live walkthrough; chain matrix phase 0 (2026-09-27)

**Funnel first.** The funnel (`funnelevents`, db `DiversiFiCluster`; the local `.env.local` URI names `DiversifiCluster`, so `pnpm funnel-outcomes` reads an empty database) shows 30-day onboarding at 99 sessions → 11 risk moment → 5 philosophy. The first screen is the leak. A 390px walkthrough on production (Nigeria) found the causes, and each one is fixed and re-verified on a local build.

**Onboarding.**
- Picking a country now goes straight to the numbers. It used to take CTA → picker → pick → "Show me the numbers".
- The country-request form only appears when a search finds nothing.
- The duplicate bottom "Explore the app" exit is removed.
- The risk card no longer shows "● Live 1Y" beside a 5Y curated figure. It reads "Curated history · reviewed …" or "Live · as of …" depending on the data behind the number.
- The plan preview dropped "Followed gold over 5 years… preserved". That was the 20%-in-gold counterfactual shown under plans that hold no gold, and it repeated the risk step.
- The preview chips, the Africapitalism tagline and the plan switcher now show canonical tickers (USDm/EURm, via `displayToken`) instead of cUSD/cEUR.
- The plan stage grows with the lens panel. At 390px the panel had covered both the heading and the money-purpose control.
- The money-purpose control has a visible label ("When will you need this money?").
- Copy is in sentence case: "Choose your plan", "Connect wallet to start".

**Continuity.**
- Home continues the onboarding horizon for the session (`constants/moment-horizon.ts`). Onboarding said "−72% (5Y)" and Home then said "+12% (1Y)".
- Exchange opens on the visitor's own currency → USDm (NGNm → USDm), including when geo resolves after mount. It used to open on EUR → GHS.
- Walletless Exchange no longer offers "Explore a sample plan" while sample data is on elsewhere. It shows "Sample data on · Exit".
- The mobile header always shows the wordmark. It had been an empty white bar.
- Content clears the Ask Guardian FAB (`pb-36`).
- The Shield projection reads "3-year path, projected… following the plan keeps $X of it".

**FX drag calculator.**
- Annualizing is fixed. The old `52/window/4` factor made "per year" (GHS 6.8k) smaller than one cycle (GHS 38k); it is now ~5 cycles → GHS 190k, with the assumption in the label.
- A "came out ahead" state was added.
- "That X stays in your business" had the meaning backwards. It now reads "Converting on arrival would have kept X".
- USD amounts in the warning line are formatted.
- The calculator defaults to the visitor's onboarding currency.
- Non-GHS visitors start with empty fields instead of the GHS sample. A GHS/USD rate in NGN produced "timing worked in your favour".

**Loops closed.**
- `graduation_signal_detected` is written once per wallet (`GuardianState.graduationSignalDetectedAt`, atomic claim, coarse props, no address), so the client's viewed/clicked/dismissed events have a denominator.
- The calculator is linked from onboarding's business hint and from the payment-cycle report.
- A Shield plan commit syncs `vault.strategy` silently, but only with a cached wallet proof. Otherwise Limits & controls shows the drift and offers one-tap "Follow {plan}".

**Chain-capability matrix, phase 0.**
- `packages/shared/src/config/chain-capabilities.ts` (`getChainCapabilities`, `chainsWith`) is now the one table.
- `ChainDetectionService.isSupported`, wallet `isSupportedChainId`/`SUPPORTED_CHAIN_IDS` and the Guardian daily-limit chains delegate to it.
- It fixes a real divergence: the daily-limit list named retired Celo Alfajores (44787) and omitted Celo Sepolia.
- Invariant tests cover: swap ⇒ walletAddable + RPC + explicit token map; limit ⇒ swap; autonomy ⇒ limit; unknown chain ⇒ nothing; and `hasTokenMap` ≡ the chains `getTokenAddresses` answers for itself.

**Macro signal: diagnosed, not fixed.** `FIRECRAWL_API_KEY` is missing on the production server and locally. Only the webhook secret is set. There are zero Firecrawl lines in any PM2 log since 2026-07-31, so no monitor was ever registered and the webhook was never called. `--verify-only` against production shows 0 `MACRO_SIGNAL` rows. The key is not in `required-env.json`, so the drift check never flagged it. To fix: add the key, run `scripts/setup-firecrawl-monitors.ts`, then redeploy with `DEPLOY_SYNC_ENV=true`.

**Resolved 2026-09-28.** Key set in `.env.local` and on the server (direct append — `DEPLOY_SYNC_ENV=true` was the wrong tool; it overwrites the server `.env` wholesale and would have dropped 17 server-only keys including `AGENTIC_ID_PRIVATE_KEY` and `PRIVY_APP_SECRET`). Both `FIRECRAWL_*` vars are now in `required-env.json` so the drift gate catches a recurrence. All 7 monitors registered (the plan rate-limits creates to ~3/min — the script now takes `MONITOR_ONLY` + paced creates). Deployed; webhook answers 401 to unsigned POSTs. First organic signal lands on monitor schedules; verify with `pnpm rehearse-macro-signal --verify-only`.

**User testing.** A moderated script for 3–5 sessions on low-end Android (9 tasks) is kept locally at `docs/internal/user-testing-script.md`, which is gitignored like the rest of `docs/internal`.

Verified: tsc, lint (0 errors), `pnpm build`, vitest 262 files / 2,392 tests, browser re-check at 390px.

### One agent name, one grant path, a business doorway (2026-09-27)

**Naming.** Guardian is the only agent name users see. "Auto-Saver", "Advisor" (the system prompt said "You are DiversiFi Advisor"; chat errors, the email header and memory lines said it too), "Protection Settings" and "Custom Strategy" are retired from copy. The canonical table is `docs/product.md` § Vocabulary, and `lib/__tests__/vocabulary.test.ts` fails on any retired name in a string literal. Tab labels have one source (`TAB_LABELS`): TabNavigation and the adaptive configs read it, and the stale `packages/shared/src/constants/tabs.ts` is deleted.

**Trust moment.** The default permission (COPILOT) never auto-executes. The loop skips it, yet the setup modal said "Auto-Saver may swap up to $N". Its copy is now "Set a daily limit", "Guardian proposes… you approve each one" and "Sign in wallet". The expired-limit CTA renews the limit instead of routing to a funding screen that doesn't exist. Autonomy has one path, "Let Guardian act for you": the ERC-7715 cap is signed first, then the permission is re-signed as GUARDIAN at the same limit, shown read-only. Previously the grant modal's limit chips were ignored and the grant never upgraded the tier. The old path is gone: `GuardianMobileWizard`, reachable from Shield, signed GUARDIAN with a free-form limit ×30. It is replaced by the change-only `GuardianPlanSwitcher`, and Shield now hands off to the Guardian tab. Monitoring copy has an autonomous variant (`GUARDIAN_AUTONOMOUS_COPY`). Limits & controls holds limits only. `GuardianWDKStatus` is deleted: it duplicated the object, used a pulsing dot and claimed it "rebalances". `AutomationSettings` sits behind "Notifications & integrations →", lazy-loaded, without its status tiles, raw identity string or duplicate spend readout. `AIChat.tsx` went from 1,476 to 1,076 lines (`ChatActionWidgets`, `ai-chat-helpers`, `ModelSettingsModal`), and the hold widget's infinite pulse is gone. Limits constants live in `constants/guardian-limits.ts`.

**Business doorway.** A new `lens: 'cycle'` intent (and `?tab=protect&cycle=1`) opens Shield's payment-cycle inspector without a plan slice, and walletless visitors get it too. Before, `PaymentCycleReport` only appeared after tapping an allocated slice. Home's payment-cycle line now opens the cycle report ("See what FX timing costs this payment →") instead of netting. The graduation prompt is live: `useGraduationSignal` had no consumer. It is the Home transition after payment-cycle, phrased as a question from the wallet's own signals, dismissible, and emits `graduation_prompt_viewed/clicked/dismissed`. On `/fx-drag-calculator`, a rules-of-hooks bug is fixed (the early return came before `useCallback`). The uncurated "months of rent in Accra / years of income" anchors are removed. "Track your next payment →" seeds the cycle draft and lands in the inspector. New events `fx_drag_calculated` and `fx_drag_handoff` were added. Stale "FX Corridor dashboard is live below" and "FX drag is eating your margins" copy is replaced. Verified: tsc, lint (0 errors), `pnpm build`, full vitest 260 files / 2,369 tests.

### Shield RWA lens leads with holdable assets; IXS moves off-app (2026-09-26)

`?tab=protect&sleeve=rwa` used to open a sheet of five IXS vault rows (all Ethereum, KYC, advisory) and, when connected, split the plan's PAXG wedge into money-market and private-credit wedges — gold turning into credit, and walletless visitors never saw the ring change at all. Now the lens leads with what a wallet can hold: USDY, syrupUSDC and PAXG on Arbitrum, each with its plan/held share, the curated provenance from `token-provenance.ts` (backing, keys, `asOf`) and a live figure from the new `rwa-market-service.ts` → `GET /api/agent/rwa-market` (DeFiLlama Ondo-on-Arbitrum and Maple USDC pool APY, CoinGecko PAXG; 10-minute cache; a missing provider leaves the figure absent, never a default). The ring keeps the RWA wedges in color, turns every other wedge gray, and reads "N% tokenized assets" in the center (one labelled preview wedge when the plan has none). It does the same on the walletless ghost ring, and the status tier can now reopen it (it had been URL-only). One CTA: "Review move to X". It never targets an asset without a route, so USDY is marked "no swap route right now" (the 2026-09-25 Arbitrum finding, `UNROUTABLE_SWAP_TOKENS` now a leaf module in `constants/unroutable-swap-tokens.ts`), and the Islamic lens excludes interest-bearing USDY/syrupUSDC and targets PAXG. Walletless visitors get Connect instead. IXS stays as a quiet "Licensed vaults, off-app" section with the SERV rail and a text link. `rwa-assets.ts` is now claim-free — its undated "~5% APY / No KYC / Morpho-powered" copy is gone (live USDY reads 3.59%; syrupUSDC is Maple). Files: `ProtectionPlanRing.tsx`, `RwaVaultSleeve.tsx`, `ShieldSliceInspector.tsx`, `ShieldStatusTier.tsx`, `ProtectionNotConnected.tsx`, `ProtectionTab.tsx`, `rwa-assets.ts`, `use-rwa-market.ts` (+tests).

### Verified wallets claim G$; daily health alarm; outcome funnel; FX market-closed state (2026-09-25)

Daily G$ claiming now needs only GoodDollar verification — the $1+ swap gate is gone (swaps still build the streak). A daily GitHub Action (`.github/workflows/health-check.yml`, 07:00 UTC + manual) runs `pnpm check-swap-routes` and reads `/api/status` + `/api/agent/status`; low/blocked ledger gas, degraded/stale Guardian runs or a dead route open one `health-alert` issue, which it closes on recovery. Its first run (a Friday night) exposed a real product state: Mento v3 stops quoting when FX markets close (FPMM "FX market is currently closed"; oracle pools "no valid median"). That is now its own `market_closed` class — the ticket says "FX market closed — try again when it reopens" instead of blaming a missing pool, LiFi still fills most stable pairs meanwhile, and the route check reports MARKET-CLOSED rather than failing. `swap_outcome` / `claim_outcome` funnel events (coarse, demo-gated) plus `pnpm funnel-outcomes` make Exchange completion measurable. Also: Signal Lens takes an injected Gateway evaluator (literal `import('ai')` in apps/web; the `new Function` loader is gone), the Hetzner overlay ships only packages the trace left incomplete, the 0G SDK include is scoped to the 30 routes that trace it (standalone 261M → 235M), Arbitrum's picker drops USDY (`UNROUTABLE_SWAP_TOKENS`, re-checked by the route check), and Ask Guardian loses the READY label and crossfades the FAB → panel morph.

### Ledger spend cut to ≈$0.3/month (2026-09-25)

The Guardian heartbeat dropped from every-30-minutes to a deliberate rail cadence owned by the Hetzner crontab: `POST /api/agent/guardian-heartbeat` now takes an optional `rails` list (`primary` | `caribbean` | `apac` | `mirror`; absent = all four; unknown → 400), and the cron sends `{"rails":["primary","caribbean","mirror"]}` every 2 days plus `{"rails":["apac"]}` weekly. Measured per-write costs (Celo ≈$0.004, Arbitrum ≈$0.012, HashKey ≈$0.011, 0G ≈$0.0001) put the old 48-writes/day schedule at ≈$7–10/month and the new one at ≈$0.2–0.35/month — every advisory is still individually anchored, no digest. Same session fixed the write economics around it: per-write gas is now `estimateGas × 1.25` (was a hardcoded 500k limit that priced Celo writes at 0.201 CELO against a real 0.046), underfunded signers skip with a stable `underfunded:` error instead of broadcasting a doomed tx, `/api/status` reports per-chain `ledgerGas` runway, the Hetzner deploy rsyncs the full 104-package runtime closure and smoke-requires every runtime root post-restart, and `check-env-parity.sh` reconciles Vercel/server/required env names. The heartbeat run-freshness window moved to 6 days to match the 2-day cadence.

### Daily G$ claim restored; Ask Guardian docks beside the page on desktop (2026-09-25)

Every G$ claim and face-verification attempt had been failing silently: `GoodDollarService.fromWeb3Provider` built the viem wallet client without an `account`, and `@goodsdks/citizen-sdk`'s `IdentitySDK`/`ClaimSDK` constructors throw on that before any wallet prompt (reproduced against the installed SDK). The failure was then hidden — the fallback `window.open` ran after awaits and was popup-blocked, errors rendered only in Home's claim rail, verify moved to "awaiting" on failure, and the no-wallet path reported success. Now: SDK 1.2.7, account attached, reads over the app's Celo RPC, the wallet is switched (or Celo added) before claiming, `getWalletClaimStatus()` gates `claim()` (unverified wallets get a verify prompt instead of the SDK's hard redirect; already-claimed shows the real next reset from `periodStart`/`currentDay`), linked wallets count as verified (`root ≠ 0`, entitlement on the root), failures toast where the user tapped, and ClaimRail's error line carries a real "Claim on GoodDollar →" link. Face verification opens a named popup synchronously on desktop (re-checks when it closes) and redirects on mobile/MiniPay/Farcaster. A regression test constructs the real SDK from the service's clients. Live read-only check: 4 recent mainnet claimers read as whitelisted + already claimed with the real 12:00 UTC reset. The $1+ swap gate on claiming is unchanged (product decision pending). Separately, Ask Guardian on desktop (≥lg) is a right-docked 420px panel with no scrim: the FAB morphs into it (shared `layoutId`), ⌘K / "/" open and Esc closes, the header carries "Looking at: {tab} · {pair}", Settings/History/New sit behind one ⋯ menu, chips are per-tab questions (tiers on hover), the balance is one quiet footer line, the mascot thinks/nods instead of looping, and at ≥1180px the app column reflows so the panel covers nothing. Mobile keeps the bottom sheet. Files: `gooddollar-service.ts`, `use-streak-rewards.tsx`, `use-claim-flow.tsx`, `ClaimRail.tsx`, `AIChat.tsx`, `FloatingControls.tsx`, `FreemiumPanel.tsx`, `AppShell.tsx`, `VoiceButton.tsx`, `ResearchCheck.tsx`, `constants/tabs.ts`, `design-language.md` §5 (+tests).

### Swap routing repair — Uniswap V3 fixed, Mento SDK v3 adopted, honest Celo quotes (2026-09-25)

CELO→KESm/USDm swaps failed because LiFi has no Celo DEX that routes CELO and `UniswapV3Strategy` had never worked: the Celo router address was Ethereum's (no code on Celo), quotes were sent to the router instead of QuoterV2, fee tier 100 (where CELO liquidity sits) was never tried, and Celo's SwapRouter02 takes a 7-field struct with no deadline. All four are fixed (Arbitrum keeps SwapRouter v1 + its own QuoterV2), with a 3% price-impact guard (1000 CELO→KESm direct would lose ~24%; it now surfaces as `no-route` and the ticket offers "Route via USDm instead →" proactively). Mento now runs through `@mento-protocol/mento-sdk@3.4.0` via one service (`mento-sdk.service.ts`), shared by `MentoSwapStrategy`, the Guardian executor (approve + swap to the v3 Router in one UserOp), `/api/celo/mento-{quote,swap}` and the tradeable-token list — adding FPMM pools (CHFm, EURm, GBPm, JPYm, USDC, USDT ↔ USDm) and single-tx multi-hop (KESm→BRLm, EURm→NGNm). The hand-rolled broker code (`exchange-discovery.ts`, `execution.ts`, `utils/mento-utils.ts`) is gone. Celo quotes come from `SwapOrchestratorService.getEstimate` — static-rate fallbacks removed; `getEstimate` keeps the most specific no-route reason plus `errorClass`. New `pnpm check-swap-routes` (live, read-only) passes 12/12 expectations. Verified: 678 swap/hook/executor/API tests green, tsc + lint clean, `pnpm build` green with the SDK only in lazy chunks; anvil fork executed a Mento KESm→BRLm 2-hop swap (−100 KESm, +3.96 BRLm); `eth_simulateV1` on Celo mainnet state executed approve + Uniswap CELO→USDm (10 CELO → 0.939 USDm). Arbitrum follow-up: syrupUSDC metadata corrected to its on-chain 6 decimals (quotes rendered 1e-12× and sells would have over-sized the transaction); `DirectRWAStrategy` deleted (hardcoded-price estimates, PAXG at $2,650, and an execute that always failed); the Arbitrum quote branch now uses `getEstimate` like Celo. The route check covers 7 Arbitrum pairs (all expectations met; USDC→USDY and 50k USDC→PAXG are honest no-routes).

### Walletless Shield copy, Home connection continuity, Exchange logo coverage (2026-09-25)

The Shield ghost ring now says what the plan reserves (for example, "70% · dollar reserve · plan target"); the philosophy badge names the plan once, the hole keeps the compare affordance, and the button simply says "Connect wallet". Ring ↔ gallery now crossfades in the same grid cell instead of waiting for the outgoing view to disappear first; browser traces during ring-to-gallery and gallery-to-ring transitions showed no blank-opacity frames. On Home, a pending wallet prompt no longer replaces the unconnected Risk Theater — the object stays explorable and the existing connect CTA shows "Connecting…". Exchange's Celo Mento logo registry now covers GHSm, NGNm, XOFm, ZARm, GBPm, CHFm, JPYm, AUDm, and CADm with verified Trust Wallet assets; GoodDollar (`G$`) remains on the branded Coin fallback because no verified public asset was found. A regression test checks Celo token logo coverage and that Mento logo URLs match the configured contracts. Files: `ProtectionPlanRing.tsx`, `ProtectionNotConnected.tsx` (+tests), `OverviewTab.tsx` (+test; removed unused `ConnectingState.tsx`), `token-logos.ts` (+coverage test), `design-language.md`, `exchange-instrument.md`. Verified: 238 test files / 2,148 tests pass; TypeScript and targeted ESLint clean; mobile browser checked at 420×900.

### Guardian goes wallet-native — the vault was never real; ERC-7710 is the only autonomy (2026-09-24)

First-principles cleanup of Guardian execution. The codebase had accumulated **four** execution paths — Circle developer-controlled wallets, a Privy Safe + delegated embedded signer, a Safe4337 provider whose "smart account" was the operator EOA, and the MetaMask ERC-7710 redeemer — none fully provisioned, and the custodial "vault" never held funds anyway (prod: 5 profile docs, zero deposits, zero vault transactions). The current truth: **one-tap user signing is the default** (Guardian proposes → "Review this move →" → Exchange prefilled, user signs; receipt returns to Guardian via `origin: guardian`), and **ERC-7715/7710 is the only autonomous path** — a scoped session account redeems the user's MetaMask Advanced Permission on *their own* smart account, bounds enforced on-chain by the DelegationManager. Deleted: all three custodial providers + `permissionless`, the Privy delegation-consent rail, `/api/vault/{create,deposit,withdraw,balance,fees}`, the deposit verifier, and the fee engine (fees are "under review"; the 0.10% swap spread is documented). MongoDB data untouched — no migrations, no deletes. Autonomy chains are now derived from the installed `@metamask/smart-accounts-kit` (`getSmartAccountsEnvironment` supports 1, 10, 56, 137, 8453, 42161, 42220, 59144 + testnets; intersect `ChainDetectionService` → **Celo 42220, Celo Sepolia 11142220, Arbitrum 42161** — Celo eligibility was verified, not assumed). Routing: Celo → Mento `approve`+`swapIn`; other eligible chains → LI.FI `GET /v1/quote` → `estimate.approvalAddress` approve + `transactionRequest` swap; both legs ride **one atomic UserOp** (`sendBatch` — the old sequential loop could half-land). Fail-closed: missing `GUARDIAN_SESSION_PRIVATE_KEY`/bundler or an ineligible chain → the loop journals `advisory_pending_user_review` (one-tap fallback), never an error. The client grant resolves token+chain from per-chain config (`GRANT_TOKEN_BY_CHAIN`), the self-address session fallback is gone, and "Stronger protection" hides when `NEXT_PUBLIC_GUARDIAN_SESSION_ADDRESS` is unset. The grant's `delegationContext` now persists on `Permission` (PATCH, shape-checked, chain-matched) and `executor.ts` registers `setDelegationContextResolver` at module load so redemption actually resolves — previously the resolver was never wired and the provider could only throw. `GUARDIAN_SESSION_PRIVATE_KEY` added to the test-env signer-key scrub (`SESSION_PRIVATE_KEY` suffix). `/api/status` reports `checks.autonomy` (ERC-7710 configured/not), not a vault block. 2,145 tests pass.

### Unconnected mobile — one connect affordance; Shield morphs ring↔gallery (2026-09-24)

Unconnected mobile carried two connect buttons (header + in-object) and Shield stacked ring + floor control + gallery + ticker at ~1.4× the viewport. Now: below `sm` the header `WalletButton` hides on tabs whose object carries a connect CTA (Home, Shield, Guardian) — it stays on Exchange (the resting pair stage has none), Info, when connected, on desktop, and in Farcaster/MiniPay. Unconnected Shield with a philosophy renders the ghost ring alone; the plan badge ("Africapitalism ▾") swaps the gallery in place, "← Your plan" or a card commit returns to the re-sliced ring (connected Shield already gated its gallery behind compare — untouched). `LiveProofTicker` left Shield's unconnected status tier (Verified line covers proof); the walletless legend drops per-row "Not funded" (the hole states it once) and renders canonical USDm/EURm tickers — leg ids stay wallet-facing internally (`displayToken` in `lib/plan-legs.ts`), so plan legs / swap prefill / matching are unchanged. The in-object CTA reads "Connect to use {Philosophy}" via a new `connectLabel` prop on `WalletButton`. Files: `AppHeader.tsx`, `AppShell.tsx`, `ProtectionNotConnected.tsx`, `ProtectionPlanRing.tsx`, `WalletButton.tsx`, `plan-legs.ts`, `design-language.md` §5, tests.

### Vault execution fails closed; deposits verify on-chain (2026-09-24)

The vault executor's direct-signing fallback meant any operator key on the server (`VAULT_PRIVATE_KEY` — also the ledger/x402 settlement key) would sign user vault swaps and withdrawals, and vault write routes trusted body `userAddress`/`amountUSD`/`txHash` with no auth — a fake deposit → withdraw could have drained operator funds (no loss occurred: the operator held 0 cUSD on Celo). Now: no direct-signing fallback (`VaultExecutionUnavailableError` when no smart-account provider is configured; guardian-loop journals it as a decline), `Safe4337Provider` reads a distinct `SAFE4337_SIGNER_PRIVATE_KEY` (it had been signing from `VAULT_PRIVATE_KEY` itself), `/api/vault/{create,deposit,withdraw,rebalance}` require `requireWalletAuth` and reject mismatched body addresses (`rebalance` also proves vaultId ownership), and `/api/vault/deposit` verifies the tx on-chain — confirmed receipt, allowlisted USD-stable (USDm/cUSD, USDC by contract address) Transfer from the authenticated wallet to the vault's own account, crediting the on-chain amount, idempotent on txHash.

### Custodial agent wallets removed; Gateway settlement honesty (2026-09-24)

The per-user Circle Developer-Controlled "agent fuel" wallet path is removed — DiversiFi does not hold per-user custodial wallets; Guardian execution runs on the user's wallet under signed permissions. This historical implementation note's description of the Protection Balance as the user's own Circle Gateway balance should not be read as proof of a generally available, deployed cross-chain balance product. `CircleService` keeps only what live code uses (unified USDC balance, EIP-3009 helpers, Arc chain resolution); `WalletService`, `ArcAgent`, `BridgeService`, `agent/status`, and the smoke script drop the wallet wiring. Separately, `gateway_batched` receipts now report Circle's settlement id as `settlementId` with `onChainSettled: false` — the on-chain write lands in Circle's later batch, so calling it a settled tx was a lie. The separate `Vault.circleWallet*` fields stay — they back the distinct Celo vault executor, not agent fuel.

### Currencies as culture — shareable moment & plan cards, beat-aware pair card (2026-09-24)

The attention experiment (`docs/internal/currency-culture-experiment.md`): three derive-only share cards — `/pair/{from}/{to}` (existing), `/moment/{code}` (currency story vs benchmark), `/plan/{philosophy}` (creed + target ring) — plus the `share_open` / `share_landed` / `share_settled` funnel leg (`?src=…_card`, sessionStorage subject match, demo-gated). The pair card and OG route now read the proof feed server-side and carry one dated beat (`{date} {flag} · {text}`, newer side wins, 14d freshness, hype-guarded via `lib/card-tone.ts`). Home: the moment's local coin flips to flag + newest event and opens `CurrencyStoryInspector` (dated trail, share line, Ask Guardian); `?currency=` lands view-only (`viewingShared`, no override/visit-memory writes). Shield: `?plan=` previews a philosophy without committing; the inspector gains "Share this plan ↗" and the focused-token coin flips to `ProvenanceCoinBack` when curated provenance exists. `STRATEGIES` moved to `constants/strategies.ts` (edge-safe) with the hook re-exporting. `pnpm list-share-drops` scans the feed for shareable beats. Files: `lib/moment-card.ts`, `lib/plan-card.ts`, `lib/card-tone.ts`, `lib/server/fetch-ledger-records.ts`, `hooks/use-share-landing.ts`, `pages/moment/[code].tsx`, `pages/plan/[philosophy].tsx`, `pages/api/og/{moment-card,plan-card,pair-card}.tsx`, `pages/pair/[from]/[to].tsx`, `CurrencyMomentCard`, `HomeRiskTheater`, `ConnectedOverview`, `NotConnectedState`, `ProtectionTab`, `ShieldSliceInspector`, `use-currency-moment`, `FunnelEvent`, `scripts/list-share-drops.ts`, +tests.

### Lens telemetry + Shield split + signal timestamps (2026-09-24)

Five cleanup/measurement items. (1) `CorridorSignal` now carries `timestamp` (unix ms from the anchored record); the Exchange prompt picks the newer of the two sides by timestamp — replacing the from-then-to fallback. (2) New `useLensOffered` hook logs `lens_offered` once per session per lens (`sessionStorage['diversifi.lens-offered']`, in-memory fallback), fired only when the prompt is actually the rendered transition and never in demo; `lens_open` in all three tabs got the same demo gate so open/offered share a population. (3) `ProtectionTab` split (pure moves): the cross-tab intent effect → `protect/use-shield-intent.ts`, the status element → `protect/ShieldStatusTier.tsx`, the inspector sheet → `protect/ShieldSliceInspector.tsx`, all with explicit typed props; the tab keeps state, derivation, object, and composition. (4) `GUARDIAN_CONTROL_TITLE` deleted — zero live references. (5) `vendor/**` added to the eslint ignores; root `pnpm lint` now exits clean (0 errors, 22 pre-existing warnings in untouched files). Files: `corridor-context.ts`, `ExchangeTab.tsx`, `ConnectedOverview.tsx`, `ProtectionTab.tsx` + 3 new protect/ modules, `use-lens-offered.ts` (+test), `guardian-copy.ts`, `eslint.config.cjs`, tests. 2031 tests pass.

### Decision window — Exchange's third lens (2026-09-24)

The corridor line gains a still, dated lens state under the §5 contract. Trigger: only fresh macro beats `corridorSignalsFor` already returns (≤14 days, readable off-chain echo) — never a forward calendar, never an invented date or predicted direction. The live pair rides up from the swap controller via `onPairChange` (SwapInterface → SwapTab → ExchangeTab); a fresh beat swaps the status tier's transition to a "New on this pair · {dateLabel} — open the decision window →" prompt while netting drops to the rail (nothing stacks; netting stays reachable in every state). Open state: `CorridorLine` stops rotating and drops the what-if pin, shows each fresh side's dated beat + flag plus "Decided at {watch.event} · {watch.cadence}" when the provenance carries a watch, and a ← Story link exits; pair change or signal expiry closes it. Preview-only — trade execution untouched. `lens_open {tab:"exchange", lens:"decision_window"}` fires on open. Note: `CorridorSignal` carries only `dateLabel`+`text` (no timestamp), so the tab's "newest" signal uses from-then-to order; `corridorSignalsFor` already picks the newest record per side internally. Files: `CorridorContext.tsx`, `SwapInterface.tsx`, `PairStage.tsx`, `SwapTab.tsx`, `ExchangeTab.tsx` (+tests in corridor-context, ExchangeTab, SwapInterface), `design-language.md`, `exchange-instrument.md`, `roadmap.md`. 2020 tests pass.

### Instrument lenses — Concentration on Home, Stronger floor on Shield (2026-09-24)

Two lenses shipped under the §5 contract (state of the existing object, transition-slot entry, in-object ← exit, preview-only). **Home — Concentration**: `lib/home-lens.ts` `concentrationOf` fires when the top region is ≥50% of the wallet; the prompt takes the transition slot (banner > payment-cycle > concentration > tip > compare); `HomeRiskTheater` lens mode swaps the moment card for the same `RegionCoin`s staged larger (`scale="stage"`, `layoutId` morph, reduced-motion skips) with `{pct}% of your savings sit in {region}` as the headline; session-persisted in `sessionStorage['diversifi.home.lens']` only while the trigger holds, never in demo. **Shield — Stronger floor**: `lib/shield-lens.ts` `strongerFloorOffer` fires only when the wallet's dollar share (cUSD+USDC held %, canonical-keyed like the ring) beats the plan floor by ≥10 points — under-reserved wallets stay the gap CTA's job; the prompt opens the existing `usePlanBalancePreview` draft (ring re-slice + "Dollar reserve A% → B%" + Use/Keep), one step stronger (Aggressive→Balanced, else Conservative), nothing commits; `lens_open` funnel events on both. Settled decisions: 50% / 10-point thresholds; the Decision-window lens (next) triggers only on dated beats ≤14 days, never a forward calendar. Files: `home-lens.ts`, `shield-lens.ts` (+tests), `HomeRiskTheater.tsx` (+test), `ConnectedOverview.tsx` (+test), `ProtectionTab.tsx` (+test), `design-language.md`, `roadmap.md`, `AGENTS.md`. 2004 tests pass.

### Guardian becomes an instrument (2026-09-24)

The Guardian tab's 1,399-line card stack (`AgentTierStatus` → marquee + performance summary + two tier cards + lifecycle strip + tabbed panel) is replaced by the instrument contract: `GuardianObject` (96px mark + state headline + lifecycle badge + `$X left of $Y today` budget line + latest-decision line + one CTA), the `InspectorSheet` carrying `GuardianJournalSheet` (latest suggestion + journal + dry-run) and `GuardianBoundsSheet` (permission rows, vault block, fuel gauge, WDK status, `AutomationSettings`), and `useGuardianInstrument` holding every side effect from the old component. CTA by state: idle/funded → permission modal; authorized → fund; monitoring → "Preview next move" opens the journal with a dry run. "Change limits" stays in the trust tier only when the budget line isn't showing and the user isn't a beginner. Two contract breaks fixed: the budget is a sentence, never an `AllocationRing` (Shield owns the ring), and "Total Savings" — which summed projected `expectedSavings` as realized money — is retired. Deleted: `AgentTierStatus` component, `GuardianMarquee`, `GuardianProofTab`, `ActivityFeed`, `AdvisorMetrics`; `GuardianStatusChip` and the tier-snapshot hooks stay exported for Shield. Files: new `hooks/use-guardian-instrument.ts`, `GuardianObject.tsx`, `GuardianJournalSheet.tsx`, `GuardianBoundsSheet.tsx`, `LoopResultSummary.tsx` (+tests); rewrote `AgentTab.tsx` (+tests), `AgentTierStatus.tsx`. 1977 tests pass.

### Continuity loop — receipt leads back, Home seals the settled coin, one intent carrier (2026-09-24)

The Home → Shield → Exchange → receipt → back loop now closes honestly and is measured. Swap prefills carry a `HandoffOrigin` (`{ source, asset?, label? }` on `SwapPrefill`); `SwapInterface` attaches it to the `PairReceipt` only when the settled pair matches the prefilled pair case-insensitively — a user who abandoned the prefilled trade gets no return line. A Shield-origin receipt renders one quiet "Back to your {plan} plan →" that navigates back with an asset intent Shield resolves to its slice. Every completion calls `recordSettlement` (transient `lastSettlement` in nav context, never persisted); Home seals the destination's region coin only when refreshed balances (`lastUpdated > settledAt`) actually show the token in `allTokens` — the seal is one emerald pulse plus a persistent ✓ (reduced motion: ✓ only), cleared on coin select or tab exit. Compare and netting retired their flags for `intent.lens` on the same `TreasuryIntent` carrier (`navigateToCompare`/`navigateToNetting` keep their signatures); Shield folds compare into its intent effect, Exchange unfolds the netting rail on a netting-lens intent and always consumes. Funnel: `intent_handoff` at Shield consumption (`compare`/`focused`/`unfocused`/`preview_kept`), Exchange consumption (`netting`), and prefill arrival (`prefilled`); `handoff_settled` on an origin-matched receipt. Files: `types.ts`, `NavigationContext.tsx`, `ProtectionTab.tsx`, `AIChat.tsx`, `SwapTab.tsx`, `SwapInterface.tsx`, `PairStage.tsx`, `ExchangeTab.tsx`, `ConnectedOverview.tsx`, `HomeRiskTheater.tsx`, `MintMark.tsx` (+tests), `AGENTS.md`, `design-language.md`, `docs/exchange-instrument.md`. 1956 tests pass.

### Casing fix, StatusTier everywhere, Guardian context into the inspector (2026-09-24)

`tokenMetadataFor` (case-insensitive `TOKEN_METADATA` lookup, in both `packages/shared/src/config` and `apps/web/config`) fixes Mento stables being analysed as "Global" and emitted uppercased — `analyzePortfolio` now keeps the list's own spelling (`KESm`, not `KESM`) and resolves regions correctly. `StatusTier` now carries the connected status on Exchange (trust + netting transition), Learn (freshness moved to the shell `portfolio` slot), and Guardian (trust + "Change limits" transition; the meta-lecture line is gone) — all five tabs on the budget. The Guardian hand-off card left the top of the object for the inspector (`InspectorSheet` title "From your Shield plan", close clears the one-shot context). Files: `portfolio-analysis.ts`, `token-metadata.test.ts`, `portfolio-analysis.test.ts`, `ExchangeTab.tsx`/`InfoTab.tsx`/`AgentTab.tsx` (+tests), `design-language.md`, `AGENTS.md`. 1936 tests pass.

### Instrument hygiene — status-tier budget, retired cards deleted, Shield memory in the ring, Home→Shield intent (2026-09-24)

The connected status tier is now a budgeted primitive: `StatusTier` (`components/shared/StatusTier.tsx`) renders trust + at most one transition + one rail, and new prompts compete for the transition slot by priority instead of stacking. Home's tier: trust = `VerifiedEvidence` + `GuardianCadenceLine`, transition = banner > payment-cycle netting > primary tip > compare link, rail = `ClaimRail`; `DataFreshnessIndicator` moved out of status into `InstrumentShell`'s `portfolio` slot. Shield's tier: trust = badge row + `VerifiedEvidence`, transition = the compare/quiet/monitoring row (or "← Back to plan" while the sleeve is open), rail = the RWA-sleeve entry. Shield's since-last-visit alignment left the status tier for the ring hole (`sinceHint` on `ProtectionPlanRing`, idle only — "up from 42% · 3d ago" / "steady · 3d ago"). Cross-tab hand-offs that carry a question now use `navigateWithIntent(tab, TreasuryIntent)` — transient, consumed once, never persisted; Home's "Strengthen {region} coverage in Shield" resolves to a slice via `lib/resolve-intent-focus.ts` (asset → region leg gap → largest held in region). Retired cards deleted: `ProtectionScorecard`, `ProtectionJourney`, `OptimizationInsight`, `ProtectionPlanCard`, `ProfileWizard`, `RobinhoodRwaCard`, `ShieldGuardianRecommendation`, `AssetModal`, `DisclosureSection`, `RwaAssetCards` (its data moved to `components/tabs/protect/rwa-assets.ts`). The Exchange instrument spec moved verbatim from design-language §5 to `docs/exchange-instrument.md`. Files: new `StatusTier.tsx` + test, `rwa-assets.ts`, `resolve-intent-focus.ts` + test, `docs/exchange-instrument.md`; touched `NavigationContext.tsx` (+test), `ConnectedOverview.tsx` (+test), `ProtectionTab.tsx` (+test), `ProtectionPlanRing.tsx` (+test), `design-language.md`, `AGENTS.md`. 1922 tests pass.

### "Calibrated" desktop layout (a6ccc234)

`InstrumentShell` gained `layout="calibrated"`: an `lg:min-h-[580px]` resting budget on Home and Shield that keeps the one card a steady height while idle, dropping back to natural flow when an inspector or balance preview is open.

### Exchange — shareable pair cards; fabricated share page retired (2026-09-23)

The pair became linkable: `pages/pair/[from]/[to].tsx` serves OG/Twitter/Farcaster meta whose headline, what-if and card image are derived server-side from the two symbols alone (`lib/pair-card.ts` → `corridorFor`/`pairWhatIfFor`, shared `tiltForDrift`/`whatIfSentence`/`moneyNameFor` helpers extracted into `corridor-context.ts` so the card weighs the pair identically to the stage). Unknown symbols or null corridors 404 / render the neutral brand card — no numeric params are ever read. `/api/og/pair-card` (edge, 1200×630, twemoji flags, `s-maxage=86400`) draws the tilted beam. People hitting the page are `router.replace`d to `/?tab=exchange&from=…&to=…` (the existing `?tab=` doorway + prefill); crawlers keep the meta. The pair inspector gained a quiet "Share this pair ↗" (navigator.share, clipboard fallback with "Link copied") — receipts and journeys never get it. The old `/share/[id]` percentile page is retired to a redirect and `/api/og/share-card` ignores all params. Files: new `lib/pair-card.ts`, `pages/api/og/pair-card.tsx`, `pages/pair/[from]/[to].tsx`, `tests/api/og-cards.test.tsx`, `tests/api/pair-page.test.tsx`, `lib/__tests__/pair-card.test.ts`; touched `share-card.tsx`, `share/[id].tsx`, `corridor-context.ts`, `PairStage.tsx`, `CorridorContext.tsx`, `ExchangeTab.tsx`, `NavigationContext.test.tsx`. 782 tests pass (swap/tabs/hooks/lib/context + og/pair-page suites).

### Exchange — walletless read-only lookup + session pair carry-over (2026-09-23)

The journey rail's slot now works walletless: a quiet invite line ("Your own journey appears here when you connect · View any wallet →") unfolds a single-line address input in place — validated client-side (viem `isAddress`), Escape/Cancel collapses, never persisted to localStorage. A pasted public address renders `CapitalJourney` in `readOnly` dress — labelled, no held/departed guessing, no `data-held`, no "still held" — plus "Is this your wallet? Connect to act on it →" on the shared connect action; the inspector footer gains "· read-only view of a public address", and empty/failed fetches get honest one-liners instead of partial data. Connecting clears the lookup. The explored pair itself persists to `sessionStorage['diversifi.exchange.pair']` and is restored on controller init (canonical casing, invalid pairs ignored, prefill/`setTokens` always win, sync effect preserves it). Files: `ExchangeTab.tsx`, `SwapTab.tsx`, `SwapInterface.tsx`, new `JourneyLookup.tsx`, `CapitalJourney.tsx` (`readOnly` prop + `shortAddress`), `use-capital-history.ts` (+`error`), `use-swap-controller.ts`, `design-language.md`, `AGENTS.md`. 513 tests pass (swap/tabs/hooks/corridor suites).

### Exchange — the ticket reacts to the world: dated macro beats (2026-09-23)

The corridor line's beat rotation now answers in real events, not only standing cadences. `corridorSignalsFor` (lib, pure) selects the freshest `MACRO_SIGNAL:*` record per side from the anchored RecommendationLedger — matched by fiat code (a cUSD Fed signal belongs to USDC/USDm/USDT pairs), source URL stripped, length-capped, fresh for 14 days — and a live beat supersedes that side's `watch` cadence in the rotation: "Sep 18 🇳🇬: CBN held the benchmark rate" replaces "Watch 🇳🇬: CBN MPC…". The read path is `useCorridorSignals` → shared `useProofFeed` (sessionStorage cache + 5-min TTL, provider-shared when present): zero incremental Firecrawl spend — credits are only burned when a watched page actually changes and fires the webhook. Falls back to the standing cadences when the feed is empty, stale, or off-window. Files: `corridor-context.ts`, new `use-corridor-signals.ts`, `CorridorContext.tsx`, `SwapInterface.tsx`, `corridor-context.test.tsx` (+6 tests), `product.md`, `design-language.md`.

### Exchange — the ticket answers in staples, not just dollars (2026-09-23)

Purchasing-power vocabulary replaces the DEX's `≈ $` equivalent. `goodsEquivalentFor` (new in `lib/corridor-context.ts`) prices a typed amount in the fiat's curated `goodsAnchor` — ₦480,000 → "6 bags of rice", KSh 2,200 → "10 2kg bags of maize flour" — leading the equivalent line, dollar figure following; tokens without a staple keep the plain ≈ $, and the equivalent now renders walletless (display-rate math, not balance). The To row translates a real quote into "≈ N bags of rice where it lands" when the destination fiat has an anchor — the remittance reading. The wider anti-DEX stack is recorded as the roadmap in `docs/product.md` #6 (fresh dated beats, artifact receipts, capital provenance, oracle-mid honesty). Files: `corridor-context.ts`, `TokenSelector.tsx`, new `TokenSelector.test.tsx` (4 tests), `corridor-context.test.tsx` (+5), `product.md`, `design-language.md`.

### Browsing is alive, acting is still — motion state rule + density contract (2026-09-23)

The motion rule gained a state dimension. While the user browses Exchange — no amount typed, nothing loading — the ticket breathes: the ⇅ switch coin carries a slow shine loop (`Coin` `shine` prop, CSS-gated under `prefers-reduced-motion`) and the corridor line rotates its beats every 7s (provenance sentence → each side's watch cadence, `AnimatePresence` popLayout blur-swap). The first keystroke or a quote in flight drops `isBrowsing` and everything stills — stillness is the action state's privilege. The density contract is now written into design-language §5: depth layers (facts enter at L2 inspector / L3 Guardian; promotion to L1 evicts), a closed gesture-verb set (tap, flip, flick, preview, commit), and motif ownership per tab — plus a CI tripwire asserting the resting corridor line stays under a word budget. Files: `CorridorContext.tsx`, `SwapInterface.tsx`, `corridor-context.test.tsx` (+3 tests), `design-language.md`, `AGENTS.md`.

### Exchange provenance stories — ticket sentence + inspector passports (2026-09-23)

The ticket's corridor line now leads with a provenance sentence ("from Kenya's floating shilling to allocated gold in a London vault") above the 5y corridor track; same-fiat pairs (USDC→USDm) tell a governance story where no corridor exists. `CorridorDetail` adds a provenance grid — Origin / Backing / Keys + one dated moment + linked sources + a "Checked" date — alongside the existing corridor SideTracks. Facts live in a new curated `packages/shared/src/constants/token-provenance.ts` (KESm, XOFm, BRLm, USDm, USDC, USDY, PAXG), each entry dated and https-sourced; never generated at runtime, `provenanceFor` is case-insensitive, unknown tokens render nothing. Research corrections vs assumptions: only GBPm/JPYm/CHFm are CDP-backed today — KESm/BRLm/XOFm remain Mento-reserve-backed at 1.42× (V3 docs describe the future USDm/EURm-only split, so that line needs re-verification); Mento's `StableTokenV2` has no freeze function (contracts governed by MENTO holders per CGP-156) while Circle and Paxos can freeze addresses. Files: `token-provenance.ts` (+integrity test), `CorridorContext.tsx`, `corridor-context.test.tsx`, AGENTS.md, design-language §5, integrations.md. 66 tests green in affected suites.

### Exchange provenance — three tenses: events trail + watch cadence (2026-09-23)

The pair inspector now tells the story in three tenses. **Past:** `SideTrack` renders each currency's full curated `riskEvents` trail (newest first) instead of only the latest beat. **Future:** new `watch` field on every `TokenProvenance` entry — a cadence and the mechanism that decides what happens next ("Copom rate decisions · 8× a year", "Tether reserves attestations · Quarterly", "Mento governance votes — they can change which stables stay reserve-backed"), rendered as a Watch line under each side. Cadences never name a bare date (integrity test enforces it) — the calendar teaches mechanism, not prediction. Vision written into `docs/product.md` "What Makes It Different" #5 and design-language §5. Files: `token-provenance.ts`, `CorridorContext.tsx`, both test files.

### Exchange provenance — coin-back flip in the token picker (2026-09-23)

The provenance story now teaches itself at the moment of choice: in `TokenPickerSheet`, tapping a token's coin icon flips the row to its reverse — `{flag} {phrase}` where the name sat, `issuer · keys` where symbol/region sat — with the same `springPop` mint-flip motion the ticket uses on selection. Only tokens with a curated entry get the affordance (`aria-label="About {symbol}"`, `aria-pressed`); one coin flipped at a time, state resets when the sheet reopens. Row restructured from a single button into a container + flip button + select button (nested buttons would be invalid). Files: `TokenPickerSheet.tsx`, new `TokenPickerSheet.test.tsx` (4 tests), design-language §5.

### Walletless Exchange — story-first ticket (2026-09-23)

The unconnected Exchange state was a dead form: the default pair (USDT→EURm) had no provenance at all, and a European visitor got EURm→EURm — no corridor, no story, an empty line. Added **USDT** (Tether: quarterly attestations not a full audit, freeze/blacklist powers, May-2022 $7bn redemption moment) and **NGNm** (CBN, the June-2023 float unification and ~40% devaluation) so every walletless default pair tells a story; the swap controller now guards the same-token destination (EURm→USDm instead of EURm→EURm). Walletless ticket gains a `StoryPairStrip` — a `FlickScrollRow` of signature pair chips (region pair first, then NGNm/XOFm/BRLm/GBPm/COPm/USDT/USDC → destinations) that rewrites the ticket on tap; chips only render when both tokens are in the list AND have provenance. The corridor line arrives once with a blur/fade entrance (reduced-motion: instant); connected users see it as plain status. Files: `token-provenance.ts`, `use-swap-controller.ts`, `CorridorContext.tsx`, `SwapInterface.tsx`, `corridor-context.test.tsx`, design-language §5.

### Exchange provenance — full token coverage + persona lead (2026-09-23)

Second provenance wave: the registry now covers every routed token — added GHSm (BoG inflation-targeting, the 2022 crisis → 2025 appreciation arc), COPm (Banco de la República's floating-peso interventions), PHPm (BSP independence under RA 7653), EURm (TFEU 130 treaty independence), GBPm (the CDP-backed Mento stable — new `MENTO_CDP_BACKING` fact, BoE 1997 independence and the 2022 gilt intervention), and SYRUPUSDC (Maple's segregated-portfolio institutional loans; keys names the credit risk honestly — Circle doesn't guarantee it). New `ProvenanceLead` + `leadForStrategy` implement design-language §5 rail 4 on the inspector: the persona reorders the same three facts — islamic → Backing first, buen_vivir → Keys first, all others → Origin — via `CorridorDetail`'s `lead` prop, threaded from `financialStrategy` in `ExchangeTab`'s `PairInspector`. Files: `token-provenance.ts`, `CorridorContext.tsx`, `ExchangeTab.tsx`, `corridor-context.test.tsx`, design-language §5.

### Home/Shield declutter — coin row holdings, segmented balance dial (2026-09-23)

Cut text sediment around the Home and Shield objects per the "every text block names a job no other block names" rule. Home's holdings moved from a coin-flip + fanned stack + stacked bar + region chips to a single `FlickScrollRow` of `RegionCoin`s sized by share (√share → 28–56px); tapping a coin dims the rest and opens the existing region `InspectorSheet` — the flip state, focus-transfer effects, and "Tap the coin/region" hints are gone. The Last visit view now appears only when the reading moved (updated/revised) — `same-data`/`unchanged` snapshots render the longer view exactly like a first visit — and its headline is the number itself ("0.7 pts higher than 3d ago") with one subline; the change-not-your-return caveat moved into the TrustFootnote. Shield's plan-balance control dropped the per-philosophy framing paragraphs and restyled its radiogroup onto the Home segmented track (selected tinted with the archetype accent); the caption carries the reserve line ("Dollar reserve · N% — dollar-pegged, not risk-free", preview "A% → B%"). `PlanFloorControl`'s `philosophy` prop and `ProtectionPlanRing`'s preview header swap removed; Home's status tier now shows exactly one transition line (payment-cycle netting → primary tip → compare philosophies, by priority). Files: `CurrencyMomentCard.tsx`, `CurrencyVisitReview.tsx`, `HomeRiskTheater.tsx`, `PlanFloorControl.tsx`, `ProtectionPlanRing.tsx`, `ProtectionTab.tsx`, `ProtectionNotConnected.tsx`, `ConnectedOverview.tsx`, `AGENTS.md`, `docs/design-language.md`.

### Arc mandate settlement + Protection Review consent surface (2026-09-21)

Historical implementation record — Arc mainnet became live on 2026-09-16; the integration landed in `9987ff7c` (2026-09-24). Production deployment activation remains unconfirmed. `VAULT_PRIVATE_KEY` is a legacy-named server-side settlement signer, not a user-funds vault.

Two coupled workstreams. **(1) Arc rail truth + mandate-first settlement.** Arc mainnet values corrected everywhere (chainId `5042`, `rpc.mainnet.arc.io`, `explorer.arc.io`, USDC native gas, CCTP domain 26); `ARC_TOKENS`/`ARC_TESTNET_TOKENS` split (mainnet EURC `0xbEf5…` verified on-chain); stale `5042001`/`rpc.arc.network` purged from `arc-agent-setup` and `use-swap`. The mandate path previously verified a signature and granted credit **without moving funds** — a money hole on mainnet. Now the client signs EIP-3009 `TransferWithAuthorization` (no tx, no gas, no chain switch — shared `eip3009.ts` is the single domain/types/nonce source for client, verifier, settler) and the gateway calls `settleWithAuthorization`, which binds chainId/token/recipient/validity to the active rail, pre-checks `authorizationState`, submits, waits for confirmation, and credits the *settled* amount. Replay is layered: consumed challenge nonce + `mandate:<nonce>` idempotency + the on-chain authorization spend. Raw-transfer and HSP fallbacks preserved for external agents.

**(2) Decision-artifact billing + the consent surface.** At the time of this implementation, the consent flow signed/sent `suggested_topup_amount` (a $1.00 Protection Balance top-up), not the per-call price; `fundedAmount` flowed into the receipt ("Balance funded $1.00 · review 0.015"). This records the then-shipped product flow, not evidence of current production activation or a general-purpose cross-chain Gateway balance. Retail copy re-skinned to artifact framing (Protection Review/Balance/evidence; per-source prices removed from the confirm widget — COGS stays invisible; Arc never named in retail surfaces). The previously dead `confirm_research` flow is wired: an unfunded review-shaped question is **quoted first**, the advisor answers free, then a trailing offer shows the real quote + top-up ("Fund & run · $1.00"); confirm restores the original query and proceeds to signature, skip keeps the free answer with a `skipped` receipt. Auto-fund (`useResearchPaymentSettings`, default-off, cap selector in `FreemiumPanel`) skips the offer only when the **authoritative quote** — not the client estimate — is within the cap; it never bypasses the wallet signature. Receipt falls back to merchant settlement tx for the verify link when the mandate path has no buyer txHash. Files: `x402-gateway.ts`, `use-x402-payment.ts`, `use-agent-chat.ts`, `agent-types.ts`, `AIChat.tsx`, `ResearchReceipt.tsx`, `FreemiumPanel.tsx`, `AutomationSettings.tsx`, `IntelligenceHistory.tsx`, `settlement-service.ts`, `eip3009.ts`, `research-billing.ts`, shared+app configs, docs. 194 files / 1,612 tests green; x402 smoke passes (2 pre-existing comprehensive-suite failures unchanged: first-touch rate-limit race in `UserManager.getUser`, and the stale ≤$0.01 pricing guardrail vs the deliberate $1 `fx_protection` artifact).

### Ask Guardian — session-thread transcript (2026-09-21)

User feedback: reopening the drawer restored a long prior chat, "New conversation" felt ineffective, and the surface read as the densest / least delightful of the product. Product stance (design-language §5): **session thread, not durable journal**. Closing Ask Guardian or confirming "New conversation" clears the visible transcript; legacy `diversifi-conversation*` localStorage keys are scrubbed and no longer written. Server memory remains opt-out via "Also forget what it remembers" — the modal and toast name that split honestly. Empty state loses the first-paint "Verifiable protection" box (trust footnotes stay on recommendations). Files: `AIConversationContext.tsx`, `AIChat.tsx`, `pages/api/agent/memory.ts` comment, `docs/design-language.md`.

### Ask the World — deterministic macro facts + TypeSafe/Jev router (2026-09-21)

Chat now answers a closed set of factual macro questions ("which countries above X% inflation", "which currency lost the most vs USD over N years") from live/reference datasets with **zero LLM tokens**. Flow: regex classifier → `/api/inflation` or `/api/agent/world-facts` → `WorldAnswerCard` (Coin chips + honesty badge). Advice, portfolio framings, unknown entities, and compound sentences fall through to the advisor. Live vs reference never mixes in a ranking; omitted rows are counted, never zero-filled; the word "live" never appears on reference answers. A cheap `getLiveDepreciationAtHorizon` read powers 1yr rankings without the sparkline tax of `/api/currency-risk/live`.

TypeSafe/Jev is wired as a **confidence-gated router**, not a number generator: privacy-minimised question skeletons (whitelist-only; raw prose never leaves the client) are classified under `ENABLE_TYPESAFE_ASK_WORLD_SPIKE` + `NEXT_PUBLIC_TYPESAFE_ASK_WORLD_SPIKE`; an accepted miss (confidence ≥ 0.8, margin ≥ 0.3) reuses the same facts path (`ASK_WORLD_JEV`). Regex hits are compared in shadow for agreement telemetry; cadence surfaces the comparison once ≥ 5 pairs exist (same epistemics as Signal Lens — agree ≠ correct). Telemetry is TTL'd 30 days and stores only a skeleton hash. Files: `ask-world-{types,intent,facts}.ts`, `ask-world-spike/*`, `WorldAnswerCard`, `world-facts` + `ask-world-spike` API routes, `guardian-telemetry` askWorldSpike section, `fx-rate.service` horizon helper, `.env.example`. 84 focused tests green.

### TypeSafe AI Signal Lens — Gateway-first with direct-key continuity (2026-09-20)

The Signal Lens now prefers Vercel AI Gateway's `typesafe-ai/jev` evaluation model whenever `AI_GATEWAY_API_KEY` is configured, giving the free/promotional period Gateway logs, budgets, and documented zero-data-retention/no-training controls. The pre-existing direct TypeSafe REST path remains intentionally supported via `TYPESAFE_API_KEY`/`TYPESAFE_AI_API_KEY`: if Gateway is absent, or Gateway fails while a direct key exists, the lens continues through direct TypeSafe without a code change. Persisted shadow telemetry names the provider (`vercel-ai-gateway` or `typesafe-direct`) so comparative results remain interpretable after the promotional period. Both paths remain advisory-only shadow evaluation and cannot alter Guardian execution.

### TypeSafe AI Signal Lens — optional, free-first macro-signal shadow mode (2026-09-20)

Added an optional server-only TypeSafe AI adapter for **structured review of minimized public Firecrawl macro-source changes**. It asks atomic materiality/category/urgency/source-quality questions through TypeSafe's Choice, Score, and Noul primitives; no wallet address, balance, signed permission, private chat content, or raw source excerpt is persisted in the local comparison record. `ENABLE_TYPESAFE_SIGNAL_LENS=false` keeps it disabled by default even when `TYPESAFE_API_KEY` exists. When enabled, it remains a deliberately non-authoritative shadow evaluator: the existing LLM JSON extraction is still the only input to recommendation queuing; deterministic Guardian policy remains the only execution authority; TypeSafe cannot suppress, create, modify, or delay a recommendation. Baseline and resulting assessment are recorded asynchronously in a 30-day TTL Mongo collection keyed by a SHA-256 fingerprint of the public change, enabling measured parser-vs-lens comparison without turning shadow telemetry into a user history or audit trail. This establishes the free partner showcase and product-validation seam; a user-visible opt-in lens, evidence receipt, and tiered coverage are explicitly deferred until shadow data demonstrates better signal precision. Files: `packages/shared/src/services/typesafe-signal-lens.service.ts`, `config/features.ts`, `apps/web/pages/api/agent/firecrawl-webhook.ts`, `apps/web/models/TypeSafeSignalReview.ts`, `.env.example`; focused adapter/webhook tests added.

### 0G DA architecture decision — durable Storage-first evidence (2026-09-20)

Official 0G DA research clarified that DA is not a TypeScript Storage-SDK replacement: its canonical client is Go/gRPC (Disperser/Retriever), with DA Entrance contract, signer, endpoint, submission, retrieval, and proof-verification responsibilities. DA is suited to high-throughput, short/medium-term rollup-style availability; DiversiFi's current low-volume evidence bundles and recoverable agent-state snapshots require durable CID-addressable archival storage, for which 0G Storage and its supported TypeScript SDK are the correct primitive. We therefore do **not** add DA merely to broaden the integration claim. `state-service.ts` and `agent-service.ts` stale wrapper labels/logs now say 0G Storage, and the roadmap replaces the unconditional "real DA integration" item with a decision gate: revisit a Go/gRPC DA sidecar only for a concrete high-frequency execution-state/rollup workload or an explicit buildathon eligibility requirement. Submission copy says Storage/Compute, not Storage/Compute/DA.

### x402 metrics RPC fail-fast + settlement-read reliability (2026-09-20)

`GET /api/agent/x402-metrics` returned no headers and timed out because it awaited blockchain RPC observability reads with no deadline. Hetzner logs showed the active Arbitrum mainnet RPC failing network discovery and the ledger RPC failing before TLS; although the services catch rejections, a promise that never settles bypassed those catches and held the public route open indefinitely. Fixed in two layers: `x402-metrics.ts` now runs agent-balance, settlement-history, and ledger-stats reads concurrently with a 5-second endpoint response budget, returning its established degraded-but-honest `null`/in-memory analytics state on timeout; `settlement-service.ts` bounds block-number, balance, transfer-log, and block-timestamp reads at 8 seconds; `recommendation-ledger.service.ts` bounds `getLedgerStats()` at 8 seconds. This preserves complete chain-derived data when RPCs are healthy without allowing external observability to block the endpoint. Added `apps/web/tests/api/agent/x402-metrics.test.ts` covering normal data, a never-resolving ledger read, and method rejection. Verified shared + web TypeScript clean; full suite 172 files / 1,457 tests green.

### 0G buildathon reviewer feedback — Storage/DA doc accuracy + evidence-honesty fix (2026-09-20)

Acted on notmartin's Wave 1–3 feedback in `0G Bridge by AKINDO`. Two threads: (1) docs described a "DA layer" (`docs/architecture.md`, `docs/submission/agentic-workflow.md`, `packages/shared-0g/src/services/persistence-service.ts` docstring) when the implementation is 0G Storage doing double duty for evidence anchoring and agent-state persistence — there is no 0G DA SDK integration. Fixed by naming 0G Storage explicitly everywhere and marking 0G DA "Not integrated" with a roadmap pointer (real DA integration logged as a scoped next-wave item). (2) A deeper gap surfaced while investigating the "remove environment gating" ask: most ledger-write call sites pass `evidenceCid: ''` and the anchoring decorator swallows 0G Storage upload failures to `null` — so a recommendation can get `status: 'anchored'` (a real on-chain tx) while no evidence ever reached 0G Storage, and the UI showed the same green "0G anchored" chip either way. Fixed by adding `evidenceUploaded: boolean` to `AnchorResult`/`GuardianAnchorRecord`/`ResearchReceipt.anchor` (true only when a non-empty `evidenceCid` was recorded) and rendering a distinct amber "0G recorded (no evidence)" state in `ResearchReceipt.tsx` and `GuardianJournalTab.tsx` instead of conflating a bare tx with a fully verified anchor. Also consolidated `persistence-service.ts`'s bespoke `getFallbackBehavior()` to reuse the shared `environment.ts` mock-fallback policy instead of reimplementing it (drift risk with `storage-service.ts`). Files: `packages/shared/src/services/recommendation-ledger.service.ts`, `packages/shared/src/services/ai/decorators/zero-g-anchoring-decorator.ts`, `packages/shared/src/types/research-billing.ts`, `packages/shared-0g/src/services/persistence-service.ts`, `apps/web/lib/vault/guardian-state.ts`, `apps/web/components/agent/{ResearchReceipt,GuardianJournalTab}.tsx`, `apps/web/hooks/use-agent-chat.ts`, `apps/web/pages/api/agent/{guardian-loop,firecrawl-webhook}.ts`. Deferred to a follow-up (needs explicit sign-off): tightening `scripts/required-env.json` so a production boot without `VAULT_PRIVATE_KEY` fails loudly instead of degrading silently on first 0G Storage call.

### Persistent G$ claim — ClaimRail + header badge wiring (2026-09-15)

An audit found the daily-G$ claim was unreachable except via Ask Guardian chat or the post-swap modal: `StreakRewardsCard` had zero production mounts, `use-home-sections` computed `banner="daily-claim"` that `ContextualBannerStatus` explicitly rendered as `null`, and the vestigial `DailyClaimVariant` navigated to Shield — which has no claim UI. Fix follows §5 rail 4 (contextual affordances ride the rail): new `ClaimRail` line in Home's status tier morphs through the claim state machine — claimable ("🪙 Daily G$ ready — Claim Daily G$ →", the only state earning the emerald accent), verify-once, unlock-via-$1-swap (→ Exchange), claimed-quietly, in-flight/error transient — reading `useStreakRewards` + `useClaimFlowContext` defensively (null outside providers, `StreakNavBadge` pattern). The header `StreakNavBadge` "Claim ready" pill was a signal with no tap target — now wired to the shared `handleClaim`. Dead path removed: `daily-claim` banner kind, `DailyClaimVariant`, `dailyClaimText` prop, `useStreakRewards` dep in `use-home-sections`. Label unified to "Claim Daily G$". Files: `components/rewards/ClaimRail.tsx`, `ConnectedOverview.tsx`, `AppHeader.tsx`, `ContextualBanner.tsx`, `use-home-sections.ts`, `AIChat.tsx`.

### Corridor context on the Exchange ticket (2026-09-15)

The pair of currencies behind a swap now carries its own quiet context. `lib/corridor-context.ts` maps tokens to fiat codes (Mento regionals, stables, PAXG→gold) and derives one honest line from `CURRENCY_RISK_DATA` — cross-rates through the USD anchor name the weaker side ("NGN lost ~57% to KES in 5 years"), near-parity pairs say "roughly held level", pairs with no fiat meaning render nothing. `CorridorLine` sits under the ticket (tappable → the pair inspector); `CorridorDetail` joins `RouteSchematic` in the inspector with both sides' 5y tracks, latest risk event, and goods anchors — the USD side renders "The anchor — still −37% vs gold", reinforcing that risk is universal. `SwapStatus` mounts `RiveNetPair` during approving/swapping — the two coins converge tinted per token while the tx is out; idle/completed/error render no pair. The walletless Exchange morph gained the inspector too — the corridor line is visible before connect so its tap target works. 1,435 tests green.

### SERV Hackathon Ed. 01 — Shield sleeve integration (2026-09-15)

The IXS allocator moved from standalone demo to Shield's marquee object per design-language §5 (rail 4: RWA is a ring token, never a section). Selecting the hatched wedge — or "RWA vaults: preview a yield sleeve →" in the status rail for plans with no RWA leg — fans it into the five IXS vault sub-slices inside the same ring (one hue family, all hatched; springs animate the re-slice). Selection ids `sleeve` / `vault:<id>`; re-tap steps back to the sleeve, not out. `useRwaAllocation` computes the free heuristic **locally** (`computeHeuristicAllocation` is pure — instant, no network, no keys) and only calls `/api/agent/rwa-allocation` when the inspector's quiet SERV rail is toggled; SERV weights re-slice the fan live, every failure keeps the heuristic with `degradedReason`. Inspector body is `RwaVaultSleeve` — vault rows (weight bar + why + indicative APY/liquidity/KYC on focus), one CTA ("Review vault deposit on IXS →"), provenance + advisory line once. This is the membership-tier seam: the SERV rail is the future token-entitlement surface, the free path is unconditional. Files: `apps/web/hooks/use-rwa-allocation.ts`, `components/tabs/protect/RwaVaultSleeve.tsx`, `ProtectionPlanRing.tsx` (fan + hole branches), `ProtectionTab.tsx` (wiring + status rail). 1,413 tests green.

### SERV Hackathon Ed. 01 — RWA Vaults allocator (2026-09-15)

SERV Reasoning shipped as an **opt-in enhancement** over a free deterministic allocator — the non-negotiable was that the free path can never regress. `packages/shared/src/services/serv/` holds the three pieces: `ixs-vault-catalog.ts` (curated IXS Finance ERC-4626 catalog — Fidelity USD MMF, BlackRock Corporate Bond, BTC Real Yield, Private Credit, open-ended daily-liquidity — with honest indicative-APY bands, KYC/liquidity/conventional-yield flags), `rwa-allocator.ts` (pure heuristic scorer by philosophy × risk tolerance × amount + SERV orchestration with strict JSON validation — unknown vault ids dropped, weights renormalized to 100), `serv-reasoning-client.ts` (OpenAI-compatible `inference-api.openserv.ai/v1/chat/completions`, 8s abort timeout, typed result, never throws). Surface: `POST /api/agent/rwa-allocation` (walletless, 15/min/IP, `?serv=1` opt-in) + public demo page `/rwa-vaults` (philosophy chips, risk control, SERV toggle, provenance banner, receipt). Every SERV failure — missing key, `SERV_ENABLED=false`, timeout, 401/403 (expired credits), 429, 5xx, malformed JSON — returns the heuristic with `degradedReason` set. Env: `SERV_API_KEY`/`SERV_BASE_URL`/`SERV_MODEL`/`SERV_REASONING_EFFORT`/`SERV_TIMEOUT_MS`, all server-only. Submission package (X draft, form fields, video storyboard): `docs/submission/serv-edition-01.md`. 1,397 tests green.

### Swap chain-safety + token-symbol healing (2026-09-15)

Two layered fixes to the Exchange ticket. **Prefill deadlock (`0ad5148f`):** `SwapInterface.setTokens` uppercased symbols (`BRLm`→`BRLM`), the controller's strict `===` check treated them as unknown, and the fallback could reset both sides to the same list head → "Different destination needed", disabled CTA. Fix: case-insensitive canonical healing + collision-aware fallbacks; the cross-chain registry effect gated to real bridge routes (CELO is absent from `CROSS_CHAIN_TOKENS` but a valid Mento swap). **Wrong-chain execution (`48c373c6`):** a wallet on Ethereum mainnet was adopted into the ticket while token lists fell back to Celo assets → Celo addresses (KESm/COPm) sent to 1inch on chain 1 (UNKNOWN_TOKEN); Uniswap fallback died on "No RPC URL configured for chain ID 1". Fix in three layers: `useSwapController` no longer adopts chains the orchestrator can't execute (new `supportedChainId`/`listChainId` split); `useSwap` verifies the live wallet chain pre-execution and requests `wallet_switchEthereumChain` (`wallet_addEthereumChain` fallback), clearing the cached `Web3Provider` post-switch (it pins `anyNetwork:false` and would throw "underlying network changed"); `OneInchSwapStrategy`/`UniswapV3Strategy.supports()` now require `ChainDetectionService.isSupported`, not just protocol-level chain support. Key files: `apps/web/hooks/use-swap-controller.ts`, `apps/web/hooks/use-swap.ts`, `apps/web/components/swap/SwapInterface.tsx`, `packages/shared/src/services/swap/strategies/{oneinch-swap,uniswap-v3}.strategy.ts`, `apps/web/hooks/__tests__/use-swap-controller.test.ts`, `packages/shared/src/services/swap/strategies/__tests__/supported-chain-gating.test.ts`. 1,383 tests green.

### Vercel packaging diet (2026-09-11)

Account Functions/Deployment storage was bloated (~4.95 GB for `diversify`) because Next treated colocated `pages/api/**/__tests__` and underscore “helpers” as serverless routes (~101 lambdas × ~15 MB, plus many retained Production deploys). Fix: move helpers to `apps/web/lib/{agent,vault}/`, move route tests to `apps/web/tests/api/`, add root-anchored `.vercelignore` + `outputFileTracingExcludes` (keep root `outputDirectory: apps/web/.next` — required so Vercel finds the turbo build under the monorepo checkout). Historic deploys pruned with `vercel rm --safe` (124 → 5 aliased).

### Verified-evidence + coin-shell rework (2026-09-04)

`VerifiedEvidence` takes a tx hash and jumps to the live RPC check (`?verify=`) instead of a dead anchor; ledger + Agentic-ID addresses moved to shared `constants/guardian-identity.ts` so the trust surface can't show stale hex if a chain env var is overridden. Desktop shell gained the coin backdrop (`ShellCoinField`), a one-shot arrival shine on the first coin, and a `MaskedReveal` greeting (PR #1). Motion lesson: pass delays as the `--shine-delay` custom property consumed in the CSS shorthand — inline `animation-delay` on the wrapper `<g>` never reaches the rect whose `animation` shorthand runs. `MaskedReveal` has an `as` prop; keep real paragraph semantics for hero lines.

### Adaptive experience — Phases 0+1 (2026-08-24)

The app shifted from one-size-fits-all to signal-based adaptive experience: the same backend serves all personas; the frontend is a configuration. Phase 0 shipped the landing-page FX drag calculator (no signup/wallet/onboarding); Phase 1 wired signal detection + adaptive tab labels into the app shell. Context: a retail savings app that detects the visitor's local currency and shows its depreciation against USD, EUR, and gold using live FX rates; users choose a values-based philosophy, then protect savings via stablecoin allocation, gold-backed tokens, and yield vaults on Celo/Arbitrum — every Guardian decision recorded on-chain.

### Connected-wallet enrichment (2026-09-01)

The connected wallet became the source of truth for actual holdings; protection philosophy and strategy allocations represent user intent. `apps/web/lib/wallet-portfolio-view.ts` provides shared pure selectors (multi-chain balance aggregation, live token percentages, holdings-vs-plan gaps, freshness classification: `loading | empty | ready | stale | partial`). Consumed by Shield, Overview, Exchange, Agent, and Learn — Shield renders live holdings in the ring vs plan targets, Exchange prioritizes held tokens, Agent sends percentages/gaps/freshness to the advisor, Learn seeds its calculator from live wallet value. Demo values stay isolated from connected data.

### Post-review hardening (2026-06)

Headline changes after the 8.4/10 review (rating moved to 8.7/10; 9 phases, +64 tests → 343):

- EIP-712 server-side signature verification on `POST /api/vault/permission` — persisted permissions cryptographically bound to wallet signature (was trust-on-first-use).
- 0G anchor observability — `recordRecommendation` returns discriminated `AnchorResult` (`anchored | pending | failed`), surfaced in chat receipt, proof feed, `GuardianState.latestAnchor`; `pending` (60s receipt timeout) is honest.
- Server-side alert cooldowns in `GuardianState.alertCooldowns` (survive device switches; localStorage map gone).
- Unified Guardian tier state machine — `deriveGuardianTierState` in `@diversifi/shared` replaces three inline implementations.
- Celo token registry — one shared `packages/shared/src/config/celo-tokens.ts` replaces four duplicate `TOKEN_ADDRESSES` maps; misleading `USDY: cUSD` placeholder deleted.
- Proactive loop decoupled from chat — `ProactiveAgentRunner` in `_app.tsx` owns the single 5-min monitoring timer.
- Guardian "Run dry-run now" button on the tier card (`triggerExecutionLoop(true)`).
- Beginner IA — Simple mode 3 tabs (Shield/Home/Learn), `GuardianStatusChip` over wizard; header chrome hidden.
- APAC rail UX — `needsApacRailMessaging()` banner on Home/Shield for Confucian/Gotong Royong + Asia; honest "coming soon" vs live explorer via `isApacRailLive()`.
- Caribbean rail UX — `needsCaribbeanRailMessaging()` + always-live `CaribbeanRailHonestyBanner` (settles on Celo home rail, so no fake "coming soon"); region-canonical routing (`isCaribbeanRailProfile` → Celo); `CaribbeanFxNetCard` + hosted Mongo intent pool (`FxIntentRecord`, `lib/fx-intent-pool.ts`); `open_fx_netting_review` hand-off.
- Multi-chain proof feed — `GET /api/agent/zero-g-ledger` merges receipts across Arbitrum/Celo/Robinhood/HashKey ledgers; on-chain reasoning per row, explorer fallback.
- Testnet banner gating — `shouldShowTestnetBanner()` (env flag, dev mode, or onboarding opt-in).
- `LiveProofCard` as trust surface — 0G-anchored proof feed on Protect + Overview before wallet connect.

### UX consolidation waves (2026-07-10)

Critical UI/UX audit against the emerging/APAC saver persona. **Waves 0–13 shipped** (0–9 on 2026-07-10; 10–11 through 2026-09-04; 12–13 on 2026-09-05).

| Wave | Focus | Status |
|------|-------|--------|
| **0 — Stop bleeding** | Skip tour when philosophy set; beginner tab IA (Shield/Home/Learn); plain wallet CTAs; remove confetti | **Done** |
| **1 — Guardian surfaces** | Delete `GuardianOnboardingWizard`; `GuardianStatusChip`; compact scrollytelling (2 states) | **Done** |
| **2 — DRY + plain copy** | `strategyToArchetype()` single source; beginner tips without chain jargon; compact `LiveProofCard` | **Done** |
| **3 — Calm + honest** | Hide header chrome in Simple mode; 3-step tour; APAC honesty banner; fold `philosophy` into protection profile | **Done** |
| **4 — Calm polish** | Testnet banner gated; ClaimCelebration coin motif; ProtectionTab confetti removed; AgentTab beginner compact view | **Done** |
| **5 — Provider + proof polish** | `ProtectionProfileProvider` replaces `StrategyProvider`; LiveProof mainnet-aware copy; voice hidden in Simple mode | **Done** |
| **6 — DRY + pacing** | `PhilosophyHeroCard` shared hero; WelcomeScreen manual detect→risk advance | **Done** |
| **7 — Plan preview** | `getPlanPreview()` + `PlanPreviewCard` on onboarding phase 3; `PhilosophyPromptCard` DRY; shared `STRATEGY_ALLOCATIONS` | **Done** |
| **8 — Honest price feeds** | Shared `fetchWithTimeout`; EM price failover hardened (per-provider timeouts, expired-cache-before-fabrication, no fake `+0.0%`); staleness from data timestamps + "Includes estimates" marker; EM prices API on `unifiedCache` (`realtime`); dead freshness/price hooks deleted | **Done** |
| **9 — Chat UX overhaul** | Real SSE streaming end-to-end (Gemini `generateContentStream` + Venice `stream: true` + `chatStream()` fallback); fake thinking/source labels deleted; intent fast-path restricted to commands only (no canned marketing copy); pricing de-emphasized + failed receipts removed; mobile sheet (`dvh` + `visualViewport` + scroll lock + drag-to-dismiss + smart auto-scroll); chat analytics (`chat_send`/`chat_done`/`chat_error`); history capped (20 sent / 100 stored); dead `AIAssistant.tsx` deleted; 7 pre-existing ledger test failures fixed (env isolation) | **Done** |
| **10 — Instrument layout** | Tabs become instruments: one manipulable object + `InspectorSheet` + one CTA; Simple dock is Shield/Home/Exchange (+ Guardian on intermediate); Home dial holdings-gated; Exchange is the swap ticket; selection rewrites the artefact (Shield ghost arc, Home region overlay); disclosure-as-IA superseded by §5 rails (fail = revert) | **Done** (backfill: 2026-08-31 → 09-03) |
| **11 — Unconnected morphs** | All four tabs keep their object walletless (§5 rail 5, "unconnected is a morph too"): Home + Exchange (#2 — CTA becomes the connect button; walletless ticket with a network-switch guard on prefill), Shield keeps the philosophy picker (choosing a lens re-slices the ghost ring, no funds needed) and Agent makes the Guardian mascot the object (`gaze="pointer"`) (#3); shared `UnconnectedStatusTier` replaces the Home/Exchange trust duplication; −734 lines (`UnconnectedStateShell`, `PhilosophyHeroCard`, `GuardianStateScrollytelling` deleted); walletless quote shimmer hidden (`canFetchQuote`) instead of spinning forever. **Phase 3 close (2026-09-04):** the connected-Shield rail audit removed the last meta-lectures (gallery header/footer, dust aside, payment-cycle design aside), moved freshness to `InstrumentShell`'s DRY portfolio slot (rendered once), locked rails 2/3/4/6 with tests, and made `ProtectionPlanRing`'s hooks run unconditionally (12 pre-existing rules-of-hooks warnings cleared) | **Done** (2026-09-04) |
| **12 — Scroll rows + mobile honesty** | `FlickScrollRow` promoted to the app's one sanctioned horizontal row (drag + momentum on mouse/pen, native touch, `snap-proximity`, edge fades, chevrons, `useDidDrag()` click suppression); 4 live rows migrated, 3 dead-code strips deleted (−1,420 lines); unconnected proof ticker made rail-blind (no chain names in prose — regression-locked; persona morphs the object, never the trust tier); browser-driven mobile audit at 390×844 fixed demo mode claiming "Wallet data live" (now "Sample data", no refresh), the "−0%" signed-zero on live sub-1% deltas, the fabricated "Balance: 0.0000" walletless, and sub-44px touch targets (connect, chevrons, token pill, quiet-row hit areas) | **Done** (2026-09-05) |
| **13 — FX netting judge path** | The Caribbean rail's core artifact (`CaribbeanFxNetCard`) made reachable + honest for a walletless judge: netting morph now defaults for pan-Caribbean/upcoming-payment users walletless OR connected (persona morph §5 rail 4), everyone else flips via a status-rail link with a "Swap ticket →" exit; chat `open_fx_netting_review` hand-off fixed via new `navigateToNetting()` (was pointing at a card on Home that no longer exists); `UnconnectedStatusTier` children slot for quiet hand-offs. Walletless matching = real engine + live mid-market against the hosted pool, strictly **dry-run** (observer intents never upserted/persisted, no ghost settlements) with an honest observer banner + "connect a wallet to post" empty-pool guidance. Rate honesty: adapter `hasRate()`, route validates codes against the live table before persisting (400 on unknowns like JAM — kills the silent 1:1 fabrication), observer+persisted mixing rejected; intent form gets corridor datalist, soft validation, and one-tap presets (BBD→JMD, TTD→JMD, JMD→BBD, NGN→GHS, KES→NGN). 12 new tests (6 route, 6 card). Verified live at 390px + API-level. **Follow-on (`857f021`):** companion Shield + Home walletless audit — Shield clean (picker tap = select walletless, persona morph verified live); Home's no-geo fallback was a text-only dead end ("pick a region" with no picker) — `CountryOverrideSelect` gained a no-country placeholder branch and `NotConnectedState` renders it in the failure card + a quiet "Detecting your region…" state; picking a country re-points the moment (5 new tests). The full judge arc (Home risk → Shield philosophy → Exchange netting) now flows walletless | **Done** (2026-09-05) |
| **14 — One surface, quieter Exchange** | User feedback: the card backing the last two dock tabs felt inconsistent with the first. Root cause was structural — three surface treatments (Shield carded via per-tab `InstrumentShell className`; Home uncarded; Exchange's ticket brought its own `rounded-lg shadow-md` card inside a bare shell; Shield's card also edge-flush — only Home's pane had the `p-4` gutter). Fix: **`InstrumentShell` owns the one card** for every tab + morph (design-language §1 "The shell owns the surface" + rail test); `SwapInterface` + Home fallback heroes de-carded (no card-in-card); all panes share `px-4`. Exchange joined the family: coin-flip direction switch (`Coin` + `springPop` rotateY, the LensCoinSelector mint-flip), receive-amount count-up (`AnimatedNumber`), quiet standard CTA (`border-2`/`shadow-lg`/pattern-overlay/region-chips/pair-pill all removed from `SwapActionButton`), sticky mobile CTA disabled in instrument mode (was rendering over the tab dock — both `fixed bottom-0 z-50`), `VerifiedEvidence` on both Exchange status rails (trust parity). Verified live at 390×844: all three active panels byte-identical shell class | **Done** (2026-09-11) |
| **15 — Responsiveness, memory, identity** | Engagement audit: the tabs opened cold, answered manipulation weakly, and kept no memory. **Identity restored:** the archetype pattern layer had been painting UNDER the shell's opaque card (invisible since Wave 14) — `InstrumentShell` gains a `pattern` slot that renders the 3% archetype tint INSIDE the card (rounded-2xl clipped, content positioned above), shared by both Shield morphs via `shieldPatternFor` (connected `ProtectionTab` + unconnected `ProtectionNotConnected`). **Shield confirmation:** plan-card ACTIVE badge pops in (`springPop`); `haptics.confirm()` on both commit paths. **Exchange answers manipulation:** token pill mint-flips on selection (keyed `rotateY` remount); the To row gains a pour coin — quiet gray base that fills with the token's canonical color as each new quote lands (keyed on the quote, one shot); the cross-chain panel draws itself in when a bridge route activates. **Home arrival:** holdings-bar segments draw in left-to-right (width 0 → share, staggered `springSoft`) when portfolio data lands. **Memory:** `lib/since-last-visit.ts` + `hooks/use-since-last-visit.ts` — localStorage snapshots power quiet "since you were here" lines (Home: "JMD moved +0.7 pts vs USD · 3d ago"; Shield: "alignment 62% → 71%"), read in an effect (no hydration mismatch), 6h same-session noise gate, storage failure = no line. **Sou-sou surfaced:** the netting card introduces itself as "the sou-sou (partner circle), digitized"; the credit file's zero-state names the circle's memory ("the circle remembers who honours their hand"); `docs/rails.md` §2.6 grounds netting + credit in the rotating-savings-club primitive (partner/sou-sou/san; tontine/chama/tanda/paluwagan/gameya family); submission doc's credit bullet carries the same framing. **Haptics hardening:** `haptic()` guards missing `window.matchMedia` (jsdom) — its contract is "never break the app". Verified live at 390×844 (pattern-in-card, ACTIVE badge, persona morph to netting, pour coin, shell parity) + hermetic Home theater tests (sandbox blocks geo egress) | **Done** (2026-09-11) |
| **16 — One alignment truth, compare mode, walletless ghost ring** | Shield's hole scored region bands (`StrategyService.calculateScore` — Buen Vivir wanted LatAm+Commodities) while its slices came from `STRATEGY_ALLOCATIONS` (cREAL/COPm/cUSD) — the instrument could never reach `quiet` and an empty wallet read "0%". New `lib/plan-alignment.ts` (`scorePlanAlignment`): pure token-overlap, exact fill → 100, empty wallet → `null` → "—" (never "0%"); the same scorer now feeds Guardian drift feedback (`use-agent-analysis`) and `calculateScore` is deleted. The idle hole gains ONE primary CTA — "Close the biggest gap: {token} ~$X" selects the slice and the inspector's Review-move CTA takes over (§5: CTA attached to the object's shape); slice inspectors carry a one-clause leg `why`; Guardian prompts name the philosophy (was the goal label). **Compare mode:** tap the ring's idle hole → the philosophy gallery unfolds beneath the ring; inspecting a card re-slices AND re-scores the ring against the user's real holdings ("under this plan"); "Use this plan" commits, "Keep {name}" exits — the committed plan is never touched until commit; the quiet text hint ("Not the right fit? Tap the ring centre") shows only when alignment <50 or unscorable; `comparing` overlays fund/gap/quiet — it changes the preview, not the shape (`shield-shape.ts` doc). **HALO/TACO retired** — trades, not cultural identities; no archetype/card ever existed; removed end-to-end (types, STRATEGIES, allocations, scorecard, palette, vault allowlist, docs); stored profiles migrate to `global` at read with a one-shot toast (`consumeRetiredPhilosophyNotice`); three duplicate strategy↔archetype maps collapsed to `tokens.ts` (`archetypeToStrategy` derived). **Walletless ghost ring:** `ProtectionNotConnected` renders the ring above the picker when a philosophy resolves — `empty` mode, `emptyLabel="Connect to fund"`, plan slices, no holdings; tap a card → commit → ring re-slices; Connect stays the one CTA | **Done** (2026-09-11) |
| **17 — Plan responds to the person** | `riskTolerance` was collected at onboarding and ignored by the ring. `legsForRisk` (`plan-preview.ts`) now shifts weight between the dollar floor (cUSD/USDC) and the identity legs — Conservative +15 pts, Aggressive −15, clamped 10–90, integer-rounded with drift fixed to the largest leg so the sum is exactly 100 — and is the ONE input for ring slices, hole score, learn mix (`mixFromLegs`), Guardian drift feedback, and the walletless ghost ring. `PlanFloorControl` (radiogroup, "Dollar floor · N%" caption) sits under the ring in fund/gap/quiet, hidden while comparing. **Compare inspector answers the comparative question:** `describePlanDelta` ("Swaps cREAL, COPm → KESm · dollar floor 20% → 25%") plus the philosophy's three `values` as chips — the first time `STRATEGIES[].values` renders anywhere in-app; tapping a slice while comparing reveals the leg row (`token · % — why`), no CTA. **Card pills carry real splits** (`cREAL 45`, Balanced defaults — cards are identity, not personalised). **Honesty:** `lib/plan-legs.ts` `isLegFillable` checks the per-chain address map (Mento ticker aliases: cUSD→USDm etc.) → "Not on this network — needs a bridge" disclosure on slice/leg rows; the biggest-gap CTA prefers a fillable leg and never disappears. Also fixed: `ProtectionCalculator`'s year-bar pop was a 3-keyframe spring (framer runtime error whenever a year was selected) → tween; same latent bug fixed in `GuardianMobileWizard`'s 🎉 wiggle. Verified live at 390×844 — dial re-slices the ring, compare shows delta + values + leg row, no error overlay. | **Done** (2026-09-11) |

**650 tests passing** after Wave 9. Key files: `hooks/use-agent-chat.ts`, `components/agent/AIChat.tsx`, `components/agent/TrustFlow.tsx`, `components/agent/ResearchCheck.tsx`, `pages/api/agent/advisor.ts`, `apps/web/lib/agent/advisor-core.ts`, `packages/shared/src/services/ai/ai-service.ts`, `packages/shared/src/services/ai/providers/gemini-provider.ts`, `packages/shared/src/services/ai/providers/venice-provider.ts`, `context/AIConversationContext.tsx`, `models/FunnelEvent.ts`.

**1,169 tests passing** after Wave 12 (144 files; +7 `FlickScrollRow`/gallery rewrites, +2 signed-zero formatting, +3 walletless balance suppression, +2 demo-honesty badge). Key files: `components/shared/FlickScrollRow.tsx`, `hooks/use-drag-to-scroll.ts`, `components/shared/InstrumentShell.tsx`, `components/shared/InspectorSheet.tsx`, `components/shared/UnconnectedStatusTier.tsx`, `components/shared/DataFreshnessIndicator.tsx`, `components/tabs/overview/NotConnectedState.tsx`, `components/tabs/overview/HomeRiskTheater.tsx`, `components/tabs/ExchangeTab.tsx`, `components/tabs/protect/ProtectionNotConnected.tsx`, `components/tabs/ProtectionTab.tsx`, `components/tabs/protect/ProtectionPlanRing.tsx`, `components/swap/SwapInterface.tsx`, `components/swap/TokenSelector.tsx`, `components/swap/ExpectedOutputCard.tsx`, `components/tabs/overview/CurrencyMomentCard.tsx`, `components/shared/GuardianMascot.tsx`.

**1,181 tests passing** after Wave 13 (145 files; +6 route-level observer-dry-run/validation for `POST /api/fx-netting/match`, +6 card-level walletless-observer/currency-validation). Key files: `pages/api/fx-netting/match.ts`, `apps/web/tests/api/fx-netting/match.test.ts`, `hooks/use-fx-netting.ts` (observer ids + `observer` flag), `packages/shared/src/services/fx-netting/rate-adapter.ts` (`hasRate`), `components/business/CaribbeanFxNetCard.tsx` (corridor datalist + presets + observer banner), `components/tabs/ExchangeTab.tsx` (netting morph tri-state), `components/shared/UnconnectedStatusTier.tsx` (children), `context/app/NavigationContext.tsx` (`navigateToNetting`), `components/agent/AIChat.tsx` (hand-off fix).

**1,186 tests passing** after the Wave 13 follow-on (145 files; +5 Home fallback/CountryOverrideSelect placeholder regression tests — `857f021`). Key files: `components/tabs/overview/NotConnectedState.tsx`, `components/tabs/overview/CountryOverrideSelect.tsx`, `components/tabs/overview/__tests__/NotConnectedState.test.tsx`.

**1,211 tests passing** after the Guardian architecture hardening (149 files; +7 vault actual-debit validation for `usdDebitOfAmountIn`, +5 decision-log dedupe/cap, +6 run-status freshness/health derivation — one regression assertion each added to the loop journaling paths). Key files: `apps/web/lib/vault/guardian-state.ts` (`decisionLog` + `appendDecisionLog`/`pushDecisionLog`), `models/GuardianState.ts` + `models/GuardianRunLog.ts` + `lib/guardian-run-status.ts` (record/derive run health), `pages/api/agent/guardian-loop.ts` (decline journaling + `declinesJournaled` + terminal run records), `pages/api/agent/guardian-heartbeat.ts` (terminal run records + data-source provenance), `packages/shared/src/services/vault/vault.service.ts` (`usdDebitOfAmountIn` — caps/counters/fees keyed to the actual debit), `pages/api/vault/permission.ts` (decisionLog in session), `pages/api/agent/status.ts` (`guardian.loop`/`guardian.heartbeat` health), `components/agent/AgentTierStatus.tsx` + `GuardianJournalTab.tsx` ("Guardian stood down" events). Full narrative in `docs/guardian.md` § Guardian architecture notes.

**1,226 tests passing** after unified-reasoning Phase 0 (150 files; +15: 7 byte-identical golden fixtures, 1 freeze-invariant self-check, 1 fixture/golden parity, 4 signal-mapping, 2 gate-aggregation). `packages/shared/src/services/guardian-reasoning/` extracted from the heartbeat (`synthesizeHeartbeatAdvisory` + `toGuardianSignals` + `evaluateGates` + Gate/Signal types); goldens frozen from the ORIGINAL implementation via `git show` (independent freeze — not compared against a copy of itself); heartbeat consumes via a compatibility alias, its honesty suite unchanged. Key files: `packages/shared/src/services/guardian-reasoning/index.ts` + `__tests__/deterministic-synthesizer.test.ts`, `pages/api/agent/guardian-heartbeat.ts` (alias re-exports), `docs/internal/guardian-reasoning-service.md` (Phase 0 marked shipped).

**1,237 tests passing** after unified-reasoning Phase 1 (151 files; +11 cross-surface artifact golden tests). `artifact.ts` adds the unified `GuardianDecisionArtifact` + ONE `buildAdvisoryReasoning`/`decisionToLedgerParams` path; loop, heartbeat (×4 records), and Arc agent ledger records all compose on-chain text through it — identical (draft, signals, cohort) ⇒ byte-identical text on every surface, only the `servingModel` origin stamp differs. Key files: `packages/shared/src/services/guardian-reasoning/artifact.ts` + `__tests__/artifact.golden.test.ts`, `pages/api/agent/guardian-heartbeat.ts` + `guardian-loop.ts` (builder-composed records), `packages/shared/src/services/agent-service.ts` (same shape stamped).

**1,246 tests passing** after unified-reasoning Phase 3 (153 files; +1 parity probe, +7 harness replay tests, +1 raw-body path test). `harness.ts` replays one signal fixture across all three surface projections asserting identity/determinism/honesty + route parity against the Phase 0 golden; its first run caught the Phase 1 heartbeat wiring duplicating the synthesizer's data-point sentence on-chain — fixed with explicit `bodyComplete` semantics (`artifact.ts`) and `bodyComplete: true` in the heartbeat wiring; wording byte-identical to the pre-Phase-1 freeze (probe is permanent). Mutation probes prove drift detection. Key files: `packages/shared/src/services/guardian-reasoning/harness.ts` + `__tests__/harness.replay.test.ts` + `__tests__/artifact-heartbeat-parity.test.ts`, `pages/api/agent/guardian-heartbeat.ts` (bodyComplete flag).

**1,258 tests passing** after the settlement-native credit layer + liquidity bootstrap (155 files; +8 credit scorer, +4 bootstrap builder; match route suite unchanged). `credit-profile.ts` (pure scorer: thin-file honesty gate, behavioural factors from verified settlements, provenance per factor) + `GET /api/fx-netting/credit-profile` (self/counterparty views, synthetic-id exclusion) + `liquidity-bootstrap.ts` (Guardian standing mid-market intents on BBD↔JMD / TTD↔JMD, hourly rotation, no-rate skip) wired into the match route with observer-dry-run seeding excluded + `bootstrapNote` disclosure. Key files: `packages/shared/src/services/fx-netting/credit-profile.ts` + `liquidity-bootstrap.ts` + `__tests__/`, `pages/api/fx-netting/credit-profile.ts`, `pages/api/fx-netting/match.ts`.

**1,267 tests passing** after Wave 14 (155 files; +2 rail tests: shell-surface contract + Exchange trust-tier parity). Key files: `components/shared/InstrumentShell.tsx` (owns the surface card), `components/swap/SwapInterface.tsx` (de-carded, coin-flip switch), `components/swap/SwapActionButton.tsx` (quiet CTA), `components/swap/ExpectedOutputCard.tsx` (receive count-up), `components/tabs/ExchangeTab.tsx` (trust parity), `components/tabs/ProtectionTab.tsx`, `components/tabs/overview/ConnectedOverview.tsx` + `NotConnectedState.tsx` (de-carded fallbacks), `components/app/TabContentRouter.tsx` (shared gutter), `docs/design-language.md` (§1).

**1,285 tests passing** after Wave 15 (157 files; +9 snapshot-helper, +2 pattern-slot rail, +7 HomeRiskTheater draw-in + memory-line). Key files: `components/shared/InstrumentShell.tsx` (`pattern` slot), `components/tabs/protect/shield-pattern.ts` (`shieldPatternFor`, shared by both Shield morphs), `components/tabs/protect/ProtectionNotConnected.tsx` + `ProtectionTab.tsx` (pattern + commit haptics), `components/tabs/protect/ProtectionPlanGallery.tsx` (ACTIVE springPop), `components/swap/TokenSelector.tsx` (mint flip + pour coin), `components/swap/SwapInterface.tsx` (cross-chain draw-in, quote wired to To row), `components/tabs/overview/HomeRiskTheater.tsx` (bar draw-in + memory line), `lib/since-last-visit.ts` + `hooks/use-since-last-visit.ts` (snapshots), `lib/haptics.ts` (matchMedia guard), `components/business/CaribbeanFxNetCard.tsx` (sou-sou framing), `docs/rails.md` §2.6, `docs/submission/future-caribbean.md`.

**1,300 tests passing** after Wave 16 (158 files; +15 — plan-alignment scorer, compare-mode ring/gallery, walletless ghost ring, retired-philosophy migration). Key files: `lib/plan-alignment.ts` (`scorePlanAlignment` — the one scorer; empty wallet → `null`, never "0%"), `components/tabs/protect/ProtectionPlanRing.tsx` (`alignmentScore: number | null`, `onHoleTap`, `emptyLabel`, `holeHintOverride`), `components/tabs/ProtectionTab.tsx` (biggest-gap CTA + compare mode), `components/tabs/protect/ProtectionNotConnected.tsx` (walletless ghost ring), `components/protection-cards/{tokens,plan-preview}.ts` (`archetypeToStrategy` derived; leg `why`), `hooks/use-protection-profile.tsx` (`consumeRetiredPhilosophyNotice`), `hooks/use-agent-analysis.ts` (Guardian drift on the same scorer), `packages/shared/src/services/strategy/strategy.service.ts` (`calculateScore` deleted).

**1,332 tests passing** after Wave 17 (162 files; +32 — risk-floor math + delta copy, compare leg-row/fillability, card pills, floor control). Key files: `components/protection-cards/plan-preview.ts` (`FLOOR_TOKENS`, `floorPercent`, `legsForRisk`, `describePlanDelta`), `lib/plan-legs.ts` (`isLegFillable`, `pickBiggestFillableGap`, Mento ticker aliases), `components/tabs/protect/PlanFloorControl.tsx` (the dial), `components/tabs/ProtectionTab.tsx` (risk-adjusted legs everywhere + compare delta/values/leg row), `lib/learn/protection-calculator.ts` (`mixFromLegs`), `components/protection-cards/BaseCard.tsx` (percent pills), `components/inflation/ProtectionCalculator.tsx` (keyframe spring → tween).

---



---

### 4. Wave-by-Wave file deltas

For each wave: principle alignment, file changes, verification gate, and the buildathon submission artifact that the change supports.

#### Wave 1 — Scoping & 0G integration plan (June 13-26, $5K)

**Goal:** submit the buildathon's required Project Information + Code Repository + Documentation + public X post. No net-new code. All work is documentation, config, and the Phase 0 audit.

**File deltas:**

| File | Change | Lines | Principle |
|---|---|---|---|
| `docs/roadmap.md` | 0G Bridge Plan section (this section) merged from the former standalone `0g-bridge-plan.md`. | merged | ORGANIZED |
| `docs/architecture.md` | Update the 0G row in the architecture diagram to reflect mainnet readiness; update the "Recent Hardening" callout to mention 0G Bridge as the next phase. | +15 | CLEAN |
| `docs/integrations.md` | Add 0G mainnet to the `ZERO_G_LEDGER_CONTRACT` row; mark 0G Pay as a settlement rail; add Agentic ID placeholder. | +10 | CLEAN |
| `README.md` | Add a 0G Bridge callout badge block: "Submission track: 0G Bridge (Wave 1, 2, 3, 4, 5)." | +5 | CLEAN |
| `packages/shared-0g/src/services/storage-service.ts` | Fix A3 (delete in-memory registry dead path, add ledger-backed list). | -20, +30 | CONSOLIDATION, DRY |
| `packages/shared/src/services/ai/decorators/zero-g-anchoring-decorator.ts` | Fix A2 (tighten keyword heuristic + confidence gate). | -8, +12 | PERFORMANT |
| `packages/shared/src/services/ai/providers/zero-g-provider.ts` | Fix A1 (real model name + env override). | -4, +8 | CLEAN |
| `packages/shared/src/services/recommendation-ledger.service.ts` | Update doc comment to drop "Arbitrum canonical" language. | -3, +3 | CLEAN |
| `.env.example` | Add `ZERO_G_MAINNET_RPC_URL`, `ZERO_G_MAINNET_LEDGER_CONTRACT`, `ZERO_G_SERVING_MODEL`, `ZERO_G_PAY_RECIPIENT`. | +8 | DRY |

**Net diff:** ~440 lines, ~10 files, 0 net new modules, 0 new contracts.

**Verification gate:**

- `pnpm test` passes (new tests for A1, A2, A3).
- `pnpm lint` passes.
- `pnpm validate-agent` passes.
- The 0G Bridge Plan section is merged to main.
- Public X post with `#0GBridge #BuildOn0G` tagging `@0G_labs @0G_Builders @AKINDO_io` is live.

**Submission artifact (Wave 1):** the 0G Bridge Plan section (or its top) becomes the "Project Information" + "Architecture diagram" sections of the AKINDO submission form.

---

#### Wave 2 — Testnet integration & demo (June 27 - July 10, $7.5K)

**Goal:** working Guardian flow on 0G Galileo testnet, with 3-minute demo video and verifiable 0G Explorer links. No new module structure; just the 0G mainnet testnet promotion + test coverage.

**File deltas:**

| File | Change | Lines | Principle |
|---|---|---|---|
| `foundry.toml` | Add `[rpc_endpoints] zero_g_mainnet = "${ZERO_G_MAINNET_RPC_URL}"` (or testnet equivalent if no mainnet RPC at submission time). | +2 | DRY |
| `packages/shared/src/services/recommendation-ledger.service.ts` | Add a `ZERO_G_MAINNET_CHAIN_ID` constant and a `LEDGER_REGISTRY` entry. The chain-aware routing (`getLedgerChainForAction`) is not implemented yet — Arbitrum Sepolia stays the default ledger, 0G is added as an option. Chain-aware routing lands in Wave 3. | +12 | DRY, CLEAN |
| `packages/shared-0g/src/services/storage-service.ts` | Add a `ZEROG_MAINNET_STORAGE_URL` and `ZEROG_MAINNET_INDEXER_URL` env var with Galileo as fallback. | +8 | DRY |
| `packages/shared/src/services/settlement-service.ts` | Promote `ZERO_G` to the default `network` parameter in `settleOnChain` via `DEFAULT_SETTLEMENT_NETWORK` (env-driven via `SETTLEMENT_NETWORK`). This was the interim default while Arc mainnet support was pending; Arc mainnet integration landed later in `9987ff7c` (2026-09-24). The default remains ZERO_G/testnet; Arc production activation is unconfirmed. | +8 | CLEAN, DRY |
| `scripts/DeployZeroG.s.sol` | (new) Forge deploy script for `RecommendationLedger` on 0G mainnet. Mirrors the structure of `scripts/DeployArbitrum.s.sol`. | +90 | ORGANIZED, MODULAR |
| `scripts/deploy-all.sh` | Add a `zero_g_mainnet` target that runs `DeployZeroG.s.sol` and writes the address to `.env`. | +20 | ORGANIZED |
| `pages/api/agent/zero-g-ledger.ts` | Accept a `chainId` query param (already in the code) and verify it documents `zero_g_mainnet` in the response. | +2 | CLEAN |
| `pages/api/agent/guardian-loop.ts` | When recording a recommendation, also write to 0G mainnet if `ZERO_G_MAINNET_LEDGER_CONTRACT` is set (in addition to the canonical chain). This becomes the Wave 3 promotion path's "dry run." | +15 | MODULAR, PERFORMANT |
| `packages/shared/src/services/__tests__/recommendation-ledger.service.test.ts` | Add 4 tests: 0G mainnet entry exists, default ledger still Arbitrum Sepolia in Wave 2, write to 0G mainnet returns the right `explorerUrl`, evidence anchor result is independent of the settlement ledger result. | +60 | MODULAR |
| `packages/shared/src/services/__tests__/settlement-service.test.ts` | Add 2 tests: ZERO_G default network, ARC override. | +25 | MODULAR |
| `docs/internal/zero-g-mainnet-runbook.md` | (new) Step-by-step deploy + verify + revoke procedure for the 0G mainnet ledger. | +80 | ORGANIZED |

**Net diff:** ~330 lines, ~11 files, 1 new deploy script, 0 new core services.

**Verification gate:**

- `pnpm test` passes (~390 tests, +9 from Phase 0 + Wave 2).
- `pnpm test-x402` passes end-to-end with the 0G settlement rail as the default.
- Guardian loop records 1+ recommendation on 0G mainnet evidence anchor in a fresh deploy; 0G Explorer URL is generated and surfaces in the proof feed.
- 3-minute demo video is recorded and uploaded (YouTube unlisted is fine).
- Public X post with demo GIF + `#0GBridge #BuildOn0G`.

**Submission artifact (Wave 2):** working prototype + demo video + 0G Explorer link.

---

#### Wave 3 — Mainnet deployment (July 11-24, $15K, the highest-allocated wave)

**Goal:** 0G Storage, Compute, and DA are promoted to **0G mainnet** as
the evidence/anchoring layer. The chain-aware `RecommendationLedger`
settles on the chain where the money moves — Celo mainnet for savings
decisions, Arbitrum mainnet for yield decisions. 0G mainnet hosts an
evidence anchor deployment (a `RecommendationLedger` instance that
records evidence CIDs for cross-chain verification). Agentic ID
(ERC-7857) contract is deployed on 0G mainnet and one user is minted.

**The key architectural decision:** 0G is the evidence layer, not the
ledger of record. The ledgers of record live on Celo and Arbitrum
(where the money moves). 0G mainnet gets an evidence anchor deployment
that records CIDs for cross-chain verification — this satisfies the
buildathon's "0G mainnet integration depth" requirement while keeping
the settlement story coherent for the Celo and Arbitrum grant tracks.

**File deltas:**

| File | Change | Lines | Principle |
|---|---|---|---|
| `contracts/RecommendationLedger.sol` | ~~No logic change. Deploy to 0G mainnet as evidence anchor.~~ **Done** — deployed to 0G mainnet (`0x3BCf…369C`), Celo mainnet, and Arbitrum mainnet. First recs seeded on all three. | 0 | (deploy only) |
| `packages/shared/src/services/recommendation-ledger.service.ts` | ~~Add `CELO_MAINNET_CHAIN_ID` and `ZERO_G_MAINNET_CHAIN_ID` to `LEDGER_REGISTRY`. Implement chain-aware routing: savings actions → Celo ledger, yield actions → Arbitrum ledger, evidence anchor → 0G ledger.~~ **Done.** `getLedgerChainForAction(action, targetToken)` routes Celo savings tokens → Celo mainnet, yield/RWA tokens → Arbitrum mainnet. Lazy env reading so tests can override at runtime. 0G mainnet chain ID pending. | -8, +20 | CONSOLIDATION, DRY |
| `packages/shared/src/services/ai/decorators/zero-g-anchoring-decorator.ts` | `anchorAndRecord` now records to the chain-aware ledger (Celo or Arbitrum based on action type) and anchors evidence to 0G mainnet Storage. The 0G mainnet evidence anchor write is fire-and-forget. | +15 | PERFORMANT, CLEAN |
| `packages/shared/src/services/ai/providers/zero-g-provider.ts` | Add a `useDirectCompute: boolean` option that, when true, calls the 0G Compute Direct API for TEE-verified inference. The `withTimeout` window tightens to 15s for the direct path (TEE proofs add latency). **Done** — Direct is the Router `verify_tee: true` path (same API key, fail-closed on `tee_verified !== true`). Wallet-SDK Direct is deferred: it pulled nested `@noble/hashes` copies that crash vitest collect. | +35 | MODULAR, PERFORMANT |
| `packages/shared/src/services/ai/fallback/fallback-orchestrator.ts` | Route high-confidence decisions (`confidence > 0.8`) through the 0G Compute Direct provider; low-confidence decisions stay on the Router API path. **Done.** Guardian recs pass `confidence: 0.85`. Direct miss falls through to the Router-order chain. | +20 | PERFORMANT |
| `packages/shared-0g/src/services/persistence-service.ts` | Add a `snapshotGuardianState` method that writes the full Guardian state to 0G mainnet DA once per Guardian loop cycle (not on every decision). Reads are unchanged. | +25 | PERFORMANT, MODULAR |
| `pages/api/agent/guardian-loop.ts` | After the recommendation record, fire a `snapshotGuardianState` to 0G DA. Awaited, not fire-and-forget — DA is a state checkpoint, not a receipt. | +8 | PERFORMANT |
| `contracts/AgenticID.sol` | (new) Minimal ERC-721 Guardian identity with 7857-inspired pointer semantics (not a complete ERC-7857 implementation): `mint(to, agentURI, encryptedURI)` with the URIs pointing at the agent doc + encrypted evidence bundle in 0G Storage. Ownable2Step, single contract, no on-chain AI. The actual Guardian is an off-chain service; the on-chain ID is a transferable pointer (721 transfers emit 7857-style `AgentTransferred`; `updateAgent` re-points as the bundle grows). **Done** — 16 Foundry tests pass. Deployment to 0G mainnet pending gas. | +190 | MODULAR, CLEAN |
| `scripts/DeployAgenticID.s.sol` | (new) Deploy script for `AgenticID.sol` to 0G mainnet (`--rpc-url zero_g_mainnet`). **Done.** | +30 | ORGANIZED |
| `scripts/DeployCelo.s.sol` | (new) Deploy script for `RecommendationLedger` on Celo mainnet. Mirrors `DeployArbitrum.s.sol`. | +90 | ORGANIZED |
| `scripts/deploy-all.sh` | Add `celo_mainnet` and `zero_g_mainnet` targets. | +30 | ORGANIZED |
| `packages/shared/src/services/recommendation-ledger.service.ts` (+ `pages/api/agent/zero-g-ledger.ts`) | Explorer **source verification**: `verifyLedgerTx(txHash, chainId)` answers "is this evidence link real?" from the chain's RPC (authoritative receipt) instead of the 0G explorer, which exposes no reliable public API. Exposed at `GET /api/agent/zero-g-ledger?verify=<txHash>`; 0G mainnet (16661) added to `PROOF_FEED_CHAIN_IDS` so evidence-mirror rows surface in the live proof feed with chainscan links. **Done** — 7 vitest cases. | +110 | DRY, CLEAN |
| `packages/shared/src/services/agentic-id.service.ts` | (new) Backend-only service for minting and resolving Agentic IDs. Supports manual/demo mint to satisfy the 0G Bridge Wave 3 gate. No consumer-facing flow; transfer/burn logic deferred until a B2B use case is validated. Mirrors `recommendationLedgerService` shape. 1 file, ~120 lines, 2 methods (`mintAgenticId`, `getAgenticId`). | +120 | MODULAR, DRY |
| `packages/shared/src/index.ts` | Re-export `agenticIdService`. | +1 | CLEAN |
| `pages/api/agent/agentic-id.ts` | (new) Internal GET/POST endpoint for the Agentic ID. `POST` is intended for admin/demo minting in Wave 3; no consumer UI calls it. | +50 | ORGANIZED |
| `packages/shared/src/services/__tests__/agentic-id.service.test.ts` | (new) 4 tests: mint, get by owner, agentURI resolution, 0G Storage pointer. Transfer/pause tests deferred. | +50 | MODULAR |
| `packages/shared/src/services/__tests__/recommendation-ledger.service.test.ts` | Update tests to expect chain-aware routing: savings → Celo, yield → Arbitrum, evidence → 0G. | +15 | DRY |
| `docs/architecture.md` | Update the architecture diagram to show chain-aware ledger (Celo + Arbitrum as ledgers of record, 0G as evidence layer). | +10 | CLEAN |

**Net diff:** ~620 lines, ~12 files, 1 new contract, 1 new service module, 1 new endpoint.

**Verification gate:**

- `pnpm test` passes (459 tests).
- ~~`RecommendationLedger` address on 0G mainnet (evidence anchor), Celo mainnet (savings ledger), and Arbitrum mainnet (yield ledger) are in `.env` and in the README.~~ **All three deployed** at `0x3BCf…369C`.
- ~~0G Explorer link to a real evidence anchor tx is in the README.~~ **Done** — tx `0x981086b4…` on chainscan.0g.ai
- ~~Celoscan link to a real savings ledger tx is in the README.~~ **Done** — tx `0xea1b169a…`
- ~~Arbiscan link to a real yield ledger tx is in the README.~~ **Done** — tx `0x2a034aad…`
- ~~Guardian loop records a recommendation on all three chains end-to-end.~~ **Done.** Guardian heartbeat cron runs every 2 hours, recording on Celo/Arbitrum primary + 0G evidence mirror. Guardian loop runs every 5 min for auto-execution within user permission bounds.
- **Done.** Agentic ID is deployed at `0x68156dbFFaE56e0b3417993c3465741917A33D60` and token #1 minted on 0G mainnet via the `/api/agent/agentic-id` admin endpoint; the on-chain URI points to a 0G Storage root hash (agent tx `0x349bc2d0…c3a9d`). Backend deployed to Hetzner and the endpoint is live.
- ~~Explorer source verification so proof links are backed by chain data.~~ **Done** — `verifyLedgerTx` + `?verify=` + 0G rows in the proof feed.
- Demo video updated to show the chain-aware flow.
- X post with mainnet proof.

**Submission artifact (Wave 3):** mainnet contract address + 0G Explorer link + updated demo video.

> **Agentic ID product scope (2026-09-03):** The Agentic ID is an infrastructure/0G Bridge deliverable and a future B2B trust primitive, not a consumer feature. Wave 3 closes the "minted ≥1 user" gate via an admin/demo mint. No consumer-facing mint UI is built in Wave 3 or Wave 4. Consumer surfacing is deferred until it directly supports an enterprise "verify my Guardian" workflow.

---

#### Wave 4 — Traction & user acquisition (July 25 - August 7, $10K)

**Goal:** real users, real Guardian decisions, real 0G mainnet tx volume. The Verifiable AI dashboard becomes the user-facing growth surface.

**File deltas:**

| File | Change | Lines | Principle |
|---|---|---|---|
| `components/tabs/AgentTab.tsx` (or the dashboard component) | Add a "Chain-Aware Ledger Activity" widget: live tx count per chain (Celo savings, Arbitrum yield, 0G evidence anchor), gas spent, evidence CIDs created this week, # of users with a minted Agentic ID. Reads from `/api/agent/zero-g-ledger?chainId=<0G mainnet>` and the Celo/Arbitrum ledger endpoints. | +60 | PERFORMANT, CLEAN |
| `pages/api/agent/zero-g-stats.ts` | (new) Aggregated stats endpoint: `totalRecommendations`, `totalUsers`, `totalAgenticIds`, `last7DaysActivity`. Uses the existing `recommendationLedgerService` and `agenticIdService`. | +80 | DRY, MODULAR |
| `pages/api/agent/zero-g-ledger.ts` | Add a `?stats=true` flag that returns the aggregated shape from `zero-g-stats` (or merge the endpoints via query param to keep the surface small — DRY). | +15 | DRY |
| `packages/shared/src/services/agentic-id.service.ts` | Add a `getTokenOfOwner(address)` resolver for the contract's `tokenOf` view. Transfer logic stays at the contract layer; no user-facing transfer flow. | +15 | MODULAR, CLEAN |
| `hooks/use-proactive-agent.ts` | ~~On session start, show a 1-tap "Mint your Guardian ID" CTA.~~ **Deferred** — no consumer mint flow; Agentic ID is an infrastructure/0G Bridge deliverable in Wave 4. | +0 | PREVENT BLOAT |
| `apps/web/lib/agent/advisor-core.ts` | When recommending an action, surface "This recommendation will be recorded on [Celo/Arbitrum] as Guardian #N, with evidence anchored to 0G" — a small UX hint that drives home the chain-aware verifiability story. | +10 | CLEAN |
| `lib/marketing/0g-bridge-week-N.md` | (new) Weekly traction recap. Not a code file; lives next to `docs/` as `docs/internal/0g-bridge-week-N.md`. | +60 each | ORGANIZED |

**Net diff:** ~280 lines, ~6 files, 0 new contracts, 1 new endpoint.

**Verification gate:**

- `pnpm test` passes (~430 tests).
- 50+ wallets have connected and at least 1 Guardian decision each is recorded on the chain-aware ledger (Celo for savings, Arbitrum for yield, 0G evidence anchor).
- The Verifiable AI dashboard shows live 0G Explorer links + Celoscan + Arbiscan links.
- `pages/api/agent/zero-g-stats` returns non-zero counts.

**Submission artifact (Wave 4):** traction metrics + screenshots of the dashboard.

---

#### Wave 5 — Growth & Demo Day (August 8-21, $12.5K)

**Goal:** pitch deck, growth roadmap, polished demo for Token2049 Singapore (Oct 7-8). Audit pass + gas optimization on the contracts.

**File deltas:**

| File | Change | Lines | Principle |
|---|---|---|---|
| `contracts/RecommendationLedger.sol` | Gas audit: replace `string` parameters with `bytes32` hashes where the contract never reads the string (e.g. `servingModel` is only used as a string label). If not worth the migration, document the gas profile. | +30 or +5 (comment) | PERFORMANT |
| `contracts/AgenticID.sol` | Same audit pass. | +20 or +5 | PERFORMANT |
| `docs/internal/0g-bridge-demo-day-pitch.md` | (new) Demo Day pitch script. | +200 | ORGANIZED |
| `docs/roadmap.md` | Mark the 0G Bridge track as "submitted to Demo Day." Add a "post-buildathon" section referencing 0G's Investment Committee path. | +30 | ORGANIZED |
| `README.md` | Add a "Demo Day" section linking to the pitch video, the chain-aware mainnet contracts (Celo, Arbitrum, 0G), and the explorer proof links. | +15 | CLEAN |
| `scripts/check-0g-bridge-submission.sh` | (new) Verification script that runs before each Wave submission: checks contracts are deployed, env vars are set, tests pass, demo video is linked, X post is public. Mirrors `scripts/check-env-drift.sh`. | +80 | ORGANIZED, PERFORMANT |

**Net diff:** ~360 lines, ~5 files, 0 new core services, 1 new verification script.

**Verification gate:**

- `pnpm test` passes.
- `scripts/check-0g-bridge-submission.sh` exits 0.
- Demo Day video recorded.
- Pitch deck ready.

**Submission artifact (Wave 5):** demo video + pitch deck + investment-ready metrics.

---


---

## Grant track history (moved from `roadmap.md` during doc consolidation, 2026-09-15)

### Track 1b — Celo Prezenti Grant


The Celo Prezenti Frontier Round rejected the initial application with
actionable feedback. The gaps and the fixes:

| Gap from reviewer feedback | Fix | Status |
|---|---|---|
| "Consumer app with infrastructure framing" | Reframe as intelligence protocol; ship external-agent SDK + integration guide | **Docs reframed** (product.md, README.md, architecture.md). Integration guide in `docs/integrations.md` § External Agent Integration Guide |
| "No evidence of external agents consuming the gateway" | One working external-agent example that pays x402 and consumes Mento intelligence | **Done.** External agent example verified against live gateway — receives HTTP 402 payment challenge with amount, recipient, nonce, chain ID (`examples/external-agent/consume-intelligence.js`) |
| "Verifiable stack sits off Celo / on testnet" | Deploy `RecommendationLedger` on Celo mainnet; move Self Agent ID to mainnet | **Done.** Ledger deployed (0x3BCf…369C on Celo mainnet, first rec seeded). Self Protocol mainnet verified with real passport |
| "Celo mainnet footprint is essentially a fresh ERC-8004 registration" | Add verified ledger + real Guardian tx history on Celo mainnet | **Done.** Ledger deployed + source verified on Celoscan. Guardian heartbeat cron records advisory recommendations every 2 hours (tx `0x536daf48…` and counting) |
| "No milestones, grant amount, or team section" | Write `docs/grant-proposal.md` with named team, milestones, amount, sustainability | Planned |

The Celo grant and the 0G buildathon share the same codebase and
architecture. Celo mainnet gets the savings ledger of record; 0G
mainnet gets the evidence anchor. No code fork needed.


### Track 1c — Arbitrum Open House London (July 10-12, 2026)


Accepted to the Arbitrum Open House — a 3-day in-person builder event
with $300K in prizes, including a separately-evaluated **AI & Agentic
Track**. The Guardian's autonomous yield execution on Arbitrum is the
exact thesis this track funds.

**Arbitrum-specific value prop:** DiversiFi's Guardian is an autonomous
AI agent that executes verifiable yield strategies on Arbitrum — routing
stablecoin savings into RWA-backed yield (PAXG, USDY, SYRUPUSDC) with
on-chain proof of every decision. The `RecommendationLedger` on
Arbitrum makes every agent action auditable, and 0G anchoring makes the
reasoning tamper-proof. Arbitrum's EIP-7702 capability is the path to
true on-chain ERC-7710 permission enforcement for yield actions.

**What to ship during the 3 days:**
1. ~~Promote the Arbitrum ledger from Sepolia to mainnet~~ **Done** — `0x3BCf…369C` on Arbitrum mainnet, first rec seeded (tx `0x2a034aad…`)
2. ~~Wire chain-aware routing in `recommendation-ledger.service.ts`~~ **Done** — `getLedgerChainForAction()` routes yield tokens to Arbitrum mainnet automatically
3. ~~External agent example executing a yield action on Arbitrum mainnet~~ **Done** — `examples/external-agent/consume-intelligence.js` verified against live gateway (HTTP 402 payment challenge received)

**Prep priority (before July 10):** ~~Deploy + verify RecommendationLedger on Arbitrum mainnet~~ **Deployed + source verified on Arbiscan.** ~~Run the external agent example end-to-end against the live gateway~~ **Done.** Guardian heartbeat cron now records on all 3 chains every 30 min.


### Track 1d — Enterprise Tier (B2B licensing, 2026)


The verifiable-intelligence gateway is licensable as a B2B product, not just
a retail feature. Two additive capabilities were added (the public x402 flow
is unchanged):

- **API-key auth** (`pages/api/agent/x402-gateway.ts` +
  `packages/shared/src/services/enterprise-auth.service.ts`): licensed
  consumers authenticate with an `x-api-key` header instead of per-request
  x402 USDC settlement. Keys are configured via `ENTERPRISE_API_KEYS` (JSON
  array of `{ key, tenantId, tier, rateLimit, quotaUsd, audit }`). Enterprise
  requests skip the 402 challenge and Arc on-chain settlement but are still
  attributed to the tenant for audit.
- **Audit export** (`pages/api/agent/enterprise/audit.ts` +
  `lib/audit-index.ts`): `GET /api/agent/enterprise/audit` returns a tenant's
  verifiable recommendation history (chain-aware `RecommendationLedger`
  entries + 0G evidence bundles) as JSON or CSV. A wallet-scoped variant reads
  the ledger directly for any address. Off-chain tenant attribution lives in
  `models/TenantRecommendation.ts` (Mongo) — the on-chain ledger records
  `user` as a wallet, never a tenant.

**Status:** implemented; `pnpm build` + `pnpm test` green. **Remaining
hardening (pre-mainnet):** ~~Redis/Mongo-backed rate-limit/credit store~~
**Done** — pluggable `ClientStateStore` (in-memory default, MongoDB via
`CLIENT_STATE_STORE=mongo`, fire-and-forget persistence). ~~0G-anchoring the
gateway's premium responses~~ **Done** — paid gateway intelligence is now
anchored to 0G with CIDs surfaced in `_billing.evidenceCids` and the enterprise
audit record. ~~mainnet ledger/env flip~~ **Staged / Arbitrum-ready** — the x402
settlement code is fully env-gated via `SETTLEMENT_NETWORK` (rail) +
`SETTLEMENT_ENV` (testnet/mainnet), and the 402 challenge, payment verification,
and metrics explorer all follow the active rail dynamically. The moment a
verified mainnet USDC contract is available, the flip is a config-only change.
**Blocker resolved for Arbitrum:** The settlement code now supports an
`ARBITRUM` rail (`SETTLEMENT_NETWORK=ARBITRUM`) with a verified, live,
Circle-issued USDC contract on chainId 42161. For the Arbitrum Open House demo,
set `SETTLEMENT_ENV=mainnet`, fund the agent wallet with Arbitrum USDC, and x402
payments settle on Arbitrum mainnet. **Historical note:** Arc mainnet is live and integrated as of 2026-09-24 (`9987ff7c`); production activation remains unconfirmed. 0G mainnet still lacks a verified USDC contract.
The chain-aware `RecommendationLedger` (Celo/Arbitrum/0G mainnet at
`0x3BCf…369C`) and 0G evidence anchoring are already live and provide the
mainnet proof surface for demos.

### Track 1e — Qwen Cloud Hackathon (Track 1: MemoryAgent, July 2026)


The Qwen Cloud Global AI Hackathon Track 1 (MemoryAgent) requires building an
agent with persistent memory that autonomously accumulates experience, remembers
user preferences, and makes increasingly accurate decisions across multi-turn,
cross-session interactions. Projects must use Qwen Cloud API and be deployed on
Alibaba Cloud infrastructure.

**Implementation (shipped 2026-07-19):**

- **DashScope (Alibaba Cloud Bailian) provider** (`packages/shared/src/services/ai/providers/dashscope-provider.ts`):
  Direct Qwen Cloud integration via the OpenAI-compatible DashScope endpoint.
  Registered as a first-class provider but excluded from the default chat
  fallback chain — only reachable via `preferredProvider: 'dashscope'` for
  memory consolidation. Inert when `DASHSCOPE_API_KEY` is unset.

- **Automatic forgetting** (decay + sweep in `cognee-memory-service.ts`):
  Memories older than TTL (30 days) have their recall score penalized
  proportional to age (soft forgetting). At 2×TTL, `sweepStaleMemories`
  evicts them (hard forgetting). This keeps the recall set focused on what's
  current.

- **Memory consolidation service** (`memory-consolidation-service.ts`):
  Compresses raw interaction memories into 3-7 distilled profile statements
  using Qwen's long-context models. The profile is stored as a high-priority
  memory and the absorbed raw memories are evicted. Three-tier backend
  selection: (1) Alibaba Cloud FC delegation, (2) Tablestore local, (3) Cognee.

- **Tablestore Agent Memory adapter** (`tablestore-memory-service.ts`):
  Alibaba Cloud Tablestore-native memory store using the Memory Storage HTTP
  API (`searchMemories`, `addMemories`, `deleteMemory`). Provides vector
  search, automatic long-term memory extraction, and short-term/long-term
  separation. Inert when `TABLESTORE_ENDPOINT` is unset.

- **Function Compute deployment** (`ops/alibaba-cloud/fc-memory-consolidation/`):
  Alibaba Cloud deployment proof — a Node.js 18 FC handler that uses
  Function Compute + Tablestore + DashScope. Deployable via Serverless Devs
  (`s deploy`). The Guardian cron delegates consolidation to this endpoint
  when `ALIBABA_CLOUD_FC_ENDPOINT` is set.

- **Measurement harness** (`scripts/memory-eval.ts`):
  Memory-on vs memory-off evaluation showing +38% improvement with Qwen
  memory consolidation.

- **Demo video**: 90-second promotional video showcasing the MemoryAgent.

**Architecture diagram**: `docs/architecture-diagram.png`
**Deployment proof**: `docs/ops.md`
**880 tests passing.**

### Track 2 — Product Quality Plan (14-day plan; shipped/superseded)


Bring DiversiFi from 7.0 → 9.0 across Product Design, UI/UX,
Cogency, Performance, and System Architecture. Based on a
comprehensive review that identified structural gaps (prop drilling,
monolithic shared package, no accessibility, unconditional heavy
component hydration, suppressed type errors).

All tasks are ordered by risk-adjusted impact. Things that require
architectural upheaval with uncertain ROI (package split, Turbopack
migration, API versioning, CSS design tokens) are explicitly deferred.

#### Task 1 — Remove `ignoreBuildErrors` + Fix Types (Days 1-2)

**Why:** Masks real bugs. `typescript: { ignoreBuildErrors: true }` in `next.config.js` means every PR could ship type errors. A 9/10 system cannot suppress type checking.

**File:** `next.config.js`

```diff
- typescript: { ignoreBuildErrors: true },
```

**Then:** `npx tsc --noEmit` and fix every error. Unknown cascades from `any`-typed escape hatches in the shared package may surface. Budget a full day for cleanup.

**Add to build script:**
```json
"build": "npx tsc --noEmit && next build"
```

**Verification:** `pnpm build` fails on type errors. CI gates on this.

#### Task 2 — Create `useAppShell()` Hook (Day 3)

**Why:** `pages/index.tsx` passes 27 props through `<AppShell>`. This couples every tab component to the page orchestrator and makes independent testing impossible. Single largest code smell in the app.

**Create:** `hooks/use-app-shell.ts` — aggregates navigation, wallet, advisor, region, inflation, currency performance, protection profile, streak rewards, multichain balances, and tutorial state from their respective contexts/hooks.

**Modify:** `components/app/AppShell.tsx` — remove all props from the interface, call `useAppShell()` internally.

**Modify:** `pages/index.tsx` — replace 27-line prop spread with `<AppShell />`. Keep the onboarding gate logic and confetti effects at the page level (they belong there).

**Verification:** Every tab renders identically. Wallet connect, region switch, advisor FAB, voice intent — all unchanged.

#### Task 3 — Split AppShell Into 3 Files (Days 3-4)

**Why:** `AppShell.tsx` is 326 lines doing tab routing, animation orchestration, pull-to-refresh, floating controls, tour triggers, wallet tutorial, voice, and tab content. Each concern should be its own file.

| New file | ~Lines | Responsibility |
|---|---|---|
| `components/app/TabContentRouter.tsx` | 60 | Maps `activeTab` → component. Owns `AnimatePresence` + `TabPane` transitions. |
| `components/app/FloatingControls.tsx` | 50 | Advisor FAB (with unread badge), GuardianStreakWidget (dynamic), GuidedTour (dynamic), TourTrigger (dynamic). |
| `components/app/AppShell.tsx` | 100 | Layout: AppHeader + TabNavigation + `<TabContentRouter>` + PullToRefresh + `<FloatingControls>` + WalletTutorial. |

**Verification:** Tab switching, pull-to-refresh, advisor FAB, streak widget, tour — all identical behavior.

#### Task 4 — Lazy-Load AIChat + Heavy Agent Components (Day 5)

**Why:** `AIChat` mounts unconditionally in `_app.tsx`. Users who never open the chat still download its JS. Same for `VerifiableAIDashboard`, `BacktestPanel`, `IntelligenceHistory`, `ResearchReceipt` in the Agent tab.

**Files:**

| File | Change |
|---|---|
| `pages/_app.tsx` | Wrap `<AIChat>` in `dynamic(() => import('@/components/agent/AIChat'), { ssr: false })` |
| `components/tabs/AgentTab.tsx` | Wrap heavy sub-components in `dynamic()` imports with skeleton loaders |
| `components/app/FloatingControls.tsx` | GuardianStreakWidget, GuidedTour, TourTrigger already dynamic — verify |

**Verification:** Lighthouse TTI before/after. Expected: 15-20% improvement on 3G throttling.

#### Task 5 — Bundle Analysis → Fix Top Offenders (Days 5-6)

**Why:** Wagmi + Viem + Privy + Framer Motion + LiFi SDK + Google AI + OpenAI all ship in the main bundle. No visibility into what costs the user load time.

**Add bundle analyzer:**
```bash
pnpm add -D @next/bundle-analyzer
```

**Modify** `next.config.js`:
```js
const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: process.env.ANALYZE === 'true',
});
module.exports = withBundleAnalyzer(nextConfig);
```

**Expected offenders and fixes:**

| Offender | Fix |
|---|---|
| `@lifi/sdk` (~200KB+) | Verify it's only imported in `ExchangeTab` (already `dynamic()`) — confirm it's not leaking via shared package barrel export |
| `wagmi` + `viem` chain configs | Enable `lazy: true` in Wagmi client config. Load chain configs only for connected chains. |
| `framer-motion` | Verify named imports tree-shake correctly. Switch from default to named if needed. |

**Hard budget:** First Load JS < 300KB gzipped. Enforce in CI.

**Verification:** `ANALYZE=true pnpm build` — treemap confirms no single chunk > 100KB after gzip.

#### Task 6 — Accessibility Pass (Day 7)

**Why:** One `aria-label` in 33K+ lines. This is a legal risk and a usability blocker. A 9/10 app must be screen-reader navigable.

| Component | Changes |
|---|---|
| `components/ui/TabNavigation.tsx` | `role="tablist"`, `role="tab"`, `aria-selected`, keyboard navigation (ArrowLeft/Right), focus management |
| `components/onboarding/StrategyModal.tsx` | `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, focus trap, Escape to close |
| `components/agent/AIChat.tsx` | `aria-label` on input, `role="log"` on message list for live-region announcements |
| All interactive elements | `<div onClick>` → `<button>` with `type`. Icon-only buttons get `aria-label`. |

**Verification:** Lighthouse Accessibility score ≥ 90. `axe-core` in CI.

#### Task 7 — Guardian Progressive Disclosure Wizard (Days 8-9)

**Why:** The Guardian requires understanding 4 nested concepts simultaneously (what it is, ERC-7715 permissions, autonomous vs. manual actions, x402 funding). Currently these are dumped on the user all at once. This is the single highest-leverage UX change in the plan.

**Create:** `components/agent/GuardianOnboardingWizard.tsx`

4-step card sequence, one at a time:

| Step | Content | Max words |
|---|---|---|
| 1 | "Meet your Guardian" — illustration + "Your Guardian monitors markets 24/7 and suggests moves to protect your savings from inflation." | 40 |
| 2 | "What it can do automatically" — "It can rebalance your stablecoins across stronger economies when inflation shifts. You approve once, it handles the rest." | 40 |
| 3 | "What you control" — "You set a daily limit and choose which tokens it can use. You can pause or stop it anytime." | 40 |
| 4 | "Ready?" — "Enable Protection" button. Shows daily limit, token list, 7-day expiry. One tap. | 30 |

**Modify:** `components/tabs/AgentTab.tsx` — if user has no active Guardian permission, show wizard as primary card instead of full dashboard.

**Modify:** `hooks/use-agent-config.ts` — add `needsGuardianOnboarding: boolean` to return value.

**Verification:** User test with 3 non-crypto people. Pass = they can explain what the Guardian does after the wizard.

#### Task 8 — Error + Empty States for All Tabs (Days 10-11)

**Why:** Blank screens on error or first visit destroy user confidence. Every data-dependent surface needs a graceful degraded state.

**Create:**
- `components/ui/ErrorState.tsx` — illustration, message, retry button
- `components/ui/EmptyState.tsx` — illustration, description, one clear action button

**Wire into every tab:**

| Tab | Empty state | Error state |
|---|---|---|
| Overview | "Connect your wallet to see your portfolio" (verify existing `NotConnectedState` works) | "Couldn't load portfolio. [Retry]" |
| Protection | "You haven't set up a protection plan yet. [Create one]" | "Couldn't load protection data. [Retry]" |
| Exchange | N/A (swap form always visible) | Wrap in ErrorBoundary |
| Agent | "Your Guardian hasn't analyzed your portfolio yet. [Run first analysis]" — superseded by wizard if applicable | "Analysis failed. [Retry]" |
| Info | "No data available for your region yet." | "Couldn't load data. [Retry]" |

**Verification:** Disconnect wallet → each tab shows empty state. Break an API endpoint → each tab shows error state with working retry.

#### Task 9 — Dead Code Sweep (Day 12)

**Files to delete:**
- `packages/shared/src/services/wallet-service.ts.bak` — backup file in source tree

**Run dead code detection:**
```bash
npx knip   # Detect unused exports, files, dependencies
```

Remove everything flagged. Verify `pnpm build && pnpm test && pnpm lint` after removal.

#### Days 13-14 — Spillover Buffer + Final Audit

Reserve 2 days for:
- Task overruns from any of the 9 tasks above
- Final integration testing across all tabs and wallet flows
- Verification checklist:
  ```bash
  pnpm build          # Clean build
  pnpm test           # All tests pass
  pnpm lint           # Zero warnings
  npx tsc --noEmit    # Zero errors
  ```
- Lighthouse scores: Performance ≥ 80, Accessibility ≥ 90
- Manual walkthrough: onboarding → wallet connect → tab navigation → swap → Guardian activation


**Close-out (verified 2026-09-15):** Task 1 (`ignoreBuildErrors` removed — `tsc --noEmit` is clean), Task 2 (`use-app-shell.ts` exists), Task 3 (`TabContentRouter`/`FloatingControls` split), Task 4 (AIChat + ProactiveAgentRunner are `dynamic()` in `_app.tsx`), Task 5 (`@next/bundle-analyzer` wired, first-load 4.24→0.90 MB gz), Task 6 (tablist roles/aria present — full axe pass unverified), Task 7 (wizard shipped then **superseded** by the instrument layout — deleted in Wave 1 of the UX consolidation), Task 8 (`ErrorState`/`EmptyState` exist), Task 9 (`.bak` file gone). The plan's remaining value was absorbed by the UX consolidation waves above.

### Track 3 — Product Reframe: Risk-Aware, Values-Driven Treasury (2026-07-09)


The product was reframed from "AI intelligence marketplace" to "risk-aware,
values-driven treasury management." The insight: nobody wakes up wanting
premium macro research; they wake up wanting to know their savings won't
evaporate because of an election, a rate decision, or a currency crisis.
The Kenyan business example crystallized this: a business saving in KES vs
USD around an election would have maintained significantly more purchasing
power, but the headaches of doing it meant they just kept everything in KES.

**Core principle:** The risk data is neutral. The response is philosophy-driven.
DiversiFi shows users their currency risk, then lets them choose a
culturally-aligned protection philosophy — never prescribing "move to USD."

#### What shipped

| Change | Files | Principle |
|---|---|---|
| Curated multi-benchmark depreciation dataset (20 currencies vs USD/EUR/gold, 1yr/3yr/5yr, risk events) | `constants/currency-risk.ts` (new) | DRY, MODULAR |
| Consolidated non-prescriptive currency risk hook | `hooks/use-currency-risk.ts` (new) | DRY, CLEAN |
| Surface ISO2 country code from IP geolocation | `hooks/use-user-region.ts` (enhanced) | ENHANCEMENT FIRST |
| 3-phase onboarding: detect country → show risk → choose philosophy | `components/onboarding/screens/WelcomeScreen.tsx` (enhanced) | ENHANCEMENT FIRST |
| Philosophy-aware counterfactual calculator with archetype gallery | `components/tabs/overview/NotConnectedState.tsx` (enhanced) | ENHANCEMENT FIRST |
| Philosophy-aware protection scorecard (adapts to chosen archetype) | `components/tabs/overview/ProtectionScorecard.tsx` (new) | ENHANCEMENT FIRST |
| Add scorecard section to home page decision logic | `hooks/use-home-sections.ts` (enhanced) | ENHANCEMENT FIRST |
| Reorder tabs to lead with Shield, relabel Protect → Shield | `constants/tabs.ts`, `TabNavigation.tsx`, `TabContentRouter.tsx`, `NavigationContext.tsx` | CONSOLIDATION |
| Neutral "understand, choose, act" copy across key screens | `pages/index.tsx`, `use-cold-start.ts`, `ConnectedOverview.tsx` | CLEAN |

#### Why the cultural archetype system is the differentiator

The app has 8 cultural protection philosophies (Africapitalism, Buen Vivir,
Pan-Caribbean, Confucian, Gotong Royong, Islamic Finance, Global
Diversification, Custom) with deep strategy configs, AI prompts, visual
ambient effects, and scoring weights. The reframe connects the currency risk
data to this existing archetype system: the user's specific currency risk
becomes the *reason* to engage with the archetype system, and the archetype
system becomes the *values-driven response* to that risk. This makes DiversiFi
impossible to replicate with a generic stablecoin app.

#### What was deliberately NOT done
- No new live FX API (curated dataset for the "aha"; existing Frankfurter for live monitoring)
- No prescriptive USD framing anywhere
- No filtering of archetypes (show all, let user self-select)
- No new tabs (reordered existing 5)

#### Post-launch fix: counterfactual math + benchmark currency risk (2026-07-09)

Two fixes shipped after initial deploy:

1. **Counterfactual math bug**: `calculatePreservedValue` was returning `unhedgedAmount * depreciationRate` (what the 80% still lost), but the UI said "you would have preserved $X." Fixed to `shieldAmount * depreciationRate` (what the shielded 20% avoided losing). The counterfactual now uses gold (XAU) as the universal hedge benchmark instead of summing across all three.

2. **Benchmark currency risk**: The initial implementation treated USD/EUR/GBP as "safe" benchmarks with no risk, skipping the risk phase entirely for US/EU visitors. This was a Western-centric normative judgment that contradicts the app's ethos. Added benchmark currency entries (USD, EUR, GBP) to the dataset with their vsXAU depreciation (gold gained against all of them), inflation, and political risk events (US debt ceiling, UK mini-budget crisis, EU energy crisis). Every visitor now gets the "aha" risk moment, including US/EU judges and diaspora communities. Risk is contextual: for a Kenyan business it's KES depreciation; for a US investor it's gold outperformance and political instability; for an African diaspora member in New York it's both.

#### Why "risk is universal" is the right framing

The assumption that "USD = safe, everything else = risky" is itself a normative judgment. A US investor worried about political instability, a Muslim in London seeking Sharia-compliant holdings, or a Kenyan-American whose family's savings are in KES — all of them have risk, and all of them can find a philosophy that matches their values. Gold (XAU) works as the universal benchmark because it has outperformed every currency, including USD. The philosophy system then provides the values-driven response: Africapitalism for diaspora wealth retention, Islamic Finance for Sharia compliance, Pan-Caribbean for imported-inflation hedging.

### Track 4 — North Star: SME FX Working Capital & Retail→Business Funnel (2026-07-11)


A real user conversation — a Ghanaian importer buying in USD (China, US,
UK) and selling in cedis — surfaced the persona the Track 3 reframe was
always pointing at, one step further: **the trader whose "savings" are
cyclical working capital**, exposed to cedi slippage in the 2–8 week
window between local sales and the next supplier payment. Their three
pains (volatility, cognitive burden, inability to quantify) map directly
onto shipped surfaces (currency-risk dataset, autonomous Guardian,
verifiable ledger). **The problem is universal** — any business with a
currency mismatch between revenue and costs faces the same risk (UK
exporters, US retailers sourcing from EUR, Brazilian traders, Philippine
BPOs). Ghana is the wedge; the market is global. See
[`strategy.md`](../archive/strategy-2026-07.md) for the full universal framing.

**Current state (2026-07-13):** Guardian product consolidation (single identity, non-modal proactive updates, shared recommendation contract) shipped alongside the first SME FX vertical slice and a trust pass:

- **Money purpose** in onboarding (`everyday_buffer` / `long_term_savings` / `upcoming_payment`) — separate from philosophy
- **In-app payment-cycle report** on Shield/Home (`PaymentCycleReport`, `POST /api/agent/fx-cycle-report`) — current-rate + historical stress, USD-only, not a fabricated future quote
- **Mongo `PurchaseCycle` model** + wallet-signed `GET/POST /api/agent/business/cycles` (`lib/wallet-auth.ts`); `payment_due` until user confirms outcome with achieved amount/rate/fees
- **Cycle-aware proposals** via client proactive agent + inline `runCycleMonitor()` in guardian-loop cron
- **Bounded `recommendationQueue`** on GuardianState so cycle/yield/macro writers cannot overwrite each other
- **Review ≠ execute** — Review opens the swap quote path; Open review renders the structured Guardian contract
- **Markdown/CSV export** via shared `fx-drag-report-renderer.ts`
- **Fail-closed `CYCLE_PROTECTION` auto-execution** (2026-07-14) — Celo-only, verified Mento funding rail (KES/COP/PHP/BRL → cUSD), per-cycle atomic idempotency, second-stage opt-in consent (`Permission.autoExecuteCycleProtection`); unsupported currencies stay advisory-only

Still planned: Importer `FinancialStrategy` archetype, graduation funnel (Phase 4).

The concierge FX drag report (`scripts/fx-drag-report.ts`) still validates math with real trader data; it now delegates rendering to shared. Full phased plan:
in [`docs/strategy.md`](../archive/strategy-2026-07.md).

**Market:** China–Africa trade $348B (2025, +20% YoY); SSA stablecoin
volume $50B in Q1 2026 (+340% YoY, large B2B share); ~$5B/yr lost to
currency conversion (AfCFTA). The rails war (Waza, Juicyway, Cedar Money,
Verto, Yellow Card, Visa pilots) is crowded — **nobody offers the FX risk
quantification / automated protection layer.** That layer is DiversiFi's
lane: not another rail, the driver on top of the rails.

**Funnel model (retail and enterprise serve one vision):**

| Stage | Role | Surface |
|---|---|---|
| Retail | Trust — entrepreneur tries Guardian with personal savings, sees risk quantified | Existing Guardian app |
| Business | Revenue — same person graduates working capital | Importer/Trader archetype (cycle-aware) + per-cycle FX drag report |
| Protocol | Scale — rails players embed the intelligence | Track 1d enterprise gateway ("treasury autopilot") |

**Sequencing (gated):** See `docs/strategy.md` for the full phased plan. Summary: 1) concierge validation *(shipped)*; 2) Importer archetype as `FinancialStrategy` *(planned)*; 3) self-serve per-cycle FX drag report in the app *(shipped 2026-07-13)*; 4) cycle-aware Guardian proposals + fail-closed auto-execution as payment dates approach *(shipped 2026-07-14 — monitoring opt-in + cron tick + Celo-only verified-rail execution with consent + idempotency)*; 5) GHS ramp via partner; 6) rails design partner; 7) split only when demand forces it.

**Regulatory note:** Ghana's VASP Act 1154 (signed 2025-12-29, BoG
licensing from Q1 2026) + BoG anti-dollarization posture make the
non-prescriptive philosophy framing regulatory protection, not just brand
ethos. Position as intelligence/software; licensed partners hold custody
and conversion.

Full strategy, market data with sources, competitive table, archetype
design, honesty guardrails, and risks: [`strategy.md`](../archive/strategy-2026-07.md).

### Yield Engine Strategy (Arbitrum) — strategy + shipped detail (2026-07-11/12)


*Date: 2026-07-11 · Status: strategy (decide before building)*

#### Where the Arbitrum leg is today

Arbitrum is DiversiFi's "yield + execution" home, but the yield menu is **thin
and hardcoded**: USDY, PAXG, SYRUPUSDC, plus Hyperliquid perps. The Guardian
"rotates into our few RWA tokens" rather than finding the best risk-adjusted
yield across the Arbitrum DeFi universe. That's the gap.

#### The reframe: from a fixed menu to a best-yield engine

Turn the Arbitrum leg into a **dynamic best-yield engine** — the Guardian finds
the best risk-adjusted yield for each user's holdings across the whole Arbitrum
DeFi universe, executes across venues, and offers premium insured options. The
providers map cleanly onto that:

| Provider | Role in the story | Free? | Priority |
|---|---|---|---|
| **vaults.fyi** ★ | **Yield intelligence** — 1,000+ curated, risk-rated vaults + per-wallet best-deposit recommendations + idle-asset detection | Paid ($0.002–$0.30/call); raw APY partly free via DefiLlama | **High** |
| **GMX** | New yield **venue** (GM/GLV pools, LPs earn 63% of fees) on Arbitrum + free API/SDK | Free data | Medium |
| **Robinhood Chain / Earn** | Premium **yield source**: 7% APY on USDG via Morpho, Lloyd's-insured, non-custodial (Arbitrum Orbit L2) | Product, not API | Medium-High (evaluate) |
| **Alchemy** | Infra reliability — better RPC + token-balance API (could replace the ethers multicall in first-load) | Free tier | Medium |
| **ZeroDev** | Account-abstraction alternative (smart accounts/paymaster) — relates to the Circle/Privy/Safe layer, not yield | Free tier | Low (wallet track) |
| **Dune** | Onchain analytics/dashboards — differentiated metrics, tangential to yield | Paid/free tier | Low |
| **Fhenix** | FHE confidential compute — private balances, long-term/tangential | — | Low |

#### ★ vaults.fyi — the linchpin (and first real resale candidate)

It's the first marketplace service that is **differentiated, on-thesis, AND
reselleable**:

- **Differentiated:** we have raw APY/TVL free (DefiLlama), but NOT curated risk
  ratings, per-wallet best-deposit recommendations, or idle-asset detection.
  Passes the free-first gate for the *recommendation* layer.
- **On-thesis:** transforms the Guardian from "our 3 RWA tokens" to "the best
  risk-adjusted yield across 1,000+ vaults (Aave, Morpho, Pendle, Euler, Yearn…)
  on Arbitrum."
- **Reselleable:** per-wallet "best-deposit-options" is $0.2020 wholesale — a
  natural **"find my best yield" premium** to charge users (marked up), while
  cheap list endpoints ($0.002) and free DefiLlama cover the commodity data.
  Added to the catalog as `vaultsfyi-best-deposit`.

**Free-first discipline still applies:** use DefiLlama (free) for raw APY/TVL;
pay vaults.fyi only for the differentiated per-wallet recommendation + risk
ratings, and resell *that*.

#### Robinhood Earn — worth a serious look for a savings app

7% insured stablecoin yield (USDG via Morpho, Lloyd's of London cover,
non-custodial) is directly on DiversiFi's savings thesis — a premium, insured
yield destination for EM savers, on an Arbitrum Orbit L2. Diligence needed:
regulatory posture (high-yield lending scrutiny), USDG availability in target
markets, and bridging. But it's the strongest "premium safe yield" option seen.

#### Recommended sequence

1. **vaults.fyi integration** (the linchpin): wire the yield-recommendation layer
   into the Guardian — DefiLlama for raw data (free), vaults.fyi for per-wallet
   recommendations (paid, resold as a premium). Biggest yield-story upgrade.
2. **GMX** as an added execution venue (free data + GM pools) in the swap
   orchestrator — extends the existing strategy pattern.
3. **Robinhood Earn** diligence — evaluate as a premium insured yield
   destination; product/compliance decision before integration.
4. **Alchemy** infra swap — reliability + a token-balance API that could retire
   the ethers multicall (also a bundle win). Separate infra track.
5. **ZeroDev / Dune / Fhenix** — park; revisit ZeroDev with the wallet/AA track,
   Dune/Fhenix when a specific need appears.

#### GMX venue — status (2026-07-11)

Confirmed vaults.fyi does NOT cover GMX (it has Aave/Morpho/Euler/Sky… not GMX),
so GMX is a genuinely non-duplicative venue. Split into read (safe) and execution
(risky):

- **✅ Read side shipped** — `gmx-gm.service.ts` surfaces GM markets + APY from the
  FREE public GMX API (`arbitrum-api.gmxinfra.io/markets/info` + `/apy`; no key,
  no SDK, no RPC). Wired into the yield advisor as a free venue (top stable-side
  GM pools). Verified endpoints return live per-market APY (~10%). 3 tests.
- **🧪 Execution side — builder + testnet harness shipped; NOT mainnet-enabled.**
  - `swap/gmx/gmx-deposit-builder.ts` — pure builder for the atomic
    `ExchangeRouter.multicall([sendWnt, sendTokens…, createDeposit])`. Verified by
    encode→decode round-trip (5 tests). Addresses are inputs, never hardcoded
    (GMX redeploys the router).
  - `scripts/gmx-testnet-deposit.ts` — runnable **Arbitrum Sepolia** harness:
    approve USDC → submit the deposit multicall → poll the GM balance until the
    keeper mints. Proves the full round-trip.
  - **Testnet validation run (2026-07-11) — 3 real bugs caught, 1 open.** Ran the
    harness against a funded Arbitrum Sepolia wallet. Verified on-chain: the
    canonical Sepolia addresses (search results had the MAINNET ExchangeRouter —
    pulled the real ones from the gmx-synthetics deploy repo:
    ExchangeRouter `0xEd50B2A1…`, Router `0x72F13a44…`, DepositVault `0x809Ea82C…`,
    Reader `0x4750376b…`, DataStore `0xCF4c2C4c…`), and read the live markets via
    the Reader (market `0xb6fC4C9e…` = WETH/USDC, short = USDC.SG `0x3253a335…`).
    Fixes found by running it:
    1. **Approval must target the base `Router`, not the ExchangeRouter** —
       otherwise "transfer amount exceeds allowance".
    2. **Set an explicit `gasLimit`** — GMX's payable multicall reverts under
       `eth_estimateGas` even when a raw `eth_call` succeeds.
    3. Execution fee raised (0.001 → 0.01 ETH); still not the blocker.
    4. **ROOT CAUSE of the empty revert: stale `CreateDepositParams` struct.**
       GMX now nests the addresses in a `CreateDepositParamsAddresses` sub-struct
       and adds a reserved `dataList` (bytes32[]). The old flat struct mis-encodes
       → the contract reverts with EMPTY data. Fixed the builder to the current
       struct (from GMX's own `gmx-io/gmx-ai` liquidity reference).
  - **✅ Testnet gate passed (2026-07-11):** Arbitrum Sepolia round-trip —
    5 USDC → +6.327 GM (tx `0xf5d8f3fd…`).
  - **✅ MAINNET validated (2026-07-12):** real deposit on Arbitrum One via the
    exact production helpers — blue-chip ETH/USD [ETH-USDC] pool (17.55%),
    dynamic exec fee, GM-price slippage floor (min 3.02, minted 3.19), 5 USDC →
    +3.193 GM (tx `0x9004d233ed7091717d169238eef7fd8d382ed68390a79d471dc12f5d0a446f07`).
  - **Pre-flight fixes before go-live:** (1) blue-chip-only market filter — the
    strategy had been picking the highest-APY pool (a 92% memecoin); (2) wired a
    deposit trigger (BestYieldCard → useSwap → orchestrator); (3) flag moved to
    `NEXT_PUBLIC_GMX_GM_DEPOSIT_ENABLED` (orchestrator is client-side); (4) explicit
    legacy gasPrice ×1.5 (ethers pads Arbitrum maxFeePerGas ~75× → over-reserves).
  - **✅ LIVE (2026-07-12):** `NEXT_PUBLIC_GMX_GM_DEPOSIT_ENABLED=true` set in
    Vercel; the client rebuild bakes the flag in. Users can now deposit USDC into
    the blue-chip GM pool via the Deposit control on the GMX card in the
    Protection tab — routed through the mainnet-validated `GmxGmDepositStrategy`.
  - **After validation:** wrap the builder in a `GmxGmDepositStrategy`
    (swap orchestrator) behind a mainnet config flag. Do NOT enable mainnet until
    the testnet round-trip passes. Full `@gmx-io/sdk` (15MB, server-only) can
    replace the hand-rolled path later if we want its pricing helpers.

#### Cost discipline — engagement-gated paid insights (2026-07-11)

Paid insights (vaults.fyi ~$0.20/call) are gated by `insight-tier.ts` so we
only spend on committed users, and it doubles as a value ladder:

| Tier | Unlocks (savings OR streak) | Paid insights/day |
|---|---|---|
| **Free** (everyone) | — | 0 — free data only (DefiLlama, GMX read, LI.FI, TinyFish) |
| **Saver** | ≥ $100 saved OR ≥ 7-day streak | 3 |
| **Committed** | ≥ $1,000 saved OR ≥ 30-day streak | 10 |

- **Default-DENY:** with no engagement context the tier resolves to `free`, so
  the paid vaults.fyi call is skipped unless the caller proves eligibility. We
  never pay for the unengaged.
- **Caching:** vaults.fyi results cache `stable` (long TTL) — best-yield doesn't
  move minute-to-minute and each miss costs ~$0.20, so we cache hard.
- **Accessibility preserved:** everyone gets the free data + yields; only the
  *personalized* paid layer is gated — and it's earnable by saving OR by using
  the app, which is on-mission for a savings product.

Wiring note: `getYieldRecommendations` takes an `engagement` arg
({ savedUsd, streakDays, paidInsightsUsedToday }); the caller supplies these
from the portfolio balance + streak store + the daily paid-call counter.

#### Open questions

- Payment auth for vaults.fyi x402 calls (operator wallet vs existing rail).
- Do we resell the recommendation per-call, or bundle into a tier?
- Robinhood Earn: regulatory + USDG-in-EM diligence before any wiring.

### 0G Bridge Plan — planning artifacts (pre-wave audit, risk register, close-out)

#### 1. Principle alignment (the filter for every file we touch)

The Core Principles are not aspirational here; they are the buildathon's grading rubric in disguise. Wave 3 explicitly weights "Technical Quality" at 30% and judges "0G Mainnet Integration Depth" at 50% — both are won or lost on how disciplined we are about the principles. This section is the contract for every change below.

| Principle | What it means in the 0G Bridge context | What we will NOT do |
|---|---|---|
| **ENHANCEMENT FIRST** | Every 0G capability extends a service that already exists. New 0G surfaces live in the same module as the existing surface they mirror. | Create a new `@diversifi/shared-0g-bridge` package, a parallel `ZeroGBridgeProvider`, a new decorator alongside `ZeroGAnchoringDecorator`. |
| **CONSOLIDATION** | When 0G promotion makes something redundant (e.g. an Arbitrum-canonical ledger becomes 0G-canonical), the loser is **deleted**, not deprecated with `// TODO`. | Leave `mirrorRecommendationToZeroG` as a fallback if 0G is canonical. Keep Arbitrum-only env vars alive with a warning. |
| **PREVENT BLOAT** | The pre-Wave-1 audit (section 3) is mandatory. Net diff for Wave 1 should be a docs PR + a config PR. Wave 2-3 net diffs are 1 contract + 1 service method + N tests, no more. | Add a 0G Pay "shim" service before 0G Pay is actually used. Add an Agentic ID contract before the user-facing feature exists. |
| **DRY** | The `LEDGER_REGISTRY` in `recommendation-ledger.service.ts` and the `NETWORK_CONFIGS` map in `settlement-service.ts` are already the single sources of truth for chain-specific config. 0G mainnet entries go there. | Hard-code chain IDs / RPC URLs / USDC addresses anywhere outside the registry. Re-implement `recordRecommendation` per chain. |
| **CLEAN** | Each 0G component has exactly one owner module: Storage → `packages/shared-0g/src/services/storage-service.ts`; Serving → `packages/shared/src/services/ai/providers/zero-g-provider.ts`; Chain → `recommendation-ledger.service.ts`; DA → `packages/shared-0g/src/services/persistence-service.ts`; Pay → `settlement-service.ts`; Agentic ID → new `contracts/AgenticID.sol` (only if Wave 3/4 feature work requires it). | Cross-call between `ZeroGStorageService` and `ZeroGPersistenceService` (already coupled via `registerContent` and that coupling is fine). |
| **MODULAR** | All 0G services are testable in isolation (no Next.js, no DB). The AI provider, the storage service, the persistence service, the settlement service, and the ledger service all instantiate without a Next.js request context. | Add 0G Pay as a class with implicit `req`/`res` state. Make `recordRecommendation` need a session. |
| **PERFORMANT** | High-impact decisions (confidence > 0.8) take the 0G Compute Direct TEE-verified path. Low-impact decisions skip TEE attestation. 0G Storage uploads are fire-and-forget (already pattern in `ZeroGAnchoringDecorator`). 0G Pay is a non-blocking settlement (already pattern in `settleOnChain`). | Block the Guardian loop on a 0G Storage upload. Block the chat response on a 0G Compute proof. |
| **ORGANIZED** | The 0G-Chain-specific contract lives in `contracts/` next to the existing 3 contracts. The 0G-Chain-specific Foundry config goes in `foundry.toml` next to the existing `zero_g_testnet` entry. The 0G-Chain-specific deploy script lives in `scripts/` next to `DeployArbitrum.s.sol`. | Spawn a new top-level `0g/` directory or move chain-specific code into per-chain subfolders before we have >2 chains. |

If a proposed change cannot point to the row above that justifies it, the change is rejected. The pre-Wave-1 PR template asks the author to fill in the principle column.

---

#### 2. 0G components — owned by existing files

The buildathon submission requires that "at least one 0G component must be integrated in every valid submission from Wave 3 onwards." We integrate all six. Below is the mapping from 0G component to existing module, with the Wave when it goes from "present" to "Wave-ready."

| 0G Component | Owner module (existing) | Status today | Wave 1 | Wave 2 | Wave 3 | Wave 4 | Wave 5 |
|---|---|---|---|---|---|---|---|
| **0G Storage** (encrypted evidence CIDs) | `packages/shared-0g/src/services/storage-service.ts` + `ZeroGAnchoringDecorator` | Live (Galileo testnet) | Document | Testnet demo with real CIDs | Mainnet upload path | Traction counter | Polish |
| **0G Compute (Serving)** (TEE-verified inference) | `packages/shared/src/services/ai/providers/zero-g-provider.ts` | Live (Router API) | Document | High-impact path gated on confidence | Mainnet Compute Direct | Compare A/B on quality | Pitch |
| **0G DA** (verifiable state snapshots) | `packages/shared-0g/src/services/persistence-service.ts` | Live (Storage-as-DA today) | Document | Promote to explicit DA namespace | Mainnet DA writes | Auto-snapshot every Guardian cycle | Compress + index |
| **0G Chain** (evidence anchoring) | `recommendation-ledger.service.ts` + `contracts/RecommendationLedger.sol` | Live (Arbitrum Sepolia yield ledger, 0G Galileo evidence mirror) | Document | Add 0G mainnet to `LEDGER_REGISTRY` as evidence anchor | **Deploy 0G mainnet evidence anchor + promote Storage/Compute/DA to mainnet** | Multi-tenant tx volume | Audit + gas optimization |
| **0G Pay** (agent nanopayments) | `packages/shared/src/services/settlement-service.ts` (`SettlementNetwork` includes `ARC` and `ZERO_G`) | Historical status: ZERO_G was interim default; Arc mainnet integration was pending | Document | Switch default to 0G as interim | 0G Pay mainnet settlement (interim until Arc mainnet integration) | Volume dashboard | Arc mainnet integration landed 2026-09-24 (`9987ff7c`); ZERO_G/testnet remains the code default; production Arc activation unconfirmed |
| **Agentic ID (ERC-721, 7857-inspired pointer)** | New `contracts/AgenticID.sol` + new `services/agentic-id.service.ts` | **Done** — deployed at `0x68156dbFFaE56e0b3417993c3465741917A33D60`, backend deployed to Hetzner, token #1 minted on 0G mainnet (tx `0x349bc2d0…c3a9d`) | Defer | Minimal non-complete 7857-inspired identity pointer around existing Guardian identity | **Done** — demo-minted 1 ID on 0G mainnet | Backend stat (`totalAgenticIds`) only; no consumer UI | B2B "verify my Guardian" flow if validated |

**Net new files across all 5 waves: 2.** `contracts/AgenticID.sol` and `services/agentic-id.service.ts`. Everything else is configuration promotion, a Foundry script, or a method on an existing class.

---

#### 3. Pre-Wave-1 audit (prevent-bloat gate)

Before any new work, the following must be true. All three are 1-line checks:

1. `LEDGER_REGISTRY` already contains an entry for `ZERO_G_GALILEO_CHAIN_ID = 16602`. Confirmed in `recommendation-ledger.service.ts`. **No duplication needed for 0G Galileo.**
2. `NETWORK_CONFIGS.ZERO_G` is already wired with `rpcUrl`, `usdcAddress`, `recipientAddress`, `explorerBase`, `chainId`, `name`. Confirmed in `settlement-service.ts`. **0G Pay config reuses this entry.**
3. `ZERO_G_DATA_HUB_CONFIG` already mirrors `ARC_DATA_HUB_CONFIG` (same categories, pricing, free limits). Confirmed in `config/index.ts`. **0G Pay pricing is single-source-of-truth across both rails.**

**Audit findings to act on (Phase 0, before Wave 1):**

| # | Finding | File | Action | Principle |
|---|---|---|---|---|
| A1 | `deepseek-v4-pro` is not a real 0G Serving model. The Router model catalog lists `deepseek-chat-v3-0324`, `qwen-2.5-72b-instruct`, `llama-3.3-70b-instruct`. We are currently sending an unknown model name to the Router, which returns whatever the router default is. | `packages/shared/src/services/ai/providers/zero-g-provider.ts` line 79-83 | Replace default with `deepseek-chat-v3-0324`. Add a `ZERO_G_SERVING_MODEL` env var so the failover orchestrator can override per deployment. | DRY, CLEAN |
| A2 | `shouldAnchorToZeroG` keyword heuristic includes `'analyze'` and `'summary'`, which fires for nearly every chat reply. The intent was "high-impact only"; the implementation is "anything that sounds like prose." | `packages/shared/src/services/ai/decorators/zero-g-anchoring-decorator.ts` lines 32-46 | Tighten to action keywords only (`recommend`, `strategy`, `allocate`, `rebalance`, `swap`, `deposit`, `withdraw`, `hedge`). Add a confidence-threshold gate (anchor only when `confidence > 0.6`). | PERFORMANT, PREVENT BLOAT |
| A3 | The `registerContent` in-memory map is the only way to list 0G Storage CIDs across sessions; after a server restart it is empty. The `restoreState` already has a fallback to the on-chain `RecommendationLedger` for CID discovery — but `listContent` for arbitrary prefixes does not. | `packages/shared-0g/src/services/storage-service.ts` `listContent` method | The chain-aware `RecommendationLedger` is already the persistent index. Add a `listContentByAgent` method that queries `getUserRecommendations` from the on-chain ledger and returns the `evidenceCid` array. Delete the dead-path "in-memory registry" code path. | DRY, CONSOLIDATION |
| A4 | `RecommendationLedger` is described as canonical on Arbitrum, with 0G Galileo as a mirror. The chain-aware thesis says the ledger follows the money (Celo for savings, Arbitrum for yield) and 0G is the evidence layer. We will **update doc comments** in Wave 1 to reflect chain-aware routing and **implement** `getLedgerChainForAction` in Wave 3. | `docs/architecture.md`, `docs/integrations.md`, `contracts/RecommendationLedger.sol` comments, `recommendation-ledger.service.ts` doc comments | **Done.** Doc comments updated, `getLedgerChainForAction` implemented, Celo + Arbitrum mainnet ledgers deployed and seeded. | CLEAN, CONSOLIDATION |
| A5 | No tests cover the 0G branch of the AI provider or the 0G branch of the settlement service. | `packages/shared/src/services/__tests__/` | Add 3 unit tests in Wave 2: provider model override, ZERO_G default vs ARC override, 0G explorer URL builder. | MODULAR, PERFORMANT |

Phase 0 is the gate. We do not start Wave 1 work until the 5 audit findings are either fixed or explicitly deferred to a later wave (with the deferral written into this doc).

---


> Wave-by-Wave file deltas moved to [`roadmap-log.md`](./roadmap-log.md).

#### 5. Risk register (per Wave)

| Risk | Likelihood | Impact | Mitigation | Principle |
|---|---|---|---|---|
| 0G mainnet RPC is unreliable at submission time | Medium | High (blocks Wave 3) | Use `x402-proxy.mjs` (existing) to pay-per-request, or fall back to a public RPC + 3 retries with exponential backoff. | PERFORMANT |
| ERC-7857 spec evolves between Wave 3 and Wave 5 | Medium | Medium | Keep `AgenticID.sol` minimal; wrap, don't extend OpenZeppelin. Easy to redeploy. | MODULAR |
| 0G Compute Direct TEE proofs add >15s latency | Low | Medium | Direct path is gated on `confidence > 0.8`; low-confidence decisions use the Router path. | PERFORMANT |
| Arbitrum ledger is required by the Arbitrum Open House reviewers | Medium | Medium | `recommendationLedgerService` is chain-aware — Arbitrum mainnet hosts the yield ledger of record. The chain-aware routing serves both tracks. | DRY |
| 0G Pay USDC contract differs on mainnet | Medium | Low | `ZERO_G_DATA_HUB_CONFIG.USDC_TESTNET` is already env-overridable. Add `USDC_MAINNET` and switch the default in Wave 3. | DRY |
| Wave 1 submission is late (deadline June 26) | High if not done this week | High (lose $5K) | This document IS the Wave 1 submission. Submission deadline: June 26, 2026 23:59 UTC. | (action item, see below) |

---

#### 6. Action items for this week (Wave 1 close-out)

These are the only tasks that should run between now and the June 26 Wave 1 deadline. They are the Phase 0 audit + the Wave 1 file deltas above.

1. **Fix A1, A2, A3, A4, A5** in a single PR (one commit per finding, one principle per commit message).
2. **Open a docs PR** that adds the 0G Bridge Plan section + the `docs/architecture.md` updates.
3. **Update `.env.example`** with the new 0G mainnet keys.
4. **Run `pnpm test && pnpm lint && pnpm validate-agent`** and screenshot the green output for the submission.
5. **Draft the AKINDO submission form fields** (project name, one-liner, summary, integration list) from the top of this section.
6. **Schedule the X post** for June 25, 2026 (24h before deadline) with a demo GIF and the `#0GBridge #BuildOn0G` tags.

The Wave 1 submission is otherwise a packaging exercise. The hard work (the 0G integration) is already in the repo.

---

#### 7. Cross-references

- Project context: [`README.md`](../README.md)
- Architecture: [`docs/architecture.md`](../architecture.md)
- All integrations: [`docs/integrations.md`](../reference.md)
- Internal runbook: `docs/internal/zero-g-mainnet-runbook.md` (to be created when 0G mainnet deploy happens)
- 0G contract: [`contracts/RecommendationLedger.sol`](../../contracts/RecommendationLedger.sol)
- 0G Storage service: [`packages/shared-0g/src/services/storage-service.ts`](../../packages/shared-0g/src/services/storage-service.ts)
- 0G DA service: [`packages/shared-0g/src/services/persistence-service.ts`](../../packages/shared-0g/src/services/persistence-service.ts)
- 0G AI provider: [`packages/shared/src/services/ai/providers/zero-g-provider.ts`](../../packages/shared/src/services/ai/providers/zero-g-provider.ts)
- 0G Anchoring decorator: [`packages/shared/src/services/ai/decorators/zero-g-anchoring-decorator.ts`](../../packages/shared/src/services/ai/decorators/zero-g-anchoring-decorator.ts)
- 0G ledger service (chain-aware): [`packages/shared/src/services/recommendation-ledger.service.ts`](../../packages/shared/src/services/recommendation-ledger.service.ts)
- 0G settlement (multi-chain): [`packages/shared/src/services/settlement-service.ts`](../../packages/shared/src/services/settlement-service.ts)
- 0G endpoint: [`pages/api/agent/zero-g-ledger.ts`](../../apps/web/pages/api/agent/zero-g-ledger.ts)
- 0G config: [`packages/shared/src/config/index.ts`](../../packages/shared/src/config/index.ts) (`NETWORKS.ZERO_G_TESTNET`, `ZERO_G_DATA_HUB_CONFIG`)
- Foundry config: [`foundry.toml`](../../foundry.toml) (`zero_g_testnet` rpc endpoint)
- Deploy script (Arbitrum template): [`scripts/DeployArbitrum.s.sol`](../../scripts/DeployArbitrum.s.sol)
- Deploy-all script: [`scripts/deploy-all.sh`](../../scripts/deploy-all.sh)

---

### Guardian security review (2026-07-12) — findings detail

#### 2026-07-12 findings & fixes

| # | Sev | Finding | Fix |
|---|-----|---------|-----|
| 1 | **CRITICAL** | `best-yield` trusts client-claimed engagement (`savedUsd`/`streak`) to unlock paid vaults.fyi calls (~$0.20 each); unique addresses bust the cache → unbounded cost-drain. | **Root cause cured (2026-07-12):** engagement is now derived SERVER-SIDE from the address's real on-chain USDC balance on Arbitrum (`engagement.service`) — the client sends only the address and can't inflate it. Layered with the process-global daily budget breaker in `vaults-fyi.service` (`VAULTS_FYI_MAX_PAID_CALLS_PER_DAY`, default 50, consumed only on a real cache miss) + per-IP rate limit. Streak is deliberately NOT used to unlock paid spend (its write path is unauthenticated). |
| 2 | HIGH | `speak`/`transcribe` unauthenticated paid TTS/STT → cost amplification. | Per-IP rate limit (20/min each). |
| 3 | MED | `analytics/event` unauthenticated write sink → Mongo flood. | Per-IP rate limit (60/min), silently drops over-limit (204). NOTE: this route is same-origin on **Vercel serverless**, so the in-memory limiter is best-effort (cold instances reset it) — adequate for a PII-free 90-day-TTL sink; move to Redis if it needs to be a hard cap. |
| 4 | MED | GMX GM receiver was caller-supplied `params.userAddress`, not bound to the funding signer → mismatch = signer pays, other address receives GM. | Bind receiver to `signer.getAddress()`; refuse if a supplied `userAddress` disagrees. (Not exploitable in the live `useSwap` flow, which already sets `userAddress = signer`; defense-in-depth.) |
| 5 | MED | GM-price slippage floor trusts the caller's RPC + tickers host with no bounds/timeout → inflated price collapses the floor. | Sanity-band the GM price ($0.05–$1000, out-of-band ⇒ refuse); 5s fetch timeout; `maximize:false` for a conservative floor. |
| 6 | LOW | Execution fee scales with `getGasPrice()` with no ceiling → spoofed gas locks large ETH until refund. | Cap `executionFee` at 0.02 ETH. |
| 7 | LOW | `web-search` (free TinyFish) unauthenticated → quota burn / open search proxy. | Per-IP rate limit (20/min). |
| 8 | LOW | `setup-arc-agent.js` instructed `NEXT_PUBLIC_CIRCLE_API_KEY` (would bake a secret into the client). Inert (nothing reads it). | Guidance corrected to server-only `CIRCLE_API_KEY` with a warning. |

**Sound, no action (money movement):** exact `approve(router, shortAmount)`
(never MaxUint); ExchangeRouter/Router/DepositVault hardcoded + Arbiscan-verified
+ mainnet-validated; blue-chip WBTC/WETH index filter (a spoofed market reverts,
can't redirect funds); single atomic multicall, `callbackContract = AddressZero`
(no reentrancy); GMX refunds excess execution fee to the receiver; the deposit
flag is build-time inlined (can't be flipped on at runtime).

#### Root-cause cure — server-derived engagement (2026-07-12)

Finding 1's root cause ("trusts client engagement") is now cured *without* a new
auth/session layer, per the app's Core Principles (ENHANCEMENT FIRST / PREVENT
BLOAT):

- `best-yield` calls `deriveServerEngagement(userAddress)`
  (`packages/shared/src/services/engagement.service.ts`), which reads the
  address's **on-chain USDC balance on Arbitrum** — the yield chain and the
  exact asset the paid recommendation deploys. Reading a public address's
  balance needs no ownership proof and can't be faked, so the unlock is bound to
  real holdings with zero UX friction (no signature prompt).
- The request body no longer carries `savedUsd`/`streakDays`/`paidInsightsUsedToday`;
  the client (`use-best-yield.ts`, `BestYieldCard`) sends only the address.
- Fails closed: any balance-read failure ⇒ savedUsd 0 ⇒ free tier ⇒ no paid call.
- **Why not full SIWE ownership proof?** The response is non-sensitive (public
  yield options) and the only real risk is cost, already hard-capped by the
  budget breaker. A whale-address enumeration attacker can at most trigger
  cache-capped, budget-capped paid calls for addresses that genuinely hold USDC
  — a bounded, low-value vector not worth a session layer + per-load signature.


#### Corridor beats — readable reasoning echo (2026-09-23)

**1,721 tests passing** (201 files) after the beats reason-to-render fix. Root
cause: `RecommendationLedger.sol` stores `reasoningHash` only, so the read path
could never hand a corridor beat its words — the first fresh matching
MACRO_SIGNAL would have thrown on `undefined.includes()`, and the beat line
could never render at all. The cure is a readability mirror, not a second
evidence path: `models/LedgerReasoning.ts` + `lib/ledger-reasoning-store.ts`
echo the anchored line into Mongo keyed by **(chainId, recordId)** — the
identity the feed actually carries (`settlementTxHash` is the caller-supplied
swap tx, never the anchor tx). Writers are `firecrawl-webhook.ts`
(MACRO_SIGNAL) and the `zero-g-ledger.ts` POST attestation path; the GET feed
joins the text back. Every echo read/write is best-effort: a miss degrades to
hash-only rather than breaking the anchor flow. `corridor-context.ts` treats
`reasoning` as optional and skips hash-only records, `use-macro-signals.ts`
filters text-less records (a latent `undefined` render bug the honest type
change surfaced), and `CorridorContext.tsx` clamps the beat index — a raw
modulo can index past the end of the list. Records anchored before this shipped
stay hash-only until backfilled: `scripts/backfill-ledger-reasoning.ts`
(`pnpm backfill-ledger-reasoning [--apply]`) reconstructs the exact anchored
string from the GuardianState queue entry within ±15 min of the block timestamp
and **reports** everything it cannot match instead of guessing. Mirror TTL: 90
days.



#### Beats backlog closed — pending echoes, hash-verified backfill, rehearsal (2026-09-23)

**1,730 tests passing** (202 files; +9 store tests) after the three follow-ups:

- **Pending anchors.** A broadcast-but-unconfirmed anchor has no record id, so
  the echo had nothing to key on. The mirror now has two spaces — `record`
  keyed by (chainId, recordId), and `pending` keyed by keccak256 of the text,
  joined by the record's own `reasoningHash` (a *verified* join: the words hash
  to the commitment stored on-chain). Both live in one collection under
  partial unique indexes, so the pending space can't collide with record ids.
- **Backfill is proof-carrying.** A GuardianState queue entry only ever
  *retrieves* a candidate line; the write is gated on
  `keccak256(candidate) === record.reasoningHash`. Mismatches are reported as
  unmatched, never written, and pending echoes are promoted to record keys on
  hash match. The timestamp/token window is now explicitly retrieval, not
  evidence.
- **Rehearsal path.** `pnpm rehearse-macro-signal` drives the real entry point
  end to end (signed POST → model analysis → guardian fan-out → anchor → echo
  → feed read) and reports every hop, because monitors fire on central-bank
  schedules rather than demo schedules. Remote targets are refused unless
  `--allow-remote` is passed with the money-movement warning spelled out; the
  payload labels itself a rehearsal (marker URL + "[Rehearsal]" summary).

Live dry-run finding, stated plainly: across the five deployed ledgers
(Celo 205, Arbitrum 405, Robinhood 1, HashKey 380, 0G 619 records) there are
**zero MACRO_SIGNAL records**. Recent families are only ADVISORY_HEARTBEAT and
EVIDENCE_MIRROR. Beats have never had a data source in production — the read
path was fixed first, and the rehearsal script is how the write path gets
exercised.

#### Exchange resting state — the pair is the object, the ticket is the acting mode (2026-09-23)

**1,756 tests passing** (204 files). Exchange no longer rests as a DEX-shaped form. At rest the object is the
pair itself: `PairStage` weighs two currency coins on a balance beam whose
tilt is the corridor's 5y drift (`Corridor.drift` — cross-rate, or the
fiat's vs-gold track for gold pairs; √-scaled, capped at 14°, level under 5 pts).
Coins drop in and the beam settles with a real scale's wobble; the ⇅
fulcrum pivot swaps the sides; tapping a coin flips it to its shared
`ProvenanceCoinBack`; labels open the same `TokenPickerSheet` the ticket
uses (items now built by the shared `useTokenPickerItems` hook). One CTA
("Move savings") wakes the ticket — coins morph into the token pills via
`LayoutGroup` — and "← Pair" collapses back. Mode persists per session
(`diversifi.exchange.mode`); amount/loading/leg-2/recipient force the
ticket so prefills never land on the stage. The story strip now serves
connected wallets too, leading with held tokens.

#### Settlement receipt + the pair-stage entry fix (2026-09-23)

**451 tests passing** in the affected suites (41 files; `components/swap`,
`components/tabs`, `hooks`, `corridor-context`).

The controller's `"10"` default amount made `forcedTicket` true for every
visitor — nobody ever saw the stage. It's now `""` (any amount forces the
ticket; an empty ticket is what the stage is for). `use-swap-controller`
gains `acknowledgeCompletion()` — a plain `setStatus("idle")` bounced back
because the sync effect re-read the swap hook's still-`completed` step;
`useSwap` grew a `reset()`. `SwapSuccessCelebration` is deleted: "Swap
Successful!", a fabricated "+5% Protection Score" fallback and an "Annual
Savings" estimate all broke the honesty contract. Settlement now returns
to the pair as a `PairReceipt` — the spent coin travels the beam, one
emerald seal pulses, the destination mint-mark becomes a persistent ✓,
and the text is quote-honest ("≈ {out} at quote", never a settled
amount), with the goods equivalent and a real explorer link. A via-hub
leg-1 completion stays in the ticket for leg 2 — no receipt. Streak,
experience, activity and balance-refresh side-effects are unchanged; the
claimable G$ line rides the receipt. `explorerTxUrl` moved to
`apps/web/lib/explorer-url.ts`, shared by `SwapStatus` and the receipt.

#### Capital journey rail — "where your savings have lived" (2026-09-23)

**552 tests passing** in the affected suites (62 files; `components/swap`,
`components/tabs`, `hooks`, `tests/api`, `capital-history`).

Connected Exchange now carries the pair's memory under the stage: one
station coin per currency the wallet has received, ordered by first
arrival, held stations solid vs departed at 40% on dashes, one tap into
a journey inspector of settled legs with explorer links. Everything is
derived from Celo ERC-20 transfers (public Blockscout API, 4-page/200
cap, 8s timeouts, 10-min in-memory + sessionStorage cache). On-chain
symbols don't match ours — USDm reports `CUSD` — so mapping is by
contract address only (`getTokenAddresses(42220)` reversed).
`deriveCapitalHistory` in `packages/shared` is pure: stations are
inbound arrivals, legs require exactly one-out/one-in currency in a
single tx (multi-token txs and plain sends are skipped, never guessed),
amounts are bigint-decimal strings with no floats. Truncated histories
say "Recent history", never a "Since" date we didn't reach; a settled
receipt schedules `refresh(20000)` for indexer lag and appends its
destination optimistically, de-duped when the chain catches up.
Walletless visitors see nothing — never a sample.

#### The pair time machine — the beam re-weighs (2026-09-23)

**378 tests passing** in the affected suites (28 files; `components/swap`,
`components/tabs`, `corridor-context`).

The corridor line's "in N years" tail is now a segmented `1y · 3y · 5y`
control (the Shield radio-group grammar, reused): picking a horizon
recomputes `corridorFor` at that window and the beam re-weighs — tilt
follows the drift for the chosen span. The first tap pins the top line
to a labelled what-if ("What if · data to Jul 2025 — Moved to the
dollar in 2020, savings that buy 10 bags of rice today would buy ~25")
that never rotates away; a pair change resets both. `pairWhatIfFor`
computes from curated depreciation ratios only — no FX rate — and is
honest both directions (USD→NGN ≈ 0.4). The control renders only where
a what-if exists; held-level and uncovered pairs show the plain line.

#### Read-only wallet lookup + pair carry-over (2026-09-23)

**513 tests passing** in the affected suites (44 files; `components/swap`,
`components/tabs`, `hooks`, `corridor-context`).

Walletless Exchange now uses the journey rail's own slot for public
history: one quiet invite ("Your own journey appears here when you
connect · View any wallet →") reveals an in-place address input —
no card, no modal. A valid address renders `CapitalJourney` in
`readOnly` mode: "Viewing 0x… · read-only", every station neutral on
solid connectors (no held/departed guess — we don't know that wallet's
balances), plus "Is this your wallet? Connect to act on it →".
Under two stations or a failed fetch get honest one-liners, never
partial data. Looked-up addresses are never persisted and connecting
clears the lookup. The selected pair persists per session
(`sessionStorage['diversifi.exchange.pair']`, canonical casing),
restored on init and surviving walletless→connected; `swapPrefill`/
`setTokens` always beat it.

#### Shareable pair cards — the pair is public, the journey is not (2026-09-23)

**782 tests passing** (75 files, full suite).

The pair inspector gained one quiet line — "Share this pair ↗" —
linking `/pair/{from}/{to}`: an SSR page whose og:title/og:description/
og:image are derived from the two canonical symbols alone. The edge OG
card (`/api/og/pair-card`) renders the beam itself — two coin-tinted
circles on a tilted rule (the shared `tiltForDrift`), the corridor
headline, the labelled what-if, and "Curated data to Jul 2025 · Not
live FX". Every number is computed server-side from the curated
dataset; unknown symbols or null corridors get the neutral brand card
or 404 — never a guess. The page deep-links to
`/?tab=exchange&from=…&to=…`, and the first-run tour no longer hijacks
a `?tab=` doorway. `/share/[id]` is retired to a redirect and
`/api/og/share-card` ignores all params — it rendered
user-supplied percentiles and scores, which broke the honesty
contract. Receipts and journeys stay personal; only the pair is
shareable.

#### Ask Guardian about the pair — grounded in the same registry (2026-09-23)

**840 tests passing** in the affected suites (89 files; `lib/agent`,
`components/tabs`, `components/swap`, `hooks`, `lib`, `tests`).

The pair inspector's second quiet line — "Ask Guardian about this pair
→" — asks the story question with `pairContext: {from, to}` and nothing
else; no fact text ever leaves the client. The server rebuilds the
grounding in `formatPairFacts` (`lib/agent/advisor-core.ts`, appended to
both conversation paths): provenance per side, up to three dated events
per side, the 5-year corridor line, and the labelled what-if — the same
curated modules the stage and card read, capped at 2,000 chars on line
boundaries (dated events drop first). Symbols must resolve to real
Celo/Arbitrum list members; unknown, non-string, or over-long input
yields no block. The fixed rules text makes the facts authoritative,
forbids claims outside the record and predictions of direction, and
discloses the curated as-of label whenever a figure is quoted. Live
check (Gemini): the NGNm→USDm answer named the Mento Reserve 1.42×
backing, MENTO-holder governance, the CBN MPC cadence, and closed with
"figures are curated to July 2025 and are not live exchange rates".

#### x402 settlement mirror removed — metrics now count only buyer settlements (2026-09-24)

The gateway's agent-side `settleOnChain` mirror (a real `USDC.transfer`
from the vault to the recipient on every paid request, plus its
`SETTLEMENT_DAILY_CAP_USDC` machinery and the `generate-x402-volume`
script) is deleted. It was buildathon-era proof volume — operator money
circling back — and reads as fabricated activity on the explorer on any
network. `_billing` now reports only the buyer's real settlement
(`settlementTxHash` + `settlementExplorer`, link omitted for Gateway
batched settlement ids); `x402-metrics` counts buyer→recipient Transfer
logs with the operator address excluded (Gateway batched settlements
credit the merchant's Gateway balance through Circle's batch and do not
appear as an immediate ERC-20 transfer — noted in the response).

#### Privy vault execution wired to the documented signer+bundler flow (2026-09-24)

Historical implementation note: this Privy smart-account provider and its vault execution path were removed on 2026-09-24; the following describes that intermediate implementation, not current Guardian execution. The `privy` smart-account provider previously called APIs that don't exist
(`getUser({id})` on a wallet address, `wallets().sendTransaction` on an
address) and silently dropped batch calls. It now resolves users by wallet
address, signs UserOperations with the user's delegated embedded wallet via
`createViemAccount` + `PRIVY_AUTHORIZATION_PRIVATE_KEY`, and submits the whole
batch as one UserOp through `PRIVY_BUNDLER_URL` — the only documented
server-side path, since Privy's server SDK does not submit smart-wallet ops.
The provider reports unconfigured unless every credential is present, so
execution keeps failing closed until the authorization key and bundler are
provisioned in the Privy dashboard.

#### Guardian delegation consent — Privy addSigners in the grant flow (2026-09-24)

The server-side Privy Safe provider can only sign when the user has added the
app's key quorum to their embedded wallet — but nothing in the client ever
asked for it, so every user would have hit `delegation_required` declines. The
Guardian permission grant now calls `useSigners().addSigners` in the same
consent moment (gated on `NEXT_PUBLIC_PRIVY_KEY_QUORUM_ID`), the permission API
re-verifies the signer server-side before storing `privyDelegated`, and revoke
calls `removeSigners`. The guardian loop declines non-delegated GUARDIAN
permissions honestly instead of attempting execution.

#### Trust batch — grounded advisor, question allowance, chain receipts, live currency data (2026-09-26)

Four feedback items shipped in one commit (`4e7f1048`, 2,342 tests):

- **Guardian grounding:** fabricated prompt defaults (84 users, $1.2M, gold
  +1.25%) replaced with an "unavailable" rule; stale product facts corrected
  (quote-gated swaps, real token lists, one-tap autonomy default); a FACTS
  block injects live 1yr depreciation + dated events for currency questions;
  the client's current tab/pair travels as `view`; empty action-only replies
  now render honest captions. Provider/model/latency logged per response.
- **Credits → allowance:** the fake "$0.50 protection balance" (localStorage,
  never deducted) is replaced by a server-enforced daily question allowance
  (10 per wallet / 3 per IP, AgentUsage model, earn actions grant questions,
  honest 429 with friendly message, demo mode skips).
- **Receipts:** `/receipt/[chainId]/[txHash]` derives the swap from Celo /
  Arbitrum RPC — legs, effective rate, gas, explorer link, shareable OG
  image; no DB. Journey stations now cover Arbitrum Blockscout too and link
  each tx to its receipt; the post-swap card links out with "view receipt →".
- **Currency data freshness:** inspector gains a 12-month sparkline with
  event markers + newest ledger signal prepended; SideTrack overlays live
  1yr vs dated curated values; curated vsUSD 1yr synced to the live feed
  (25 corrections — NGN −40%→+13%, COP −2→+16, KES −8→0); a daily
  `check-data-freshness` job opens `data-review` issues on >3pp drift,
  sign flips, or >90d-old trail/provenance asOf dates (currently flagging
  21 stale event trails for re-verification — intended).

#### Live lines + number tweens on every tab (2026-09-28)

Exchange's rotating corridor beats became a shared primitive, applied to
the other three tabs:

- **`LiveLine`** (`components/shared/LiveLine.tsx`): rotates data-backed
  beats on the ~7s dwell while `alive`, skips while `document.hidden`,
  clamps when beats shrink, stays on beat 0 under reduced motion, and
  keeps `aria-live="polite"` only while still. `CorridorContext` now
  consumes it with identical behaviour (popLayout blur-swap preserved —
  `mode="wait"` would defer mount past the exit and break the fake-timer
  tests).
- **`lib/live-lines.ts`** pure builders: `homeBeats` (fresh macro signal,
  else watch cadence, + newest dated riskEvent), `guardianBeats` (next
  unlocked payment cycle → freshest plan-currency signal → local leg's
  watch cadence), `shieldBeats` (≤2 freshest plan-leg signals + largest
  non-USD leg's watch). Rehearsal/stale signals never render.
- **Placement:** Home — under the moment's consequence sentence
  (connected + walletless, one implementation in `CurrencyMomentCard`);
  Guardian — under the latest-decision line; Shield — under the full
  ring, hidden while comparing/previewing/focused or while the gap CTA
  shows (connected + walletless).
- **Numbers tween old → new:** Guardian's "$X left of $Y today" now
  counts through `useCountUp` (extracted `BudgetButton`); regression
  test proves the value tweens from the previous display, never re-zeros.
  `useCountUp` already animated from its current MotionValue — no fix
  needed.

#### Payment-specific protection bounds in supplier-payment cycles (2026-11-26)

The Tangem Build Night rehearsal's useful primitive — rule before proposal —
shipped into the core payment-cycle object without importing the Tangem demo:
`packages/shared/src/services/fx-drag/payment-protection.ts` owns the bound;
`maxProtectionAmountUsd` is optional on `PurchaseCycle` (explicit null clears
it, so blank means full-payment ceiling rather than a frozen amount); the
payment-cycle inspector writes it into monitoring consent; recommendation
contracts explain whether the payment amount or cap binds; monitor re-proposal
detects changed payment terms; and cycle execution sizes/funds/permission-checks
only the capped USD notional. Malformed stored bounds fail closed for that
cycle instead of widening authority. Monitoring analytics carry only coarse
`cap_coverage` (`partial`/`full`). The same batch converted the Tangem demo to
strict offline mode by default: no wallet pairing, MCP read, or anonymous
boundary call unless separately flag-enabled. Full suite green after the slice:
379 files / 3,524 tests.

Boundary recorded in `docs/plan.md` was fixed in the follow-up execution
slice below: local-stable token units are no longer treated as USD units for
`amountIn` or permission debit accounting.

#### Local-stable cycle execution conversion and permission valuation (2026-11-26)

Closed the execution-integrity gap in the payment-cap slice. Cycle execution
now derives `amountIn` in raw local-stable base units from a fresh dated FX
snapshot (KES/COP/PHP/BRL → KESm/COPm/PHPm/cREAL), floors conversion at token
precision so authority is never rounded upward, and compares that exact amount
with live raw wallet balances rather than stale USD-denominated allocation
snapshots. Missing/stale FX rates, unsupported currencies, non-USD payment
targets, malformed balances, and insufficient token funding all fail closed to
advisory. `guardian-loop` passes the plan's exact token-denominated input into
the rebalance instead of converting USD directly to 18-decimal wei.

Permission accounting now independently values the actual debit:
`celo-usd-valuation.ts` canonicalizes Celo token aliases/addresses, treats the
funding contract address as authoritative on Celo mainnet, keeps the existing
1:1 convention for USD-pegged stables, resolves local Mento stables through
the same fresh FX table, and returns unpriced for anything it cannot verify.
`VaultService` uses that valued input debit for daily/total cap checks, spend
counters, and transaction records; unpriced funding fails closed. The
manual `/api/vault/rebalance` path uses the same resolver, so the fix is not
limited to cron execution. Guardian-loop recommendations additionally carry a
hard `maxDebitUSD` authority bound: if conversion sizing and permission
valuation ever diverge, the valued debit cannot exceed the authorized
trade/cycle amount. Regression coverage includes exact KESm base-unit
amounts in guardian-loop integration, capped partial protection, conversion
floor behavior, stale/missing rates, malformed balances, non-USD targets, and
FX-valued permission denials. The FX table cache also now refreshes in
long-running server processes and recovers after failed fetches instead of
pinning either the first snapshot or the first failure forever. Full suite
after the final debit-bound hardening: 383 files / 3,551 tests.

Remaining boundary: the FX snapshot is an independent authority-sizing and
permission-accounting rate, not a guaranteed executable Mento quote. Mento
route availability, market closure, slippage, liquidity, and circuit breakers
are still execution-time constraints. The manual one-tap Exchange ticket still
needs quote-aware local-stable prefill before it can be treated as the same
execution semantics.

#### Quote-aware Mento cycle execution and market-closure classification (2026-11-26)

Acted on the November Mento/Celo research: Mento V3 FPMM markets are live, but
the local-currency protection routes currently used by DiversiFi (KESm/COPm/
PHPm/BRLm → USDm) still resolve through legacy Virtual/BiPoolManager pools.
Those pools are useful exit liquidity during the V2 deprecation/CDP migration,
not evidence that a static fiat conversion is executable. `mento-sdk.service`
now exposes `sizeMentoInputForOutputCap`: resolve the live route, require
`isRouteTradable`, quote the fiat-derived input ceiling, and reduce input when
the capped USDm output target is reachable inside that ceiling. Because SDK
v3.4.0 exposes `getAmountOut` but no `getAmountIn`, the service uses the
oracle-linear estimate only as a starting point and verifies candidate input
with bounded live quote calls; verification, never the estimate, decides the
final amount. If the pool quote is worse than the independent fiat-reference
authority rate, the input ceiling remains binding and evidence records partial
expected coverage. The final input never exceeds the user/payment authority
ceiling.

Execution blockers are classified into stable categories (`market-closed`,
`trading-paused`, `route-missing`, `quote-unavailable`) and fail closed to
advisory rather than falling back to stale FX arithmetic. The documented
MarketHoursBreaker schedule is implemented as UX/evidence metadata with a
minute-resolution reopening scan, including composed holiday/weekend closures;
it is never used as an execution oracle. Cycle reasoning now carries route
evidence — hops, pool type, pool address, cached route cost when available,
the FX snapshot date, and whether target output or input authority sized the
trade.

Regression coverage includes target-output sizing, input-authority binding on
worse pool quotes, integer-rounding verification/backoff, paused routes,
market closure, missing/unavailable quote classification, weekend and
holiday-eve reopening composition, route evidence in cycle reasoning, and the
existing guardian-loop/cycle-monitor integration path. Read-only live Celo
verification sized a 10 KESm authority ceiling against a 0.01 USDm target
through the one-hop Virtual pool at
`0xa337a498e4e061F4029FCb3b9F4E3D535E885dc5`, returning exact target output
with `sizingConstraint: target-output` and cached route cost 1%. The broader
`pnpm check-swap-routes` rehearsal also met all expectations; unrelated
serverless-proxy 1inch URL warnings remain pre-existing CLI noise. Full suite
after the slice: 383 files / 3,564 tests.

Remaining work is documented in `docs/plan.md`: market-status UX before
payment urgency, canonical USDm/EURm/BRLm naming behind compatibility aliases,
currency → asset → route abstraction for a multi-issuer Celo liquidity
landscape, and governance monitoring before treating legacy local FX pools as
long-term minting or deep-liquidity infrastructure.

#### Quote-aware manual cycle review and Exchange handoff (2026-11-26)

Closed the manual/autonomous execution asymmetry. The default one-tap path no
longer treats a cycle recommendation's static text, fiat estimate, or embedded
contract amount as executable evidence. `POST
/api/agent/business/cycle-protection-preview` is an authenticated read-only
preview scoped by the signature-derived wallet and exact saved cycle id. It
reuses the autonomous execution planner: fresh dated FX evidence derives the
hard input-authority ceiling, the live Mento route must be tradable, the quote
sizes input against the capped USDm output target, and the wallet's raw
local-stable balance is checked against the final quote-sized input. The
response carries input/output amounts, authority ceiling, expected output,
target-output vs input-authority sizing constraint, route hops, pool types,
pool addresses, cached route cost where available, FX snapshot date, market
schedule metadata, and a canonical Exchange prefill only when executable.

The payment-cycle inspector now renders that live execution check. Ready
previews expose **Review protection in Exchange** with the exact
token-denominated input; blocked states (`market-closed`, `trading-paused`,
`route-missing`, `quote-unavailable`, unsupported currency/target, invalid
bound, stale FX, unavailable or insufficient balance) render the reason and
never prefill Exchange. Opening a saved payment uses cached wallet auth only,
so it cannot trigger a surprise wallet signature; an explicit retry may sign.
The same preview backs the Guardian object's **Review this move** CTA: tapping
it re-fetches live evidence, hands Exchange only a ready exact quote-sized
input, and otherwise fails closed into the focused payment-cycle inspector.
The CTA/journal button exposes the checking state and a ref guards duplicate
taps.

The funding rule was tightened at the same time: the fiat-derived ceiling is
an authority bound, not a required input amount. Because a favorable live
route can reach the protected output with less input, autonomous and manual
funding checks now compare the wallet balance with the final quote-sized input
rather than rejecting any balance below the fiat ceiling. A worse route still
keeps the input-authority ceiling binding and records partial expected
coverage.

Regression coverage includes target-output and input-authority manual sizing,
exact Exchange handoff amounts, market closure, paused routes, missing routes,
unavailable quotes, unsupported currencies, stale FX, insufficient final
funding, wallet-auth caching/no-surprise-signature behavior, authenticated API
ownership, generic upstream failure handling, static cycle-contract evidence
never being trusted, blocked/error fallback to the cycle inspector, and the
post-quote funding rule. Full suite after the slice: 386 files / 3,591 tests.
`pnpm check-swap-routes` met all expectations; unrelated serverless-proxy
1inch URL warnings remain pre-existing CLI noise.
