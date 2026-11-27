import React, { useEffect, useRef, useState } from 'react';
import { MotionConfig, motion, useReducedMotion } from 'framer-motion';
import { InstrumentShell } from '@/components/shared/InstrumentShell';
import { StageBands } from '@/components/shared/StageBands';
import { GUARDIAN_PALETTE, SHIELD_D, VISOR_D } from '@/components/shared/guardian-mark';
import { reviewInvoiceCoverage } from '@diversifi/shared/src/services/fx-drag/invoice-coverage-rehearsal.mjs';
import { ShopScene, SigningScene, WalletScene } from './StoryArt';

const INVOICE_CENTS = 100000;
const EARMARKED_CENTS = 65000;
const AVAILABLE_CENTS = 20000;
const NOTCH_CENTS = 5000;
export const CAP_OPTIONS = ['0', '50', '100', '250'];

const formatUsd = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;

type Beat = 'shop' | 'wallet' | 'decision' | 'sign';

export type TangemDemoFeatures = {
  liveRead?: boolean;
  liveCheck?: boolean;
};

// Recognized milestone ids → plain-English labels. Unknown ids are dropped,
// never rendered verbatim.
const MILESTONE_LABELS: Record<string, string> = {
  preflight: 'metadata checked',
  'metadata-configured': 'metadata valid',
  'browser-opened': 'pairing window opened',
  'browser-manual': 'pairing URL needed manually',
  'auth-code-received': 'sign-in code returned',
  connected: 'handshake complete',
  'tools-listed': 'tools listed',
  'tool-answered': 'read answered',
};

const BEATS: { id: Beat; label: string }[] = [
  { id: 'shop', label: '01 / Shop' },
  { id: 'wallet', label: '02 / Wallet' },
  { id: 'decision', label: '03 / Guardian' },
  { id: 'sign', label: '04 / Your card' },
];

type Boundary =
  | { state: 'idle' }
  | { state: 'loading' }
  | { state: 'confirmed' | 'unexpected' | 'unavailable'; status?: number; checkedAt?: string };

type WalletRead =
  | { state: 'idle' }
  | { state: 'loading' }
  | {
      state:
        | 'read'
        | 'discovered'
        | 'read-unconfirmed'
        | 'connect-failed'
        | 'config-failed'
        | 'discovery-failed'
        | 'busy'
        | 'unavailable';
      failedAt?: 'preflight' | 'connect' | 'list' | 'read';
      milestones?: string[];
      listingPartial?: boolean;
      toolCount?: number;
      toolName?: string;
      candidates?: string[];
      checkedAt?: string;
    };

function GuardianMark({ size = 56 }: { size?: number }) {
  return (
    <svg viewBox="0 0 100 116" width={size} height={size * 1.16} aria-hidden="true" className="shrink-0">
      <path d={SHIELD_D} fill="#17355f" stroke={GUARDIAN_PALETTE.edge} strokeWidth="2.5" strokeLinejoin="round" />
      <path d={VISOR_D} fill={GUARDIAN_PALETTE.visor} opacity="0.85" />
      <rect x="35" y="40" width="8" height="8" rx="1.5" fill={GUARDIAN_PALETTE.eye} />
      <rect x="57" y="40" width="8" height="8" rx="1.5" fill={GUARDIAN_PALETTE.eye} />
    </svg>
  );
}

export function InvoiceCoverageApp({
  initialCap,
  features = {},
}: {
  initialCap: string | null;
  features?: TangemDemoFeatures;
}) {
  const liveRead = features.liveRead === true;
  const liveCheck = features.liveCheck === true;
  const offlineOnly = !liveRead && !liveCheck;
  const [beat, setBeat] = useState<Beat>(initialCap === null ? 'shop' : 'decision');
  const [cap, setCap] = useState<string | null>(initialCap);
  const [reviewed, setReviewed] = useState(initialCap !== null);
  const [exampleChosen, setExampleChosen] = useState(initialCap !== null);
  const [boundary, setBoundary] = useState<Boundary>({ state: 'idle' });
  const [wallet, setWallet] = useState<WalletRead>({ state: 'idle' });
  const headingRef = useRef<HTMLHeadingElement>(null);
  const reduced = useReducedMotion() === true;

  useEffect(() => {
    headingRef.current?.focus();
  }, [beat]);

  const data = reviewInvoiceCoverage({
    invoiceCents: INVOICE_CENTS,
    earmarkedCents: EARMARKED_CENTS,
    availableCents: AVAILABLE_CENTS,
    capCents: Number(cap ?? 0) * 100,
  });

  // Every count is derived from the shared cent arithmetic — nothing is keyed
  // in by hand.
  const earmarkedNotches = EARMARKED_CENTS / NOTCH_CENTS;
  const totalNotches = INVOICE_CENTS / NOTCH_CENTS;
  const gapNotches = data.gapCents / NOTCH_CENTS;
  const capNotches = (cap === null ? 0 : Number(cap)) * 100 / NOTCH_CENTS;
  const proposedNotches = reviewed ? data.reviewCents / NOTCH_CENTS : 0;

  const replay = () => {
    setCap(null);
    setReviewed(false);
    setExampleChosen(false);
    setBoundary({ state: 'idle' });
    setWallet({ state: 'idle' });
    setBeat('shop');
  };

  async function runWalletRead() {
    if (!liveRead) return;
    setWallet({ state: 'loading' });
    try {
      const res = await fetch('/tangem-wallet-read', {
        method: 'POST',
        cache: 'no-store',
        headers: { 'x-diversifi-rehearsal': 'wallet-read' },
      });
      const json = await res.json();
      setWallet(res.status === 409 ? { state: 'busy' } : json);
    } catch {
      setWallet({ state: 'unavailable' });
    }
  }

  async function runCheck() {
    if (!liveCheck) return;
    setBoundary({ state: 'loading' });
    try {
      const res = await fetch('/tangem-boundary', { cache: 'no-store' });
      const json = await res.json();
      setBoundary(json);
    } catch {
      setBoundary({ state: 'unavailable' });
    }
  }

  const walletAttempted = !['idle', 'loading'].includes(wallet.state);
  const reading = wallet.state === 'loading';

  const secondaryBtn =
    'min-h-tap rounded-xl border-2 border-ink/30 px-5 text-sm font-bold text-ink-muted transition-colors hover:bg-ink/5 disabled:opacity-40';
  const primaryBtn =
    'min-h-tap rounded-xl bg-blue-600 px-5 text-sm font-bold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40';

  // Which of the three inputs bound the proposal — marked post-review, never
  // by color alone.
  const boundInput =
    data.constraint === 'cap' || data.constraint === 'zero-cap'
      ? 'limit'
      : data.constraint === 'available' || data.constraint === 'no-funds'
        ? 'wallet'
        : 'gap';

  const inputCell = (label: string, value: string, bound: boolean, key: string) => (
    <div
      key={key}
      className={`relative flex flex-1 flex-col items-center rounded-xl border-2 px-3 py-2 text-center ${
        bound ? 'border-blue-600 bg-blue-50/60' : 'border-ink/15'
      }`}
    >
      <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">{label}</p>
      <p className="mt-0.5 text-lg font-extrabold tabular-nums text-ink">{value}</p>
      {bound && (
        <motion.p
          initial={reduced ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-xs font-bold text-blue-700"
        >
          Sets the amount
        </motion.p>
      )}
    </div>
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="mx-auto flex min-h-svh w-full max-w-6xl flex-col px-4 py-6 text-ink">
        <header className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-sm font-bold tracking-tight">
            DiversiFi <span className="font-normal text-ink-muted">· Tangem</span>
          </p>
          <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">
            {offlineOnly ? 'Offline rehearsal · No Tangem connection' : 'Illustrative invoice · No wallet transaction'}
          </p>
        </header>

        <InstrumentShell
          pattern={null}
          object={
            <div className="w-full min-w-0">
              {/* presenter progress rail — noninteractive */}
              <ul className="mb-5 flex flex-wrap justify-center gap-x-6 gap-y-1" aria-label="Story progress">
                {BEATS.map((b) => (
                  <li
                    key={b.id}
                    aria-current={beat === b.id ? 'step' : undefined}
                    className={`text-xs font-bold uppercase tracking-widest ${
                      beat === b.id
                        ? 'border-b-2 border-amber-500 pb-0.5 text-ink'
                        : 'text-ink-subtle'
                    }`}
                  >
                    {b.label}
                  </li>
                ))}
              </ul>

              {beat === 'shop' && (
                <div className="grid w-full items-center gap-5 md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
                  <div className="overflow-hidden rounded-2xl shadow-lg md:order-2" style={{ background: '#0d2140' }}>
                    <ShopScene reduced={reduced} />
                  </div>
                  <div className="md:order-1">
                    <h1
                      ref={headingRef}
                      tabIndex={-1}
                      className="mt-2 text-4xl font-bold leading-tight tracking-tight outline-none md:text-5xl"
                    >
                      You sell in pounds. Your beans cost dollars.
                    </h1>
                    <p className="mt-4 text-sm text-ink-muted md:text-base">
                      Friday’s beans cost $1,000. You’ve set aside $650. How
                      much can you convert without spending the cash you need
                      to open tomorrow?
                    </p>
                    <p className="mt-3 text-sm font-semibold text-ink md:text-base">
                      You keep the shop’s reserve in a Tangem wallet.
                    </p>
                    <button type="button" onClick={() => setBeat('wallet')} className={`mt-5 w-full max-w-xs ${primaryBtn}`}>
                      Check the shop’s wallet
                    </button>
                  </div>
                </div>
              )}

              {beat === 'wallet' && (
                <div className="grid w-full items-center gap-5 md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
                  <div className="overflow-hidden rounded-2xl shadow-lg md:order-2" style={{ background: '#0d2140' }}>
                    <WalletScene
                      reduced={reduced}
                      slipMain={
                        reading
                          ? 'Waiting for Tangem'
                          : walletAttempted
                            ? 'No verified spending amount'
                            : '$200'
                      }
                      slipSub={
                        reading
                          ? 'pairing in your window'
                          : walletAttempted
                            ? 'example only — no live proposal'
                            : 'example reserve available'
                      }
                    />
                  </div>
                  <div className="md:order-1">
                    <h1
                      ref={headingRef}
                      tabIndex={-1}
                      className="mt-2 text-3xl font-bold tracking-tight outline-none md:text-4xl"
                    >
                      What’s in the wallet?
                    </h1>
                    <p className="mt-3 text-sm font-bold uppercase tracking-wider text-ink-muted">
                      No live proposal — the slip is a fixed example, not a wallet balance.
                    </p>

                    <div className="mt-4 flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setExampleChosen(true);
                          setBeat('decision');
                        }}
                        className={primaryBtn}
                      >
                        Use example wallet · $200
                      </button>
                      {liveRead && (
                        <button
                          type="button"
                          onClick={runWalletRead}
                          disabled={reading}
                          className={secondaryBtn}
                        >
                          Read my Tangem wallet privately
                        </button>
                      )}
                      <button type="button" onClick={() => setBeat('shop')} disabled={reading} className={secondaryBtn}>
                        Back
                      </button>
                    </div>

                    <p className="mt-3 text-xs text-ink-muted">
                      {liveRead
                        ? 'Off projector: scan Tangem’s QR, select a demo wallet. We list tools and attempt one balance read. No balances, addresses or signing requests are displayed.'
                        : 'This wallet step never connects to Tangem: no pairing, QR scan, wallet read, or signing request. The $200 reserve is only the example input.'}
                    </p>

                    <div className="mt-3 rounded-xl border border-ink/15 p-3" role="status">
                      {wallet.state === 'idle' && (
                        <p className="text-sm text-ink-muted">
                          {liveRead
                            ? 'No wallet read yet — the slip shows the $200 example.'
                            : 'Offline rehearsal — the slip shows the $200 example. No wallet connection will be attempted.'}
                        </p>
                      )}
                      {reading && (
                        <p className="text-sm text-ink-muted">
                          Pairing and reading… approve in Tangem’s window on
                          this device.
                        </p>
                      )}
                      {wallet.state === 'read' && (
                        <p className="text-sm font-bold text-ink">
                          Live Tangem MCP · {wallet.toolName} answered at{' '}
                          {wallet.checkedAt} · No amounts displayed.
                          <span className="mt-1 block text-xs font-normal text-ink-muted">
                            A read answered — it proves the tool responded,
                            not what it contains. Local session closed —
                            revoke the grant in Tangem to disconnect.
                          </span>
                        </p>
                      )}
                      {wallet.state === 'discovered' && (
                        <p className="text-sm text-ink-muted">
                          MCP connected ·{' '}
                          {wallet.listingPartial
                            ? 'tool listing incomplete; no supported balance read in the inspected tools'
                            : 'tools listed; no supported balance read found'}
                          {wallet.candidates && wallet.candidates.length > 0
                            ? ` (saw: ${wallet.candidates.join(', ')})`
                            : ''}
                          . Local session closed — revoke the grant in Tangem
                          to disconnect.
                        </p>
                      )}
                      {wallet.state === 'read-unconfirmed' && (
                        <p className="text-sm text-ink-muted">
                          Live read attempted via {wallet.toolName} · balance
                          read unconfirmed · no amounts displayed. Local
                          session closed — revoke the grant in Tangem to
                          disconnect.
                        </p>
                      )}
                      {wallet.state === 'connect-failed' && (
                        <p className="text-sm text-ink-muted">
                          Pairing or connection did not complete — sign-in
                          closed, timed out, or the auth server has no client
                          for this redirect. A provider-issued client ID or a
                          published client-metadata URL may be needed; see the
                          runbook, then try again.
                          {wallet.milestones && wallet.milestones.length > 0 && (
                            <span className="mt-1 block text-xs">
                              Got as far as:{' '}
                              {wallet.milestones
                                .map((m) => MILESTONE_LABELS[m])
                                .filter((l): l is string => typeof l === 'string')
                                .join(' → ')}
                              .
                            </span>
                          )}
                        </p>
                      )}
                      {wallet.state === 'config-failed' && (
                        <p className="text-sm text-ink-muted">
                          Client setup failed before anything connected — the
                          client-metadata document is not published, not valid,
                          or the configuration conflicts. Run{' '}
                          <code>npm run tangem:preflight</code> for the exact
                          fix, then try again.
                        </p>
                      )}
                      {wallet.state === 'discovery-failed' && (
                        <p className="text-sm text-ink-muted">
                          Sign-in and connection completed, but listing tools
                          failed — the grant may not permit listing, or the
                          connection dropped. No read was attempted; no
                          amounts displayed.
                        </p>
                      )}
                      {wallet.state === 'busy' && (
                        <p className="text-sm text-ink-muted">A wallet read is already running.</p>
                      )}
                      {wallet.state === 'unavailable' && (
                        <p className="text-sm text-ink-muted">Wallet read unavailable — nothing was sent.</p>
                      )}
                    </div>

                    {walletAttempted && (
                      <button
                        type="button"
                        onClick={() => {
                          setExampleChosen(true);
                          setBeat('decision');
                        }}
                        className={`mt-3 ${primaryBtn}`}
                      >
                        Continue with the $200 example
                      </button>
                    )}

                    {liveRead && (
                      <details className="mt-4 text-sm text-ink-muted">
                        <summary className="cursor-pointer font-semibold text-ink">
                          Pairing &amp; registration details
                        </summary>
                        <p className="mt-2 text-xs">
                          The read spawns the portal-recommended mcp-remote
                          bridge against mcp.tangem.org and lists tools, then
                          calls at most one explicitly allowlisted balance-read
                          name. Tangem’s auth server has no dynamic registration
                          endpoint — pairing may need a provider-issued client ID
                          or your own published client-metadata URL (see the
                          runbook). <a href="https://mcp.tangem.com/" className="underline">mcp.tangem.com</a>
                        </p>
                      </details>
                    )}
                  </div>
                </div>
              )}

              {beat === 'decision' && (
                <div className="w-full">
                  <h1
                    ref={headingRef}
                    tabIndex={-1}
                    className="mt-2 text-center text-3xl font-bold tracking-tight outline-none md:text-4xl"
                  >
                    {reviewed
                      ? data.reviewCents > 0
                        ? `Guardian proposes ${formatUsd(data.reviewCents / 100)}`
                        : 'No conversion'
                      : 'What is the most I should convert?'}
                  </h1>
                  {walletAttempted && (
                    <p className="mt-1 text-center text-xs font-semibold uppercase tracking-wider text-ink-muted">
                      Illustrative calculation · Uses the $200 example, not your live balance.
                    </p>
                  )}

                  {/* one horizontal instrument: three aligned inputs */}
                  <div className="mx-auto mt-5 flex max-w-2xl flex-col gap-2 sm:flex-row">
                    {inputCell('Invoice gap', formatUsd(data.gapCents / 100), reviewed && boundInput === 'gap', 'gap')}
                    {inputCell(
                      'Your limit',
                      cap === null ? 'not set' : formatUsd(Number(cap)),
                      reviewed && boundInput === 'limit',
                      'limit',
                    )}
                    {inputCell('Example wallet', formatUsd(AVAILABLE_CENTS / 100), reviewed && boundInput === 'wallet', 'wallet')}
                  </div>

                  {/* Guardian reading */}
                  <div className="mx-auto mt-5 flex max-w-2xl items-center justify-center gap-4">
                    <GuardianMark size={52} />
                    <div className="text-left">
                      {reviewed ? (
                        <p className="text-sm font-bold text-ink md:text-base">
                          {data.reviewCents === 0
                            ? 'No conversion. Your rule allows $0.'
                            : data.constraint === 'available'
                              ? `Only ${formatUsd(AVAILABLE_CENTS / 100)} is available. That would leave ${formatUsd(data.remainingGapCents / 100)} to cover before fees.`
                              : data.constraint === 'gap'
                                ? `The ${formatUsd(data.gapCents / 100)} gap is the smallest bound. ${formatUsd(data.remainingGapCents / 100)} would remain before fees.`
                                : `Your ${formatUsd(Number(cap ?? 0))} limit stops the proposal here. ${formatUsd(data.remainingGapCents / 100)} would remain before fees.`}
                        </p>
                      ) : (
                        <p className="text-sm text-ink-muted md:text-base">
                          The Guardian takes the smallest of the three — pick a
                          limit and review.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* simplified 20-notch graphic, short legend */}
                  <div className="relative mx-auto mt-5 max-w-xl">
                    <div className="flex gap-1" role="img" aria-label={`Twenty $50 notches: ${earmarkedNotches} earmarked in gold, ${gapNotches} open for the $350 gap`}>
                      {Array.from({ length: totalNotches }, (_, i) => (
                        <div key={i} className="flex flex-1 justify-center">
                          <div
                            className={`h-8 w-full rounded-sm ${
                              i < earmarkedNotches
                                ? 'bg-amber-500'
                                : reviewed && i < earmarkedNotches + proposedNotches
                                  ? 'border-2 border-blue-600 bg-blue-100'
                                  : 'border-2 border-dashed border-ink/30 bg-transparent'
                            }`}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                  <ul className="mx-auto mt-2 flex max-w-xl flex-wrap justify-center gap-x-5 gap-y-1 text-xs text-ink-muted">
                    <li>
                      <span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-amber-500 align-middle" /> gold set aside
                    </li>
                    <li>
                      <span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm border-2 border-blue-600 bg-blue-100 align-middle" /> proposed
                    </li>
                    <li>
                      <span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm border-2 border-dashed border-ink/40 align-middle" /> open gap
                    </li>
                  </ul>

                  <div className="mx-auto mt-4 max-w-xl">
                    <p className="text-center text-sm font-bold text-ink">
                      Maximum to convert this cycle
                    </p>
                    <StageBands
                      options={CAP_OPTIONS.map((id) => ({ id, label: `$${id}` }))}
                      active={cap ?? ''}
                      onSelect={(v) => {
                        setCap(v);
                        setReviewed(false);
                      }}
                      groupLabel="Maximum to convert this cycle"
                      testIdBase="cap"
                    />
                    <div className="mt-3 flex flex-wrap justify-center gap-3">
                      {!reviewed && (
                        <button
                          type="button"
                          disabled={cap === null}
                          onClick={() => setReviewed(true)}
                          className={primaryBtn}
                        >
                          Review my rule
                        </button>
                      )}
                      {reviewed && (
                        <>
                          <button type="button" onClick={() => setBeat('sign')} className={primaryBtn}>
                            See who signs
                          </button>
                          <button type="button" onClick={() => setReviewed(false)} className={secondaryBtn}>
                            Edit my rule
                          </button>
                          <button type="button" onClick={() => setBeat('wallet')} className={secondaryBtn}>
                            Back
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {beat === 'sign' && (
                <div className="grid w-full items-center gap-5 md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
                  <div className="overflow-hidden rounded-2xl shadow-lg md:order-2" style={{ background: '#0d2140' }}>
                    <SigningScene reduced={reduced} />
                  </div>
                  <div className="md:order-1">
                    <h1
                      ref={headingRef}
                      tabIndex={-1}
                      className="mt-2 text-3xl font-bold tracking-tight outline-none md:text-4xl"
                    >
                      The Guardian can propose. Only you can sign.
                    </h1>
                    <p className="mt-4 text-sm text-ink-muted md:text-base">
                      {data.reviewCents === 0
                        ? 'Your rule allowed $0 — nothing should be signed.'
                        : `The ${formatUsd(data.reviewCents / 100)} proposal stays inside your ${cap === null ? 'rule' : `${formatUsd(Number(cap))} rule`}. You read the actual terms on your phone — decline, or sign with the card.`}{' '}
                      <strong className="text-ink">No transaction was requested here.</strong>
                    </p>

                    <div className="mt-4 flex flex-wrap gap-3">
                      <button type="button" onClick={replay} className={primaryBtn}>
                        Replay the story
                      </button>
                      <button type="button" onClick={() => setBeat('decision')} className={secondaryBtn}>
                        Back
                      </button>
                    </div>

                    {offlineOnly && (
                      <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                        Offline mode · no Tangem pairing, wallet read, network diagnostic, or signing request.
                      </p>
                    )}

                    {liveCheck && (
                      <details className="mt-4 text-sm text-ink-muted">
                        <summary className="cursor-pointer font-semibold text-ink">
                          Diagnostic: is sign-in required? (public, anonymous)
                        </summary>
                      <div className="mt-2 space-y-2">
                        <p className="text-xs">
                          A separate, anonymous check of Tangem’s public door —
                          diagnostic only, not an MCP connection and not proof
                          of pairing, balances, or signing.
                        </p>
                        {boundary.state === 'confirmed' && (
                          <p className="text-sm font-bold text-ink">
                            Tangem refused access without a login · HTTP 401.
                            <span className="mt-1 block text-xs font-normal text-ink-muted">
                              Checked {boundary.checkedAt}.
                            </span>
                          </p>
                        )}
                        {boundary.state === 'unexpected' && (
                          <p className="text-sm text-ink-muted">
                            Unexpected response (HTTP {boundary.status ?? '?'}) — treat as unverified.
                          </p>
                        )}
                        {boundary.state === 'unavailable' && (
                          <p className="text-sm text-ink-muted">
                            Live check unavailable. Previously observed from this
                            machine at 20:07 UTC, 26 Nov 2026: HTTP 401 Bearer
                            challenge.
                          </p>
                        )}
                        <button
                          type="button"
                          onClick={runCheck}
                          disabled={boundary.state === 'loading'}
                          className="min-h-tap rounded-xl border-2 border-ink/30 px-4 text-sm font-bold text-ink-muted transition-colors hover:bg-ink/5 disabled:opacity-40"
                        >
                          {boundary.state === 'loading' ? 'Checking…' : 'Check Tangem’s boundary'}
                        </button>
                        <p className="text-xs text-ink-subtle">
                          <a href="https://mcp.tangem.com/" className="underline">mcp.tangem.com</a> — public portal.
                        </p>
                      </div>
                      </details>
                    )}
                  </div>
                </div>
              )}
            </div>
          }
          status={
            <p className="text-sm text-ink-muted">
              {offlineOnly
                ? 'Offline rehearsal · No transaction requested · No Tangem connection.'
                : 'No transaction requested · No live quote.'}
            </p>
          }
        />
      </div>
    </MotionConfig>
  );
}
