<p align="center"><img src="docs/assets/brand/guardian-wake.svg" width="144" alt="The DiversiFi Guardian — shield mark with a visor face and gold coin" /></p>

# DiversiFi

**You set the rules. The Guardian operates within them. Every decision is explainable and verifiable.**

DiversiFi shows what currency movement is doing to your savings or supplier
payments, proposes protection inside the limits you choose, and leaves a record
you can inspect. The AI is the interface. The bounds are the trust model.

> Is my money losing purchasing power? · What can I do about it? · Why can I
> trust the thing doing it?

**Live app:** [https://diversifi.persidian.com](https://diversifi.persidian.com) · Product: [`docs/product.md`](./docs/product.md) · Trust model: [`docs/guardian.md`](./docs/guardian.md)

<p align="center"><img src="docs/assets/brand/film/guardian-loop.svg" width="720" alt="The Guardian's loop: live data, a deterministic risk reading, a strategy held inside your limits, a plain explanation, your permission, and a verifiable record" /></p>

## What it does

- **Measures currency risk in plain terms** — what depreciation and inflation
  did to purchasing power, or what a supplier-payment window costs while the
  currency moves.
- **Builds a protection plan around your choices** — allocation, limits,
  payment amount, and values-led preferences.
- **Turns protection into a reviewable move** — the proposal says what would
  happen, why it fits the plan, and what evidence supports it.
- **Keeps the decision inspectable** — approved moves leave a verifiable record
  connecting the action, bounds, and reasoning evidence.

## How trust works

```text
data → measured risk → constrained plan → plain explanation
     → your permission → verifiable record
```

The model explains and narrows; it does not authorize movement. Savings remain
in the user's wallet. One-tap approval is the default; bounded autonomy is
opt-in and only available where the user's own permission constraints can be
enforced. Unsupported paths fall back to review rather than pretending to be
autonomous. The exact enforcement model, current gaps, and claims audit are in
[`docs/guardian.md`](./docs/guardian.md).

## Who it serves

Both directions of the same currency problem:

- **Savers in weakening-currency economies** protecting purchasing power.
- **Businesses and savers in strong-currency economies** taking emerging-market
  exposure deliberately, or earning in one currency while owing a supplier in
  another.

A chosen philosophy — Africapitalism, Buen Vivir, Islamic Finance, Confucian,
or Gotong Royong — can shape the allocation. It personalizes protection; it is
not a separate product claim.

## The app

Four instruments, one job each: **Shield** for the protection plan, **Home**
for the currency moment and holdings, **Exchange** for moves, and **Guardian**
for limits, decisions, and proof. Simple mode shows the first three; Full mode
adds Guardian. Surface rules live in
[`docs/design-language.md`](./docs/design-language.md).

## Status

- **Live:** currency-risk reporting, protection plans, user-approved protection
  moves, supplier-payment cycle monitoring, and verifiable decision history.
- **Opt-in:** bounded autonomous execution in supported environments, with
  one-tap review as the fallback.
- **Not yet:** broad payment-rail coverage, richer autonomous policy
  constraints, or production swap fees.

Detailed status belongs with the evidence: [`docs/guardian.md`](./docs/guardian.md)
for enforcement, [`docs/plan.md`](./docs/plan.md) for forward work, and
[`docs/history/roadmap-log.md`](./docs/history/roadmap-log.md) for dated progress.

## Quick start

```bash
pnpm install
cp .env.example .env.local   # minimum: NEXT_PUBLIC_PRIVY_APP_ID, PRIVY_APP_SECRET
pnpm dev                     # http://localhost:3042
```

Requires Node ≥22.11 and pnpm. Setup, environment variables, deployment, and
troubleshooting: [`docs/reference.md`](./docs/reference.md). Contributing:
[`CONTRIBUTING.md`](./CONTRIBUTING.md).

## Repository map

| Area | Where |
|---|---|
| Product app and API routes | `apps/web/` |
| Shared product logic | `packages/` |
| Documentation | `docs/` |

Implementation detail is indexed in [`docs/architecture.md`](./docs/architecture.md)
and [`docs/reference.md`](./docs/reference.md), not expanded here.

## Documentation

Start with the index: [`docs/README.md`](./docs/README.md).

| Read | For |
|---|---|
| [`docs/product.md`](./docs/product.md) | What DiversiFi is, whom it serves, and what is live vs intended |
| [`docs/guardian.md`](./docs/guardian.md) | The trust model and honest enforcement status |
| [`docs/plan.md`](./docs/plan.md) | Forward work in priority order |
| [`docs/architecture.md`](./docs/architecture.md) | System and settlement architecture |
| [`docs/reference.md`](./docs/reference.md) | Setup, operations, endpoints, and provider detail |
| [`docs/archive/`](./docs/archive/) | Dated events, grants, submissions, and closed tracks |
