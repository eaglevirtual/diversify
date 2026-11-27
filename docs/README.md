# Docs

Six core documents, plus one surface specification. Read them in order to
understand the product; jump by need when working on it.

**The one claim everything serves:** you set the rules, the Guardian operates
within them, and every decision is explainable and verifiable. If a doc makes a
different thing the headline, that doc is out of date — including this index.

## The core set

| # | Doc | Answers |
|---|-----|---|
| 1 | **[`guardian.md`](./guardian.md)** | **The trust model.** What bounds execution, where each bound is enforced, what still fails closed, and the standing claims-vs-implementation audit. Read this first. |
| 2 | **[`product.md`](./product.md)** | What DiversiFi is, whom it serves, the first-run questions, protection plans, personas, vocabulary, and shipped vs intended state. |
| 3 | **[`plan.md`](./plan.md)** | Forward work in priority order, verification items, deferred work, and provider evaluation. |
| 4 | **[`architecture.md`](./architecture.md)** | System architecture, chains, settlement rails, data flows, and evidence infrastructure. |
| 5 | **[`reference.md`](./reference.md)** | Operational detail: local dev, env vars, endpoints, providers, external-agent integration, deployment, demo capture, and troubleshooting. |
| 6 | **[`design-language.md`](./design-language.md)** | Surface contract for user-facing work: one job per screen, controls as motif, depth layers, motion rules, and PR checklist. |

Supporting: **[`exchange-instrument.md`](./exchange-instrument.md)** — the
Exchange pair, ticket, and receipt specification.

## Reference and history

| Where | What |
|---|---|
| **[`history/roadmap-log.md`](./history/roadmap-log.md)** | Dated record of what shipped. New progress notes go here, never into a core doc. |
| **[`archive/tracks/CLOSED.md`](./archive/tracks/CLOSED.md)** | Closed grant and event tracks: what remains load-bearing, what is dormant, and what must not be re-animated as roadmap. |
| **[`archive/submissions/`](./archive/submissions/)** | Dated submission artifacts, including the closed HackMeridian Stellar evidence record. |
| **[`archive/tracks/hackmeridian-2026-10-execution-plan.md`](./archive/tracks/hackmeridian-2026-10-execution-plan.md)** | Closed dated execution plan for the Stellar/currency/voice event work. Reference only. |
| **[`archive/tracks/trendspider-hackathon-2026-10.md`](./archive/tracks/trendspider-hackathon-2026-10.md)** | Closed dated evaluation; no indicator shipped. Reference only. |
| **[`archive/strategy-2026-07.md`](./archive/strategy-2026-07.md)** | Dated SME FX market evidence and competitive gap. Figures require re-verification before reuse. |
| **[`archive/monetisation-plan-2026-09.md`](./archive/monetisation-plan-2026-09.md)** | Superseded monetisation plan; current forward work is in `plan.md`. |
| **[`tangem-build-night.md`](./tangem-build-night.md)** | Tangem Build Night working doc: offline-by-default invoice-coverage rehearsal for existing Tangem holders; flag-gated technical surfaces and private operator CLIs documented inside. Event material; never part of the core set. |
| **[`internal/`](./internal/)** | Exploratory findings, design drafts, and superseded briefs. Reference, not current architecture. |

## By need

- **Set up locally** → [`reference.md`](./reference.md) § 1
- **Find an env var, endpoint, provider, or data source** → [`reference.md`](./reference.md)
- **Integrate an external agent** → [`reference.md`](./reference.md) § external-agent integration
- **Deploy, operate, or capture a demo** → [`reference.md`](./reference.md)
- **Understand why a Guardian proposal can be trusted** → [`guardian.md`](./guardian.md)
- **Check whether enforcement is real or only claimed** → [`guardian.md`](./guardian.md) § Standing check
- **Understand chains, rails, or evidence infrastructure** → [`architecture.md`](./architecture.md)
- **Build or review a user-facing surface** → [`design-language.md`](./design-language.md)
- **Work on Exchange** → [`exchange-instrument.md`](./exchange-instrument.md)
- **See what is next** → [`plan.md`](./plan.md)
- **See what shipped when** → [`history/roadmap-log.md`](./history/roadmap-log.md)
- **Look up historical grants, events, or submissions** → [`archive/`](./archive/)

## Top-level

- **[`../README.md`](../README.md)** — product introduction, quick start, and documentation entry point
- **[`../CONTRIBUTING.md`](../CONTRIBUTING.md)** — setup, commands, and where to change what
- **[`../AGENTS.md`](../AGENTS.md)** — repository conventions and working rules for coding agents

## House rules for these docs

1. **One headline.** The product has one claim (`guardian.md`). Positioning
   material in other docs must support it, not compete with it.
2. **Track and event material doesn't enter the core set.** Dated grant,
   hackathon, and submission material belongs in `archive/`.
3. **Dated progress goes to `history/roadmap-log.md`.** Not into a core doc.
4. **A claim about enforcement, verification, or "live" status needs a trace to
   code or a transaction**, or it is written as intent. The audit is in
   `guardian.md` § Standing check.
5. **Reference detail is never summarized away.** `reference.md` and
   `architecture.md` exist so env vars, addresses, chain IDs, and runbooks have
   exactly one home.
