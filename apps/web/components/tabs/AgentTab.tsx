/**
 * Guardian tab — the mark as object + journal/bounds inspectors + one CTA.
 * Swaps belong on Shield / Exchange. Conversation lives in Ask Guardian.
 */

import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { press, springPress, springSoft } from "@/lib/motion-tokens";
import { haptics } from "@/lib/haptics";
import { identityAccent } from "@/components/shared/palette";
import { useAgentStatus } from "../../hooks/use-agent-status";
import { useAgentConfig } from "../../hooks/use-agent-config";
import { useExperience } from "../../context/app/ExperienceContext";
import { useNavigation } from "../../context/app/NavigationContext";
import { useAdvisor } from "../../hooks/use-advisor";
import { useStrategy } from "../../context/app/StrategyContext";
import { STRATEGIES } from "../../hooks/useFinancialStrategies";
import { useWalletContext } from "../wallet/WalletProvider";
import type { MultichainPortfolio } from "../../hooks/use-multichain-balances";
import ErrorBoundary from "../ui/ErrorBoundary";
import WalletButton from "../wallet/WalletButton";
import { InstrumentShell } from "../shared/InstrumentShell";
import { InstrumentWait } from "../shared/InstrumentWait";
import { InspectorSheet } from "../shared/InspectorSheet";
import { StatusTier } from "../shared/StatusTier";
import { VerifiedEvidence, VerifiedEvidencePanel } from "../shared/VerifiedEvidence";
import { GuardianMascot } from "../shared/GuardianMascot";
import { formatDuration } from "@/lib/format-duration";
import { useGuardianInstrument } from "@/hooks/use-guardian-instrument";
import { useCurrencyRisk } from "@/hooks/use-currency-risk";
import { useLiveCurrencyRisk } from "@/components/swap/CorridorContext";
import { buildGuardianReplay } from "@/lib/narrative/guardian-replay";
import { GRANT_ELIGIBLE_CHAIN_IDS } from "@/lib/erc7715-client-grant";
import { GuardianObject } from "../agent/GuardianObject";
import { GuardianAllocationReview } from '../agent/GuardianAllocationReview';
import { GuardianBoard } from '../agent/GuardianBoard';
import { GuardianWatchView } from '../agent/GuardianWatchView';
import { boardPriorityFor } from '@/lib/guardian-board';
import { useProofFeed } from "@/hooks/use-proof-feed";
import { usePurchaseCycles } from "@/hooks/use-purchase-cycles";
import { boardEventBeats, guardianBeats, primaryLocalToken } from "@/lib/live-lines";
import { trackFunnelEvent } from "@/lib/analytics";
import { EXPOSURE_LABELS, type Exposure } from '@diversifi/shared/src/config/exposures';
import { resolvePlan } from "@/components/protection-cards/plan-preview";
import { guardianPlanForShield, sameGuardianPlan } from "@/lib/plan-sync";
import { GuardianJournalSheet } from "../agent/GuardianJournalSheet";
import { GuardianCadenceLine } from "../shared/LiveProofCard";
import { LiveLine } from "../shared/LiveLine";
import { beatImpulseForKey, GUARDIAN_BEAT_MOOD } from "@/lib/beat-impulse";
import { useBeatReporter, useInstrumentDwell } from "@/hooks/use-beat-impulse";
import {
  readSnapshot,
  writeSnapshot,
  MIN_SNAPSHOT_AGE_MS,
  formatElapsed,
} from "@/lib/since-last-visit";
import { useDemoMode } from "@/context/app/DemoModeContext";
import { GuardianBoundsSheet } from "../agent/GuardianBoundsSheet";
import { ResearchFundingLine } from "../agent/ResearchFundingLine";
import { GuardianPermissionModal } from "../agent/GuardianPermissionModal";
import { GuardianGrantModal } from "../agent/GuardianGrantModal";
import { useProtectionProfile } from "@/hooks/use-protection-profile";
import dynamic from "next/dynamic";
import type AutomationSettingsType from "../agent/AutomationSettings";

// Notifications & integrations is a leaf preference sheet — load it only
// when the user opens it, never with the Guardian tab.
const AutomationSettings = dynamic(() => import("../agent/AutomationSettings"), {
  ssr: false,
}) as typeof AutomationSettingsType;

/** The walletless teaching example: three decisions the mark performs.
 *  Illustrative only, so none of it names a balance, price, or receipt. */
const EXAMPLE_STEPS = [
  {
    mood: "protective",
    title: "Wait for reliable data",
    line: "No trustworthy reading, so no move.",
    why: "Without reliable wallet balances or market readings, Guardian cannot justify a move, so it stands down instead of guessing.",
  },
  {
    mood: "alert",
    title: "Propose a move",
    line: "Guardian suggests. You sign in Exchange.",
    why: "By default Guardian only proposes. Nothing leaves your wallet until you approve the move in Exchange.",
  },
  {
    mood: "neutral",
    title: "Show the work",
    line: "Real decisions carry dated sources.",
    why: "A real decision lists its dated sources and, when anchored, a receipt. This example is not live, so it has neither.",
  },
] as const;

// W5 (plan.md §12): the board's only walletless affordance was a quiet
// link — this beat is the Guardian naming what the board holds, in the
// line's own grammar. `board-*` classifies as 'settle' → no mood, no
// beat_impulse: a pointer isn't news.
//
// Copy is user-facing: "kept-cents", "mood poll" and "dated events" are
// our internal names for those panels. The beat says what the visitor
// finds, in their words.
const BOARD_POINTER_BEAT = {
  key: "board-reads",
  text: "The board — what each currency kept, what moved it, what people expect",
};

interface AgentTabProps {
  isMiniPay?: boolean;
  isFarcaster?: boolean;
  portfolio?: MultichainPortfolio;
  refreshBalances?: () => Promise<void>;
  onNavigateToFund?: () => void;
}

export default function AgentTab({
  isMiniPay,
  isFarcaster: _isFarcaster,
  portfolio,
  onNavigateToFund,
  refreshBalances,
}: AgentTabProps) {
  const { address } = useWalletContext();
  const {
    isLoading: isStatusLoading,
    statusError,
    initializeAI: retryStatus,
  } = useAgentStatus();
  const { config, updateConfig } = useAgentConfig();
  const { experienceMode } = useExperience();
  const { askAdvisor } = useAdvisor();
  // One-shot hand-off from another instrument (e.g. Shield's gap inspector)
  // — renders once as a context card, then clears so it can't go stale.
  const { guardianContext, clearGuardianContext } = useNavigation();
  const [dismissError, setDismissError] = useState(false);
  // Walletless visitors open on the watch board — the Guardian's
  // capability (gauges, ranked signals) is the first thing seen, not a
  // description of it. The labelled example / own-currency replay lives
  // behind its pill. Connecting resets both below.
  const [example, setExample] = useState(false);
  const [exampleDetails, setExampleDetails] = useState(false);
  // W7 (plan.md §12): the board is a mode of the reading, not a sheet —
  // 'view' swaps the reading to the performed strip, 'sheet' is the deep
  // GuardianBoard deck one tap behind. The walletless tab arrives in
  // 'view': the board is the Guardian's first word.
  const [boardMode, setBoardMode] = useState<"closed" | "view" | "sheet">("view");
  // The verifier is a mode of the same reading slot: the pill transforms
  // the presentation into the on-chain check, the active pill is the way
  // out. Modes transform, never append (§5/§7).
  const [verifyMode, setVerifyMode] = useState(false);
  const [acted, setActed] = useState(false);
  const [step, setStep] = useState(0);
  const reducedMotion = useReducedMotion();
  // Walletless only: replay the visitor's own currency's sharpest drop
  // when the live series has one; otherwise the illustrative example.
  const { currencyCode } = useCurrencyRisk();
  const replayCode = address ? null : currencyCode;
  const live = useLiveCurrencyRisk(replayCode);
  const replay = useMemo(
    () => (replayCode ? buildGuardianReplay(replayCode, live?.series, live?.asOf) : null),
    [replayCode, live],
  );
  const steps = replay ?? EXAMPLE_STEPS;
  const current = steps[step % steps.length];

  // W1 (plan.md §12): the watching layer is walletless — the proof feed is
  // public and the beat/board fallbacks already handle no plan. Connected
  // keeps its own richer beats inside ConnectedAgent.
  const { data: liveFeed } = useProofFeed();
  const watchBeats = useMemo(
    () =>
      guardianBeats({
        records: liveFeed?.recent,
        cycles: [],
        planTokens: [],
        primaryLocalToken: null,
      }),
    [liveFeed],
  );
  const boardOpen = boardMode !== "closed";
  const watchingAlive = !boardOpen && !exampleDetails;
  const watchingResting = watchingAlive && !acted;

  // W7: the board's queue, walletless — same ranking the deck uses.
  const boardEntries = useMemo(
    () => boardPriorityFor({ legs: [], records: liveFeed?.recent }),
    [liveFeed],
  );
  // Dated events the board ranks by, performed as `coming-*` beats —
  // the Guardian noticing what is approaching, on its own timing.
  const eventBeats = useMemo(() => boardEventBeats(), []);

  // W3 (plan.md §12): the Guardian's quiet memory — same snapshot grammar
  // as the corridor line. A beat key the last visit didn't know earns one
  // "Since {elapsed} ·" lead beat; nothing changed → nothing is said.
  const { demoMode } = useDemoMode();
  const isDemo = demoMode.isActive;
  const [returnLead, setReturnLead] = useState<{
    key: string;
    text: string;
  } | null>(null);
  useEffect(() => {
    if (address || isDemo) return;
    const keys = watchBeats.map((b) => b.key);
    const prev = readSnapshot<{ keys?: string[] }>("guardian-watch");
    if (
      prev &&
      Date.now() - prev.at >= MIN_SNAPSHOT_AGE_MS &&
      Array.isArray(prev.value?.keys)
    ) {
      const fresh = watchBeats.find((b) => !prev.value.keys!.includes(b.key));
      if (fresh) {
        setReturnLead({
          key: "return-lead",
          text: `Since ${formatElapsed(prev.at)} · ${fresh.text}`,
        });
      }
    }
    writeSnapshot("guardian-watch", { keys });
  }, [address, isDemo, watchBeats]);
  const lineBeats = [
    ...(returnLead ? [returnLead] : []),
    ...watchBeats,
    ...eventBeats,
    BOARD_POINTER_BEAT,
  ];
  const { beatKey: watchBeatKey, reportBeat: reportWatchBeat } =
    useBeatReporter("guardian");
  const [watchMood, setWatchMood] = useState<
    "alert" | "thinking" | "wince" | null
  >(null);
  const playedWatchBeats = React.useRef(new Set<string>());
  useEffect(() => {
    if (
      !watchBeatKey ||
      !watchingResting ||
      playedWatchBeats.current.has(watchBeatKey)
    ) {
      return;
    }
    const kind = beatImpulseForKey(watchBeatKey) ?? "settle";
    const next = kind === "risk" ? "wince" : GUARDIAN_BEAT_MOOD[kind];
    if (!next) return;
    playedWatchBeats.current.add(watchBeatKey);
    setWatchMood(next);
    trackFunnelEvent("beat_impulse", {
      surface: "guardian_unconnected",
      kind,
    });
    const t = setTimeout(() => setWatchMood(null), 2400);
    return () => clearTimeout(t);
  }, [watchBeatKey, watchingResting]);
  useEffect(() => {
    if (!watchingResting) setWatchMood(null);
  }, [watchingResting]);
  useInstrumentDwell(
    "guardian_unconnected",
    !address && watchingResting,
    acted,
  );
  // Funnel baseline (plan.md §12 W0): one tab-view per mount. The
  // walletless landing is the board, so that is the variant recorded;
  // which example the visitor opens afterwards is its own event.
  const tabViewedRef = React.useRef(false);
  // W5: the pointer beat's impression — once per mount, pairs with
  // `guardian_board_opened` so pointer → open rate is computable.
  const pointerShownRef = React.useRef(false);
  const handleWatchBeat = (key: string) => {
    reportWatchBeat(key);
    if (key === BOARD_POINTER_BEAT.key && !pointerShownRef.current) {
      pointerShownRef.current = true;
      trackFunnelEvent("guardian_board_pointer_shown", {
        state: "unconnected",
      });
    }
  };
  useEffect(() => {
    if (tabViewedRef.current) return;
      tabViewedRef.current = true;
    trackFunnelEvent("guardian_tab_viewed", {
      state: address ? "connected" : "unconnected",
      variant: address ? "object" : "board",
    });
  }, [address]);
  const previousAddress = React.useRef(address);
  useEffect(() => {
    if (previousAddress.current !== address) {
      setDismissError(false);
      setExample(false);
      setExampleDetails(false);
      setBoardMode("closed");
      setVerifyMode(false);
      setActed(false);
      setReturnLead(null);
      setStep(0);
      previousAddress.current = address;
    }
  }, [address]);
  useEffect(() => {
    if (address || !guardianContext?.example) return;
    setBoardMode("closed");
    setVerifyMode(false);
    setExample(true);
    clearGuardianContext();
  }, [address, guardianContext, clearGuardianContext]);

  if (!address) {
    // Unconnected morph (§5 rail 5): the Guardian ITSELF is the object —
    // gaze="pointer" is the sanctioned second surface (WelcomeScreen + AIChat
    // empty state were the first two). One sentence states the object's job;
    // the connect CTA attaches; trust + demo live in the shared status tier.
    const object = (
      <div
        data-testid="guardian-unconnected-object"
        className="instrument-composition is-stacked text-center py-2"
        onPointerDownCapture={() => setActed(true)}
        onFocusCapture={() => setActed(true)}
      >
        <div className="instrument-artifact flex flex-col items-center justify-center">
          {example ? (
            <>
              <motion.button
                type="button"
                data-testid="guardian-example-mark"
                aria-label={`Next example decision, ${step + 1} of ${steps.length}`}
                onClick={() => {
                  haptics.tap();
                  setExampleDetails(false);
                  const next = (step + 1) % steps.length;
                  setStep(next);
                  trackFunnelEvent('guardian_example_stepped', {
                    variant: replay ? 'replay' : 'example',
                    step: String(next),
                  });
                }}
                whileTap={reducedMotion ? undefined : press}
                transition={springPress}
                className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <GuardianMascot
                  size={128}
                  mood={watchMood ?? (boardMode === "view" ? "thinking" : current.mood)}
                  gaze={watchMood ? { x: 0, y: 0.9 } : 'off'}
                  protagonistTab="agent"
                />
              </motion.button>
              <div className="mt-3 flex items-center gap-1.5" aria-hidden="true">
                {steps.map((s, i) => (
                  <motion.span
                    key={s.title}
                    className="h-1.5 rounded-full bg-blue-600"
                    animate={{ width: i === step ? 18 : 6, opacity: i === step ? 1 : 0.3 }}
                    transition={reducedMotion ? { duration: 0 } : springSoft}
                  />
                ))}
              </div>
              <p className="mt-2 text-2xs font-semibold text-ink-muted">Tap Guardian for the next one</p>
            </>
          ) : (
            <GuardianMascot
              size={112}
              mood={watchMood ?? (boardMode === "view" ? "thinking" : "protective")}
              gaze={watchMood ? { x: 0, y: 0.9 } : "pointer"}
              className="mb-3"
              protagonistTab="agent"
            />
          )}
        </div>
        <div className="instrument-reading flex flex-col items-center">
          {verifyMode ? (
            <div data-testid="guardian-verify-view" className="w-full max-w-[340px]">
              <VerifiedEvidencePanel presentation="stage" />
            </div>
          ) : boardMode === "view" ? (
            <GuardianWatchView entries={boardEntries} onOpenFull={() => setBoardMode("sheet")} />
          ) : example ? (
          <div data-testid="guardian-example" className="w-full max-w-[320px]" aria-live="polite">
            <p className="text-2xs font-bold uppercase tracking-wide text-ink-muted">
              {replay ? `Past data replay · ${replayCode} vs USD` : "Example decision · not live"}
            </p>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={step}
                initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                transition={reducedMotion ? { duration: 0 } : { duration: 0.16, ease: "easeOut" }}
              >
                <h2 className="mt-2 text-2xl font-black tracking-tight text-ink">
                  {current.title}
                </h2>
                <p className="mt-2 text-sm text-ink-muted">{current.line}</p>
              </motion.div>
            </AnimatePresence>
            {/* The depth door sits under the decision it explains — the
                Guardian showing its work, not a link at the card's foot. */}
            <button
              type="button"
              data-testid="guardian-example-why"
              onClick={() => {
                haptics.tap();
                setExampleDetails(true);
              }}
              className="link-quiet mt-2 text-2xs"
            >
              Why this decision?
            </button>
          </div>
        ) : (
          <div className="w-full max-w-[320px]">
            <h2 className="text-2xl font-black tracking-tight text-ink">
              Guardian
            </h2>
            <p className="mt-2 text-sm text-ink-muted">
              Your savings stay in your wallet. Guardian proposes moves for you to approve.
            </p>
          </div>
          )}
        <LiveLine
          testId="guardian-live-line"
          beats={lineBeats.map((b) => ({ key: b.key, content: b.text }))}
          alive={watchingAlive}
          onBeatChange={handleWatchBeat}
          className="mt-1 block text-2xs text-ink-muted"
        />
        <div className="mt-4 w-full">
          <WalletButton variant="primary" className="w-full" />
        </div>
        </div>
        {/* The Guardian's presenter control — one segmented row, one slot,
            the same grammar the network control taught. Modes transform the
            reading; the active pill is also the way out, so every mode has
            exactly one exit verb and nothing lingers at the card's foot. */}
        <div
          role="group"
          aria-label="What the Guardian shows"
          className="mt-3 flex items-center justify-center gap-1.5"
        >
          <button
            type="button"
            aria-pressed={boardOpen}
            onClick={() => {
              haptics.tap();
              if (boardOpen) {
                setBoardMode("closed");
                return;
              }
              trackFunnelEvent('guardian_board_opened', { state: 'unconnected' });
              setExampleDetails(false);
              setExample(false);
              setVerifyMode(false);
              setBoardMode("view");
            }}
            className={`min-h-tap rounded-full px-3 text-2xs font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400 ${
              boardOpen
                ? "bg-ink text-surface"
                : "bg-ink/[0.05] text-ink/60 hover:bg-ink/10"
            }`}
          >
            What it watches
          </button>
          <button
            type="button"
            aria-pressed={example}
            onClick={() => {
              haptics.tap();
              if (example) {
                setExampleDetails(false);
                setExample(false);
                setStep(0);
                return;
              }
              setBoardMode("closed");
              setExampleDetails(false);
              setVerifyMode(false);
              setExample(true);
              trackFunnelEvent("guardian_example_opened", {
                variant: replay ? "replay" : "example",
              });
            }}
            className={`min-h-tap rounded-full px-3 text-2xs font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400 ${
              example
                ? "bg-ink text-surface"
                : "bg-ink/[0.05] text-ink/60 hover:bg-ink/10"
            }`}
          >
            {replay ? `Replay ${replayCode}` : "Example decision"}
          </button>
          <button
            type="button"
            aria-pressed={verifyMode}
            onClick={() => {
              haptics.tap();
              if (verifyMode) {
                setVerifyMode(false);
                return;
              }
              setBoardMode("closed");
              setExampleDetails(false);
              setExample(false);
              setVerifyMode(true);
            }}
            className={`min-h-tap rounded-full px-3 text-2xs font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400 ${
              verifyMode ? "bg-ink text-surface" : "bg-ink/[0.05] text-ink/60 hover:bg-ink/10"
            }`}
          >
            Verify evidence
          </button>
        </div>
      </div>
    );

    return (
      <InstrumentShell
        object={object}
        inspectorOpen={exampleDetails || boardMode === "sheet"}
        inspector={
          <InspectorSheet
            selectedId={boardMode === "sheet" ? "board" : exampleDetails ? "example-decision" : null}
            onClose={() =>
              boardMode === "sheet"
                ? setBoardMode("view")
                : setExampleDetails(false)
            }
            title={boardMode === "sheet" ? "What the Guardian watches" : `Why: ${current.title}`}
          >
            {boardMode === "sheet" ? (
              <GuardianBoard legs={[]} records={liveFeed?.recent} />
            ) : (
              <p className="text-sm text-ink-muted">{current.why}</p>
            )}
          </InspectorSheet>
        }
      />
    );
  }

  if (statusError && !dismissError) {
    return (
      <div className="space-y-4 pb-6" role="alert" aria-live="assertive">
        <p className="text-sm text-red-700 dark:text-red-300">
          We couldn&apos;t reach the protection service. Guardian status is
          unavailable right now.
        </p>
        <div className="flex gap-3">
          <button
            onClick={() => retryStatus()}
            className="min-h-tap px-4 bg-red-600 hover:bg-red-700 text-white text-sm font-bold rounded-xl transition-colors"
          >
            Try again
          </button>
          <button
            onClick={() => setDismissError(true)}
            className="min-h-tap px-4 text-sm font-bold rounded-xl border border-gray-200 dark:border-gray-700"
          >
            Continue anyway
          </button>
        </div>
      </div>
    );
  }

  return (
    <ConnectedAgent
      address={address}
      isMiniPay={isMiniPay}
      portfolio={portfolio}
      refreshBalances={refreshBalances}
      onNavigateToFund={onNavigateToFund}
      isStatusLoading={isStatusLoading}
      config={config}
      updateConfig={updateConfig}
      experienceMode={experienceMode}
      askAdvisor={askAdvisor}
      guardianContext={guardianContext}
      clearGuardianContext={clearGuardianContext}
    />
  );
}

/** Connected surface — mounts the instrument hook (and its polling)
 *  only once a wallet exists. */
function ConnectedAgent({
  address,
  isMiniPay,
  portfolio,
  refreshBalances,
  onNavigateToFund,
  isStatusLoading,
  config,
  updateConfig,
  experienceMode,
  askAdvisor,
  guardianContext,
  clearGuardianContext,
}: {
  address: string;
  isMiniPay?: boolean;
  portfolio?: MultichainPortfolio;
  refreshBalances?: () => Promise<void>;
  onNavigateToFund?: () => void;
  isStatusLoading: boolean;
  config?: Parameters<typeof AutomationSettingsType>[0]["config"];
  updateConfig?: (config: any) => void;
  experienceMode: string;
  askAdvisor: ReturnType<typeof useAdvisor>["askAdvisor"];
  guardianContext: ReturnType<typeof useNavigation>["guardianContext"];
  clearGuardianContext: () => void;
}) {
  const g = useGuardianInstrument({ isMiniPay, onNavigateToFund });
  const { navigateToCompare } = useNavigation();
  const { financialStrategy: shieldPlan } = useStrategy();
  const { config: profileConfig } = useProtectionProfile();
  const customPlan = profileConfig.customPlan;
  const shieldPlanName = shieldPlan
    ? STRATEGIES.find((s) => s.id === shieldPlan)?.name ?? null
    : null;
  const guardianAnchor =
    profileConfig.anchorCurrency && Object.hasOwn(EXPOSURE_LABELS, profileConfig.anchorCurrency)
      ? (profileConfig.anchorCurrency as Exposure)
      : null;
  const guardianTarget = guardianPlanForShield({
    planId: shieldPlan,
    valuesPhilosophy: profileConfig.valuesPhilosophy ?? null,
    customPlan,
    riskTolerance: profileConfig.riskTolerance,
    anchorCurrency: guardianAnchor,
  });
  const guardianSynced = sameGuardianPlan(g.vault.vault, guardianTarget);
  const planSyncNeeded = Boolean(guardianTarget && !guardianSynced);
  const [sel, setSel] = useState<"journal" | "bounds" | "settings" | "allocation" | "board" | null>(null);

  // The live line — only facts that already exist: a saved payment cycle
  // the wallet already unlocked (usePurchaseCycles never signs here), a
  // fresh macro beat on a plan currency, or the local leg's watch cadence.
  const { data: liveFeed } = useProofFeed();
  const { cycles: liveCycles } = usePurchaseCycles(address);
  const { legs } = resolvePlan({ strategy: shieldPlan, customPlan });
  const primaryToken = primaryLocalToken(legs);
  const liveBeats = React.useMemo(() => {
    return guardianBeats({
      records: liveFeed?.recent,
      cycles: liveCycles,
      planTokens: legs.map((l) => l.token),
      primaryLocalToken: primaryToken,
    });
  }, [liveFeed, liveCycles, legs, primaryToken]);
  const liveAlive =
    sel === null &&
    !guardianContext &&
    !g.showPermissionModal &&
    !g.isAnalyzing &&
    !g.isRunningLoop &&
    !g.showGrantConfirmModal &&
    !g.showStrategySwitcher;

  const budgetShowing =
    g.hasValidPermission && g.sessionInfo != null && g.dailyLimit > 0;

  const inspectorActive = Boolean(guardianContext) || sel !== null;
  const ctaHidden =
    Boolean(guardianContext) ||
    (sel === "journal" &&
      (g.guardianState === "monitoring" || Boolean(g.pendingMove))) ||
    sel === "bounds" || sel === 'allocation';

  // One CTA per state — the setup/fund action belongs to the object, the
  // monitoring state's CTA opens the journal with a live dry-run.
  const cta: { label: string | null; action: () => void } = (() => {
    // A pending Guardian proposal owns the single CTA — "Review this move"
    // hands it to the Exchange ticket for the user's own signature.
    if (g.pendingMove) {
      return {
        label: g.isReviewingMove ? "Checking live quote…" : "Review this move →",
        action: g.reviewPendingMove,
      };
    }
    if (g.guardianState === "monitoring") {
      return {
        label: "Preview next move",
        action: () => {
          setSel("journal");
          void g.runPreview();
        },
      };
    }
    // idle | funded | authorized (expired limit → renew) — setup lives on
    // the object, not in a sheet. There is no deposit step, so no state's
    // CTA routes to funding; the label always names what the tap does.
    return {
      label: g.copy.cta,
      action: () => g.setShowPermissionModal(true),
    };
  })();

  const object = (
    <div data-testid="guardian-object">
      <ErrorBoundary moduleName="Guardian Status">
        {isStatusLoading ? (
          <InstrumentWait
            label="Reading Guardian state"
            symbol="G"
            color={identityAccent(profileConfig.valuesPhilosophy)}
          />
        ) : (
          <GuardianObject
            guardianState={g.guardianState}
            isAnalyzing={g.isAnalyzing}
            sessionInfo={g.sessionInfo}
            hasValidPermission={g.hasValidPermission}
            dailyLimit={g.dailyLimit}
            latestEvent={g.guardianProofEvents[0] ?? null}
            latestCall={g.latestCall}
            ctaLabel={ctaHidden ? null : cta.label}
            onCta={cta.action}
            onOpenJournal={() => setSel("journal")}
            onOpenBounds={() => setSel("bounds")}
            isAutonomous={g.isAutonomous}
            liveBeats={liveBeats}
            liveAlive={liveAlive}
            attention={liveAlive && !g.pendingMove}
            proposalPending={Boolean(g.pendingMove)}
          />
        )}
        {/* The board — the Guardian's observation desk, quiet link under
            the object like the reading's Ask door on Home. */}
        {!isStatusLoading && (
          <button
            type="button"
            className="link-quiet mt-2"
            onClick={() => {
              trackFunnelEvent('guardian_board_opened', { state: 'connected' });
              setSel("board");
            }}
          >
            What the Guardian watches →
          </button>
        )}
      </ErrorBoundary>
    </div>
  );

  const inspectorTitle = guardianContext
    ? "From your Shield plan"
    : sel === 'allocation'
      ? 'Measured allocation'
    : sel === "board"
      ? "What the Guardian watches"
    : sel === "journal"
      ? "Guardian journal"
      : sel === "settings"
        ? "Notifications & integrations"
        : "Limits & controls";

  return (
    <>
    <InstrumentShell
      object={object}
      inspectorOpen={inspectorActive}
      inspector={
        <InspectorSheet
          selectedId={guardianContext ? "context" : sel}
          onClose={() => (guardianContext ? clearGuardianContext() : setSel(null))}
          title={inspectorTitle}
        >
          {guardianContext ? (
            <>
              <p
                data-testid="guardian-context"
                className="text-sm font-semibold text-gray-900 dark:text-white"
              >
                {guardianContext.summary}
              </p>
              {guardianContext.decisionRef && (() => {
                const ref = guardianContext.decisionRef;
                const kindLabel =
                  ref.kind === "execution" ? "Execution" : ref.kind === "proposal" ? "Proposal" : "Decision";
                const duration = formatDuration(ref.durationMs);
                const when = new Date(ref.capturedAt);
                return (
                  <div
                    data-testid="guardian-decision-ref"
                    className="mt-2 rounded-lg bg-gray-50 dark:bg-gray-900/40 px-3 py-2 text-2xs text-gray-600 dark:text-gray-300 space-y-0.5"
                  >
                    <p className="font-bold text-gray-900 dark:text-white">
                      {kindLabel}
                      {ref.targetToken ? ` · ${ref.targetToken}` : ""}
                    </p>
                    <p className="tabular-nums">
                      {Number.isNaN(when.getTime()) ? ref.capturedAt : when.toLocaleString()}
                      {ref.status ? ` · ${ref.status}` : ""}
                      {duration ? ` · took ${duration}` : ""}
                    </p>
                    {ref.reason && <p>{ref.reason}</p>}
                    {ref.source && (
                      <p className="text-gray-400 dark:text-gray-500">Source: {ref.source}</p>
                    )}
                  </div>
                );
              })()}
              <GuardianCadenceLine />
              <button
                type="button"
                onClick={() => {
                  askAdvisor(guardianContext.prompt, { decisionRef: guardianContext.decisionRef });
                  clearGuardianContext();
                }}
                className="mt-2 min-h-tap w-full rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-3 transition-colors"
              >
                Ask Guardian about this
              </button>
            </>
          ) : sel === 'allocation' ? (
            <GuardianAllocationReview />
          ) : sel === "board" ? (
            <GuardianBoard legs={legs} records={liveFeed?.recent} />
          ) : sel === "journal" ? (
            <GuardianJournalSheet
              sessionInfo={g.sessionInfo}
              events={g.guardianProofEvents}
              anchorByTxHash={g.anchorByTxHash}
              hasValidPermission={g.hasValidPermission}
              isLowOnFunds={g.isLowOnFunds}
              isRunningLoop={g.isRunningLoop}
              loopResult={g.loopResult}
              onNavigateToFund={onNavigateToFund}
              onPreview={() => void g.runPreview()}
              onReviewMove={g.pendingMove ? g.reviewPendingMove : undefined}
              isReviewingMove={g.isReviewingMove}
            />
          ) : sel === "settings" ? (
            <AutomationSettings
              config={config}
              onConfigChange={updateConfig}
            />
          ) : (
            <GuardianBoundsSheet
              hasValidPermission={g.hasValidPermission}
              isAutonomous={g.isAutonomous}
              dailyLimit={g.dailyLimit}
              sessionInfo={g.sessionInfo}
              permissionExpiry={g.permissionExpiry}
              isRunningLoop={g.isRunningLoop}
              onRunNow={() => void g.runNow()}
              loopResult={g.loopResult}
              sessionKeyError={g.sessionKeyError}
              isRevoking={g.isRevoking}
              onRevoke={() => void g.handleRevokePermission()}
              onSetLimit={() => g.setShowPermissionModal(true)}
              vault={g.vault}
              onEditPlanInShield={() => {
                setSel(null);
                navigateToCompare('guardian');
              }}
              shieldPlan={shieldPlan}
              shieldPlanName={shieldPlanName}
              valuesPlanName={
                profileConfig.valuesPhilosophy
                  ? STRATEGIES.find((s) => s.id === profileConfig.valuesPhilosophy)?.name ?? null
                  : null
              }
              planSyncNeeded={planSyncNeeded}
              planSynced={guardianSynced}
              onFollowShieldPlan={
                planSyncNeeded && address && guardianTarget
                  ? () =>
                      void g.vault
                        .updateStrategy(address, guardianTarget.strategy, guardianTarget.allocationPlan)
                        .then((saved) => { if (saved) return g.vault.refresh(address); })
                  : undefined
              }
              walletStableBalanceUSD={g.stableBalanceOnChain.total}
              isMiniPay={isMiniPay}
              onNavigateToFund={onNavigateToFund}
              isOnGrantEligibleChain={g.isOnGrantEligibleChain}
              grantAvailable={g.advancedGrantAvailable}
              grantStatus={g.grantStatus}
              grantError={g.grantError}
              onOpenGrantModal={() => g.setShowGrantConfirmModal(true)}
              onSwitchToGrantChain={() => void g.switchToChain(GRANT_ELIGIBLE_CHAIN_IDS[0])}
              onOpenSettings={() => setSel("settings")}
              onReviewAllocation={guardianSynced ? () => setSel('allocation') : undefined}
              researchFunding={address ? <ResearchFundingLine /> : null}
            />
          )}
        </InspectorSheet>
      }
      portfolio={portfolio ?? undefined}
      onRefresh={refreshBalances}
      status={
        <StatusTier
          trust={<VerifiedEvidence />}
          transition={
            // The budget line already opens the bounds sheet — one
            // destination, one entry point per state.
            experienceMode !== "simple" && !budgetShowing ? (
              <button
                type="button"
                onClick={() => setSel("bounds")}
                className="min-h-tap px-3 text-sm font-semibold text-blue-600 dark:text-blue-400 shrink-0"
              >
                Change limits
              </button>
            ) : undefined
          }
        />
      }
    />

      {/* Daily-limit setup modal — user picks their daily limit BEFORE any signature. */}
      {g.showPermissionModal && (
        <GuardianPermissionModal
          pendingDailyLimit={g.pendingDailyLimit}
          setPendingDailyLimit={g.setPendingDailyLimit}
          DAILY_LIMIT_PRESETS={g.DAILY_LIMIT_PRESETS}
          isChainSupported={g.isChainSupported}
          isLowOnFunds={g.isLowOnFunds}
          hasNonStableButNoStable={g.hasNonStableButNoStable}
          nonStableBalanceOnChain={g.nonStableBalanceOnChain}
          currentChainName={g.currentChainName}
          stableBalanceTotal={g.stableBalanceOnChain.total}
          portfolioLoading={g.portfolio.isLoading}
          isMiniPay={isMiniPay}
          onNavigateToFund={onNavigateToFund}
          switchToChain={g.switchToChain}
          onCancel={() => g.setShowPermissionModal(false)}
          onApprove={g.handleRequestPermission}
        />
      )}

      {/* On-chain (ERC-7715) grant confirmation modal — user must see the
          summary BEFORE MetaMask pops. */}
      {g.showGrantConfirmModal && (
        <GuardianGrantModal
          dailyLimit={g.dailyLimit}
          onCancel={() => g.setShowGrantConfirmModal(false)}
          onContinue={() => {
            g.setShowGrantConfirmModal(false);
            void g.handleGrantAdvanced();
          }}
        />
      )}

    </>
  );
}
