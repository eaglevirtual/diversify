/**
 * POST /api/agent/guardian-loop
 *
 * The "Never Sleeps" Autonomous Execution Loop.
 * Called by server-side cron every 5 minutes on Hetzner.
 *
 * For each user with an active Guardian permission:
 *   1. Check if there's a pending recommendation in guardian-state
 *   2. Validate: permission not expired, within daily limit, confidence > threshold
 *   3. If all checks pass → auto-execute via /api/vault/rebalance
 *   4. Anchor decision to 0G Storage + persist to Cognee memory
 *   5. Clear the recommendation so it doesn't re-fire
 *
 * Phase 5 (Cycle-Aware Execution): CYCLE_PROTECTION proposals queued by
 * `lib/guardian/cycle-monitor-run.ts` arrive stamped 'manual_review' with no
 * tradeAmountUSD. The cycle-aware branch in the queue iteration below
 * re-projects them as eligible for THIS tick only when:
 *   1. The matching PurchaseCycle is still active + monitoring-enabled and
 *      inside the 14-day auto-execution window.
 *   2. Permission.autoExecuteCycleProtection === true (second-stage consent).
 *
 * Security:
 *   - Protected by GUARDIAN_LOOP_SECRET header (server-to-server only)
 *   - Respects user's signed permission bounds (daily limit, allowed tokens, expiry)
 *   - Never exceeds configured confidence threshold
 *   - Full audit trail in MongoDB transactions + 0G ledger
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import dbConnect from '../../../lib/mongodb';
import { Permission } from '../../../models/Permission';
import { vaultStore } from '@/lib/vault/store';
import {
  claimCycleExecution,
  finishCycleExecution,
  loadCycleForExecution,
  releaseCycleExecutionClaim,
  type CycleExecutionContext,
} from '../../../lib/guardian/cycle-execution';
import { appendDecisionLog, bumpUserActivity, claimExecutionLock, dequeueRecommendation, getGuardianState, pushAnchorHistory, releaseExecutionLock, resolveRecommendationQueue, updateGuardianState, type GuardianAnchorRecord, type GuardianDecisionEntry, type GuardianRecommendationSnapshot } from '@/lib/vault/guardian-state';
import { bumpGlobalActivity, isoWeekKey } from '@/lib/guardian-activity-counter';
import { VaultService, VaultExecutionUnavailableError, type RebalanceRecommendation } from '@diversifi/shared/src/services/vault/vault.service';
import { smartAccountExecutor, getActiveProvider, isAutonomyEligibleChain } from '@/lib/vault/executor';
import { buildCeloUsdPerTokenResolver } from '@diversifi/shared/src/services/vault/celo-usd-valuation';
import { CELO_TOKEN_ADDRESS_BY_SYMBOL } from '@diversifi/shared/src/config/index';
import { cogneeMemoryService } from '@diversifi/shared/src/services/cognee-memory-service';
import { memoryConsolidationService } from '@diversifi/shared/src/services/memory-consolidation-service';
import { recommendationLedgerService } from '@diversifi/shared/src/services/recommendation-ledger.service';
import { deriveLedgerRoutingContextFromVault } from '@diversifi/shared/src/types/strategy';
import { constantTimeEqual } from '@diversifi/shared/src/utils/security';
// Phase 1 (unified Guardian reasoning): the loop's on-chain records compose
// their reasoning through the ONE shared builder so identical facts produce
// identical wording on every surface (docs/internal/guardian-reasoning-service.md §5).
import { decisionToLedgerParams, type GuardianDecisionArtifact } from '@diversifi/shared/src/services/guardian-reasoning';
import { guardianEventBus } from '@/lib/agent/guardian-event-bus';
import { celoExecutionTarget } from '@/lib/target-chain';
import { runCycleMonitor } from '../../../lib/guardian/cycle-monitor-run';
import { zeroGPersistenceService } from '@diversifi/shared-0g/src/services/persistence-service';
import { recordGuardianRun } from '../../../lib/guardian-run-status';

const GUARDIAN_LOOP_SECRET = (() => {
  const secret = process.env.GUARDIAN_LOOP_SECRET;
  if (secret && secret.length > 0) return secret;
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'GUARDIAN_LOOP_SECRET environment variable is required in production. ' +
      'Set it in /home/deploy/diversifi-api-runtime/.env and restart the runtime.',
    );
  }
  console.warn('[guardian-loop] GUARDIAN_LOOP_SECRET not set — using insecure dev fallback. Do NOT use in production.');
  return 'dev-guardian-loop';
})();
const CONFIDENCE_THRESHOLD = parseFloat(process.env.GUARDIAN_CONFIDENCE_THRESHOLD || '0.6');
const MAX_EXECUTIONS_PER_LOOP = 5; // Safety cap per cron tick

/**
 * Decline statuses worth persisting to the user's decision log.
 *
 * These are decisions the user can see and act on (fund the vault, raise the
 * daily limit, confirm auto-mode, review an advisory-only proposal). The
 * transient per-tick skips (execution locks, concurrent claims) are noise and
 * are deliberately excluded — the user cannot act on them, and journaling
 * them would spam the log five times an hour.
 */
const PERSISTED_DECISION_STATUSES = new Set([
  'awaiting_first_confirmation',
  'daily_limit_reached',
  'stale_recommendation',
  'cycle_unavailable',
  'cycle_advisory_only',
  'cycle_outside_permission_bounds',
  'advisory_pending_user_review',
  'no_vault',
  'execution_unavailable',
]);

/**
 * Stable dedupe key for the decision log. Persistent states (exhausted daily
 * budget, awaiting first confirmation, advisory-only proposals) keep ONE live
 * entry that each tick refreshes; one-shot declines (a stale recommendation,
 * a vanished cycle) key by the candidate they declined so the same candidate
 * is never double-journaled.
 */
function decisionLogKey(status: string, candidate?: GuardianRecommendationSnapshot): string {
  if (
    status === 'stale_recommendation' ||
    status === 'cycle_unavailable' ||
    status === 'cycle_advisory_only'
  ) {
    return `${status}:${candidate?.capturedAt || ''}`;
  }
  return status;
}

/**
 * Memory maintenance pass — runs automatic forgetting (sweep) on every tick
 * and memory consolidation on a gated cadence (~every 6h). Both are
 * provider-agnostic and fire-and-forget; a failure for one user never blocks
 * the others or wedges the cron.
 *
 * Consolidation gate: the first 5 minutes of every 6-hour window. The 5-min
 * cron catches this once per window, giving ~4 consolidation passes per user
 * per day. Override the window with `MEMORY_CONSOLIDATION_WINDOW_HOURS`.
 */
const CONSOLIDATION_WINDOW_HOURS = Number(process.env.MEMORY_CONSOLIDATION_WINDOW_HOURS) || 6;
function shouldConsolidateNow(now: number): boolean {
  const windowMs = CONSOLIDATION_WINDOW_HOURS * 3_600_000;
  return Math.floor(now / 60_000) % Math.floor(windowMs / 60_000) < 5;
}

async function runMemoryMaintenance(userAddresses: string[]): Promise<{
  sweepedUsers: number;
  consolidatedUsers: number;
  consolidationWindow: boolean;
  details: Array<{ user: string; sweep?: { swept: number; evicted: number }; consolidation?: any }>;
}> {
  const consolidationWindow = shouldConsolidateNow(Date.now());
  const details: Array<{ user: string; sweep?: { swept: number; evicted: number }; consolidation?: any }> = [];
  let sweepedUsers = 0;
  let consolidatedUsers = 0;

  // De-duplicate — a user with multiple permissions should only be processed once.
  const uniqueUsers = Array.from(new Set(userAddresses));

  for (const userAddress of uniqueUsers) {
    const entry: { user: string; sweep?: { swept: number; evicted: number }; consolidation?: any } = { user: userAddress };

    // Sweep (soft + hard forgetting) — every tick, cheap.
    try {
      const sweep = await cogneeMemoryService.sweepStaleMemories(userAddress);
      if (sweep.swept > 0) {
        sweepedUsers++;
        entry.sweep = { swept: sweep.swept, evicted: sweep.evicted };
      }
    } catch (err: unknown) {
      console.warn(`[guardian-loop] memory sweep failed for ${userAddress}:`, err instanceof Error ? err.message : err);
    }

    // Consolidation — gated to ~every 6h. Uses Qwen long-context when
    // DashScope is available, falls back to the normal chain otherwise.
    if (consolidationWindow) {
      try {
        const consolidation = await memoryConsolidationService.consolidate(userAddress);
        if (consolidation.consolidated) {
          consolidatedUsers++;
          entry.consolidation = {
            provider: consolidation.provider,
            model: consolidation.model,
            statements: consolidation.profileStatements.length,
            evicted: consolidation.evicted,
          };
        }
      } catch (err: unknown) {
        console.warn(`[guardian-loop] memory consolidation failed for ${userAddress}:`, err instanceof Error ? err.message : err);
      }
    }

    if (entry.sweep || entry.consolidation) {
      details.push(entry);
    }
  }

  return { sweepedUsers, consolidatedUsers, consolidationWindow, details };
}

function isTokenAllowed(
  recommendation: GuardianRecommendationSnapshot,
  allowedTokens: string[] | undefined,
): boolean {
  if (!allowedTokens || allowedTokens.length === 0) return true;
  const targetToken = recommendation.targetToken || 'cEUR';
  const allowed = allowedTokens.map((t) => t.toLowerCase());
  return allowed.includes(targetToken.toLowerCase()) || allowed.includes('*');
}

/** True when a recommendation can be auto-executed (not advisory-only). */
function isAutoExecutableCandidate(
  recommendation: GuardianRecommendationSnapshot,
  allowedTokens: string[] | undefined,
): boolean {
  // Only trusted server-side recommendations are eligible for auto-execution.
  // Browser-originated writes are stamped `manual_review` by the HTTP endpoint.
  if (recommendation.executionEligibility !== 'guardian_eligible') return false;
  // A proposal filed by an external agent (MCP) is never the loop's to
  // execute, whatever eligibility it claims — the owner signs it in Exchange.
  if (recommendation.source === 'mcp' || recommendation.origin === 'mcp') return false;
  if ((recommendation.confidence ?? 0) < CONFIDENCE_THRESHOLD) return false;
  if (!recommendation.tradeAmountUSD || recommendation.tradeAmountUSD <= 0) return false;
  // The loop signs Celo swaps only; an off-rail target stays a one-tap proposal.
  if (!celoExecutionTarget(recommendation.targetToken, recommendation.targetChainId)) return false;
  return isTokenAllowed(recommendation, allowedTokens);
}

// Phase 5 helpers (`loadCycleForExecution`, `deriveCycleTargetToken`,
// `CycleExecutionContext`, validity gate, Mento currency set, etc.) live in
// `lib/guardian/cycle-execution.ts` so they're independently unit-testable
// without spinning up the cron runtime.

/**
 * Persist an anchor to BOTH the pointer field and the rolling history, then
 * notify SSE subscribers. Used for successful executions AND failed ones, so
 * the proof feed always reflects the most recent ATTEMPT — a background
 * auto-execution that fails (swap reverted, RPC error, anchor failure) is no
 * longer invisible to the user, who previously only saw a transient entry in
 * the cron response. The state re-read keeps history consistent with anything
 * a parallel writer (e.g. the firecrawl webhook) landed in the meantime.
 */
async function persistAnchorRecord(userAddress: string, anchor: GuardianAnchorRecord): Promise<void> {
  const currentState = await getGuardianState(userAddress);
  const nextHistory = pushAnchorHistory(currentState?.latestAnchors, anchor);
  await updateGuardianState(userAddress, {
    latestAnchor: anchor,
    latestAnchors: nextHistory,
  });
  guardianEventBus.publish({ type: 'anchor', address: userAddress, anchor });
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  // Verify cron secret (server-to-server auth)
  const authHeader = req.headers['x-guardian-secret'] || req.body?.secret;
  if (typeof authHeader !== 'string' || !constantTimeEqual(authHeader, GUARDIAN_LOOP_SECRET)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  // Recording the run outcome must never change the cron's behaviour — if
  // the run-status write itself fails (e.g. Mongo is down), warn and move on.
  async function recordRunSafely(kind: 'loop' | 'heartbeat', args: Parameters<typeof recordGuardianRun>[1]) {
    try {
      await recordGuardianRun(kind, args);
    } catch (err: unknown) {
      console.warn('[guardian-loop] run-status write failed:', err instanceof Error ? err.message : err);
    }
  }

  try {
    await dbConnect();
  } catch (dbError: any) {
    await recordRunSafely('loop', {
      status: 'failed',
      error: `Database unavailable: ${dbError.message}`,
    });
    return res.status(200).json({
      success: false,
      timestamp: new Date().toISOString(),
      error: `Database unavailable: ${dbError.message}`,
      permissionsChecked: 0,
      executionsAttempted: 0,
      executionsSucceeded: 0,
      declinesJournaled: 0,
      results: [],
    });
  }

  const now = Math.floor(Date.now() / 1000);
  const results: Array<{
    userAddress: string;
    action: string;
    status: string;
    reason?: string;
    txHash?: string;
  }> = [];

  /**
   * Decline journal for this tick — one entry per user, then flushed to the
   * per-user decisionLog after the permission loop (bounded, deduped, and
   * surfaced in the journal alongside executed moves).
   */
  const pendingDecisions = new Map<string, GuardianDecisionEntry>();
  /** Candidates examined per user this tick — feeds weekly activityStats. */
  const evaluatedByUser = new Map<string, number>();
  const trackDecline = (
    userAddress: string,
    status: string,
    reason: string,
    candidate?: GuardianRecommendationSnapshot,
  ): void => {
    if (!PERSISTED_DECISION_STATUSES.has(status)) return;
    // First decision for this user wins the tick — later branches in the same
    // user iteration (e.g. several stale candidates) would otherwise journal
    // the whole queue as a wall of near-identical entries.
    if (pendingDecisions.has(userAddress)) return;
    pendingDecisions.set(userAddress, {
      capturedAt: new Date().toISOString(),
      status,
      reason,
      action: 'skip',
      source: candidate?.source,
      targetToken: candidate?.targetToken,
      identityKey: decisionLogKey(status, candidate),
    });
  };

  try {
    // Find all active, non-expired permissions
    const activePermissions = await Permission.find({
      status: 'active',
      $or: [
        { expiresAt: { $gt: now } },
        { expiresAt: 0 }, // never-expiring
      ],
    }).lean();

    let executionCount = 0;
    // Permission debit accounting is independently valued server-side. The
    // resolver fails closed for local stables when no fresh FX rate exists;
    // it never trusts the recommendation caller's estimate.
    const usdPerTokenResolver = await buildCeloUsdPerTokenResolver();

    for (const perm of activePermissions) {
      if (executionCount >= MAX_EXECUTIONS_PER_LOOP) break;

      const userAddress = perm.userAddress;
      const guardianState = await getGuardianState(userAddress);
      const queue = resolveRecommendationQueue(guardianState);
      evaluatedByUser.set(userAddress, queue.length);

      // Skip if no pending recommendation
      if (queue.length === 0) {
        continue;
      }

      // Consent gate: only auto-execute for GUARDIAN-tier permissions.
      // ADVISORY and COPILOT require manual user action.
      // Additionally, require at least one prior manual execution (totalSpentUSD > 0)
      // to confirm the user has actively used the system before we auto-trade.
      if (perm.autonomyLevel !== 'GUARDIAN') {
        // One-tap is the default: the loop never executes for these users.
        // A queued proposal is still journaled as awaiting their review so
        // the "Review this move →" surface can act on it.
        if (queue.length > 0) {
          trackDecline(
            userAddress,
            'advisory_pending_user_review',
            `${queue.length} queued proposal(s) awaiting your approval — nothing moves until you sign`,
            queue[0],
          );
          results.push({
            userAddress,
            action: 'skip',
            status: 'advisory_pending_user_review',
            reason: `${queue.length} queued proposal(s) awaiting your approval — nothing moves until you sign`,
          });
        }
        continue;
      }
      // Autonomy runs only on the ERC-7710 rail (MetaMask Advanced
      // Permissions), and only where that rail actually exists: app-supported
      // ∩ kit-environment chains. When the provider is unconfigured or the
      // permission's chain is ineligible, the proposal stays queued for
      // one-tap review — journaled as pending, never a silent skip.
      const autonomyProvider = getActiveProvider();
      if (!autonomyProvider || !isAutonomyEligibleChain(perm.chainId)) {
        const reason = !autonomyProvider
          ? 'autonomous execution is not configured on this deployment'
          : `chain ${perm.chainId} does not support on-chain-enforced autonomy`;
        trackDecline(
          userAddress,
          'advisory_pending_user_review',
          `Guardian proposed a move, but ${reason} — review and sign it in your wallet`,
          queue[0],
        );
        results.push({
          userAddress,
          action: 'skip',
          status: 'advisory_pending_user_review',
          reason: `Guardian proposed a move, but ${reason} — review and sign it in your wallet`,
        });
        continue;
      }
      if (perm.totalSpentUSD === 0 && !perm.firstAutoExecutionConfirmed) {
        trackDecline(
          userAddress,
          'awaiting_first_confirmation',
          'Permission exists but user has not yet triggered a manual execution or confirmed auto-mode',
        );
        results.push({
          userAddress,
          action: 'skip',
          status: 'awaiting_first_confirmation',
          reason: 'Permission exists but user has not yet triggered a manual execution or confirmed auto-mode',
        });
        continue;
      }

      const today = new Date().toISOString().slice(0, 10);
      const spentToday = perm.spentDate === today ? perm.spentTodayUSD : 0;
      const remainingToday = perm.dailyLimitUSD - spentToday;

      if (remainingToday <= 0) {
        trackDecline(
          userAddress,
          'daily_limit_reached',
          `No daily budget remaining ($${spentToday.toFixed(2)} spent of $${perm.dailyLimitUSD}/day)`,
        );
        results.push({
          userAddress,
          action: 'skip',
          status: 'daily_limit_reached',
          reason: `No daily budget remaining ($${spentToday.toFixed(2)} spent of $${perm.dailyLimitUSD}/day)`,
        });
        continue;
      }

      // Phase 5: resolve the vault strategy EARLY (only for users with a queue)
      // so the cycle-aware branch below can derive the correct chain-aware
      // target token + ledger routing context for APAC profiles.
      // Cheap Mongo read — one extra hit per cron tick per user with a queue
      // (empty-queue users already `continue` above).
      const cycleVault = await vaultStore.findVaultByUser(userAddress);

      // Drop stale items, then select the first auto-executable recommendation.
      // Advisory-only heads (e.g. cycle proposals without tradeAmountUSD) must
      // not block later executable items in the queue.
      let recommendation: GuardianRecommendationSnapshot | null = null;
      let advisoryBlocked = 0;
      // Funding checks for cycle execution use live wallet balances, not the
      // potentially stale allocation snapshot stored on the Guardian profile.
      // A balance-read failure becomes an empty set and therefore advisory-only.
      let liveCycleAllocations: Awaited<ReturnType<typeof smartAccountExecutor.getHoldings>> = [];
      let liveCycleAllocationsLoaded = false;
      // Phase 5: cycle-aware context for CYCLE_PROTECTION executions. null
      // on the generic rebalance path. Carries everything needed to record a
      // cycle-specific on-chain entry without mutating the queued snapshot.
      let cycleExecution: CycleExecutionContext | null = null;
      for (const candidate of queue) {
        const ageMinutes = (Date.now() - new Date(candidate.capturedAt).getTime()) / 60000;
        if (ageMinutes > 60) {
          trackDecline(
            userAddress,
            'stale_recommendation',
            `Recommendation is ${Math.round(ageMinutes)} minutes old (max 60)`,
            candidate,
          );
          results.push({
            userAddress,
            action: 'skip',
            status: 'stale_recommendation',
            reason: `Recommendation is ${Math.round(ageMinutes)} minutes old (max 60)`,
          });
          await dequeueRecommendation(userAddress, candidate.capturedAt).catch(() => {});
          continue;
        }

        // ─── Phase 5: cycle-aware branch ────────────────────────────
        // Detect CYCLE_PROTECTION BEFORE the generic eligibility check.
        // The cycle-monitor enqueues proposals with executionEligibility
        // 'manual_review' and no tradeAmountUSD — the generic path would
        // skip them forever. When the user has opted in to cycle
        // auto-execution AND the matching PurchaseCycle is still active
        // + within window, re-project the candidate as eligible for THIS
        // tick only (drawer still sees the original advisory contract).
        if (
          candidate.source === 'cycle-monitor' &&
          candidate.action === 'CYCLE_PROTECTION' &&
          candidate.cycleId
        ) {
          if (!liveCycleAllocationsLoaded) {
            liveCycleAllocationsLoaded = true;
            if (cycleVault) {
              try {
                liveCycleAllocations = await smartAccountExecutor.getHoldings(cycleVault);
              } catch {
                liveCycleAllocations = [];
              }
            }
          }
          const cycleLoad = await loadCycleForExecution(
            userAddress,
            candidate.cycleId,
            {
              chainId: perm.chainId,
              allocations: liveCycleAllocations,
            },
          );
          if (cycleLoad.kind === 'transient') {
            // Mongo hiccup — leave the queue entry alone, no execution. The
            // cycle-monitor will re-propose on its next tick; dropping here
            // would lose the user's drawer visibility until that re-propose.
            continue;
          }
          if (cycleLoad.kind === 'stale') {
            // Stale cycle — drop with a specific reason the user can act on.
            trackDecline(
              userAddress,
              'cycle_unavailable',
              'PurchaseCycle no longer active, monitoring disabled, or outside the 14-day auto-execution window',
              candidate,
            );
            results.push({
              userAddress,
              action: 'skip',
              status: 'cycle_unavailable',
              reason: 'PurchaseCycle no longer active, monitoring disabled, or outside the 14-day auto-execution window',
            });
            await dequeueRecommendation(userAddress, candidate.capturedAt).catch(() => {});
            continue;
          }
          if (cycleLoad.kind === 'unsupported') {
            advisoryBlocked += 1;
            trackDecline(
              userAddress,
              'cycle_advisory_only',
              cycleLoad.reason,
              candidate,
            );
            results.push({
              userAddress,
              action: 'skip',
              status: 'cycle_advisory_only',
              reason: cycleLoad.reason,
            });
            continue;
          }
          // 'ready'
          if (!perm.autoExecuteCycleProtection) {
            // Don't drop, don't pick — leave as advisory so the drawer keeps
            // surfacing the cycle proposal for manual review.
            advisoryBlocked += 1;
            continue;
          }
          const cycleCtx = cycleLoad.context;
          // Re-project as eligible for this tick. The queued snapshot stays
          // untouched so its `open_cycle_review` contract is unchanged.
          recommendation = {
            ...candidate,
            executionEligibility: 'guardian_eligible',
            tradeAmountUSD: cycleCtx.protectionAmountUsd,
            targetToken: cycleCtx.targetToken,
            confidence: cycleCtx.daysUntil <= 7 ? 0.75 : 0.6,
          };
          if (!isAutoExecutableCandidate(recommendation, perm.allowedTokens)) {
            recommendation = null;
            advisoryBlocked += 1;
            continue;
          }
          const remainingTotal = perm.spendingLimitUSD - perm.totalSpentUSD;
          const allowedActions = perm.allowedActions ?? [];
          if (
            cycleCtx.protectionAmountUsd > remainingToday ||
            cycleCtx.protectionAmountUsd > remainingTotal ||
            (!allowedActions.includes('swap') && !allowedActions.includes('rebalance'))
          ) {
            recommendation = null;
            advisoryBlocked += 1;
            trackDecline(
              userAddress,
              'cycle_outside_permission_bounds',
              'The capped payment-protection amount does not fit the signed action, daily, and total permission bounds',
              candidate,
            );
            results.push({
              userAddress,
              action: 'skip',
              status: 'cycle_outside_permission_bounds',
              reason: 'The capped payment-protection amount does not fit the signed action, daily, and total permission bounds',
            });
            continue;
          }
          cycleExecution = cycleCtx;
          break;
        }

        if (isAutoExecutableCandidate(candidate, perm.allowedTokens)) {
          recommendation = candidate;
          break;
        }
        advisoryBlocked += 1;
      }

      if (!recommendation) {
        if (advisoryBlocked > 0) {
          trackDecline(
            userAddress,
            'advisory_pending_user_review',
            `${advisoryBlocked} queued proposal(s) require manual review (no auto-executable trade amount)`,
          );
          results.push({
            userAddress,
            action: 'skip',
            status: 'advisory_pending_user_review',
            reason: `${advisoryBlocked} queued proposal(s) require manual review (no auto-executable trade amount)`,
          });
        }
        continue;
      }

      const tradeAmountUSD = cycleExecution
        ? recommendation.tradeAmountUSD!
        : Math.min(recommendation.tradeAmountUSD!, remainingToday);
      const confidence = recommendation.confidence ?? 0;

      if (tradeAmountUSD < 1) {
        trackDecline(
          userAddress,
          'daily_limit_reached',
          `Remaining daily budget $${remainingToday.toFixed(2)} below $1 minimum trade size`,
          recommendation,
        );
        results.push({
          userAddress,
          action: 'skip',
          status: 'daily_limit_reached',
          reason: `Remaining daily budget $${remainingToday.toFixed(2)} below $1 minimum trade size`,
        });
        continue;
      }

      // Check if target token is allowed (also enforced in isAutoExecutableCandidate)
      const targetToken = recommendation.targetToken || 'cEUR';

      // ─── All checks passed — EXECUTE ─────────────────────────────────
      const service = new VaultService(vaultStore, smartAccountExecutor, usdPerTokenResolver);
      // The vault ref was already resolved earlier (for cycle-aware routing).
      // Reuse it for the rebalance execution; only fall back to a fresh fetch
      // if it was never resolved (queue was empty at the top of the loop).
      const vault = cycleVault ?? (await vaultStore.findVaultByUser(userAddress));
      if (!vault) {
        trackDecline(userAddress, 'no_vault', 'No Guardian profile found for this user — set a strategy to enable Guardian moves');
        results.push({ userAddress, action: 'skip', status: 'no_vault' });
        continue;
      }

      // Atomically claim the per-user execution lock so two overlapping cron
      // ticks (e.g. a slow tick still running when the next fires) cannot
      // double-execute the same recommendation. The recommendation is only
      // cleared AFTER a successful swap, so without this lock the window
      // between rebalance() and the clear is a double-spend risk.
      const lockToken = await claimExecutionLock(userAddress, recommendation.capturedAt);
      if (!lockToken) {
        results.push({
          userAddress,
          action: 'skip',
          status: 'locked',
          reason: 'Another execution is already in progress for this user',
        });
        continue;
      }

      let cycleClaimed = false;
      let cycleExecutionFinished = false;
      if (cycleExecution) {
        cycleClaimed = await claimCycleExecution(userAddress, cycleExecution.cycle._id);
        if (!cycleClaimed) {
          await dequeueRecommendation(userAddress, recommendation.capturedAt).catch(() => {});
          await releaseExecutionLock(userAddress, lockToken).catch(() => {});
          results.push({
            userAddress,
            action: 'skip',
            status: 'cycle_already_claimed',
            reason: 'This purchase cycle already has an execution attempt',
          });
          continue;
        }
      }

      // Idempotency gate: atomically dequeue THIS exact recommendation before
      // executing. If a slow rebalance() overran the lock's staleness window
      // and a second tick reclaimed the lock, that tick finds the
      // recommendation already gone and skips here — so the same recommendation
      // can never execute twice, and a swap that may have landed on-chain
      // before a post-submit failure is never blindly retried.
      const claimed = await dequeueRecommendation(userAddress, recommendation.capturedAt).catch(() => false);
      if (!claimed) {
        if (cycleExecution && cycleClaimed) {
          await releaseCycleExecutionClaim(userAddress, cycleExecution.cycle._id).catch(() => {});
        }
        await releaseExecutionLock(userAddress, lockToken).catch(() => {});
        results.push({
          userAddress,
          action: 'skip',
          status: 'already_claimed',
          reason: 'Recommendation already claimed by a concurrent execution',
        });
        continue;
      }

      // Everything after the lock claim runs inside try/finally so the lock
      // is always released — including the wei math and rec construction
      // below, which would otherwise leak the lock until the staleness
      // window if they threw.
      const execStartedAt = Date.now();
      try {
        // Generic cUSD funding is 18 decimals. Convert the USD notional to base units
        // via integer micro-USD math (6 dp) to keep cent precision without
        // float drift at 18 decimals. floor() so we never round UP past the
        // daily limit. Local-stable cycle executions instead carry an exact
        // token-denominated input derived from the fresh FX conversion in
        // deriveCycleExecutionPlan — never a USD-as-local-token substitution.
        const executionPlan = cycleExecution?.executionPlan;
        const amountInBaseUnits = executionPlan?.amountIn
          ?? (BigInt(Math.floor(tradeAmountUSD * 1_000_000)) * 1_000_000_000_000n).toString();

        const rebalanceRecs: RebalanceRecommendation[] = [{
          action: 'swap',
          urgency: 'high',
          tokenIn: executionPlan?.tokenIn ?? 'cUSD',
          tokenInAddress: executionPlan?.tokenInAddress ?? CELO_TOKEN_ADDRESS_BY_SYMBOL.cUSD,
          tokenOut: executionPlan?.tokenOut ?? targetToken,
          tokenOutAddress: executionPlan?.tokenOutAddress ?? CELO_TOKEN_ADDRESS_BY_SYMBOL[targetToken],
          amountIn: amountInBaseUnits,
          // Phase 5: cycle-aware executions carry their own reasoning copy
          // ("Auto-protected KES→USD cycle: ...") so the proof feed tells a
          // supplier-payment story rather than a generic rebalance story.
          reason: cycleExecution
            ? cycleExecution.reasoning
            : (recommendation.oneLiner || `Guardian auto-execute: ${recommendation.reasoning || 'AI-recommended rebalance'}`),
          estimatedAmountUSD: tradeAmountUSD,
          maxDebitUSD: tradeAmountUSD,
        }];

        const result = await service.rebalance(vault._id, rebalanceRecs);

        if (result.executed > 0) {
          executionCount++;
          const txHash = result.results?.[0]?.txHash || '';

          if (cycleExecution) {
            await finishCycleExecution(userAddress, cycleExecution.cycle._id, {
              status: 'executed',
              txHash,
            });
            cycleExecutionFinished = true;
          }

          results.push({
            userAddress,
            action: 'executed',
            status: 'success',
            txHash,
            reason: recommendation.oneLiner,
          });

          // (The recommendation was already atomically dequeued before
          // execution by the idempotency gate above, so it can't re-fire.)

          // Anchor to 0G RecommendationLedger on-chain and persist the
          // observable status. Awaited so a failure is recorded, not
          // swallowed — the Guardian proof feed surfaces this status.
          //
          // Phase 1 (unified reasoning): the reasoning text is composed by
          // the ONE shared builder from the decision artifact. The loop's
          // execution body (cycle dates, amounts, one-liner) is an execution
          // fact, passed through `bodyOverride`; market signals the loop
          // didn't observe are simply absent from its signal bundle — so no
          // surface ever quotes a source it didn't measure.
          const loopDecision: GuardianDecisionArtifact = {
            surface: 'guardian-loop',
            recordKind: cycleExecution ? 'cycle-execution' : 'autonomous-execution',
            draft: {
              // Phase 5: cycle-aware executions stamp the distinct
              // `CYCLE_PROTECTION` action so on-chain history is grep-able
              // separately from generic AUTONOMOUS_REBALANCE entries.
              action: cycleExecution ? 'CYCLE_PROTECTION' : 'AUTONOMOUS_REBALANCE',
              targetToken,
              confidence, // Contract uses basis points (mapped below)
              reasoning: cycleExecution
                ? cycleExecution.reasoning
                : (recommendation.oneLiner || recommendation.reasoning || 'Guardian auto-execution'),
            },
            signals: [],
          };
          const anchorParams = decisionToLedgerParams(loopDecision);
          const anchor = await recommendationLedgerService.recordRecommendation({
            user: userAddress,
            ...anchorParams,
            evidenceCid: '', // Will be populated if 0G Storage upload precedes
            settlementTxHash: txHash,
            routingContext: cycleExecution ? undefined : deriveLedgerRoutingContextFromVault(vault.strategy),
          });

          // Mirror to 0G evidence anchor (fire-and-forget). This creates a
          // cross-chain verifiable reference on 0G mainnet — the evidence
          // layer — alongside the primary settlement chain recording above.
          // Same decision artifact, `evidence-mirror` record kind: the
          // mirror reference line is builder-composed too.
          recommendationLedgerService.mirrorRecommendationToZeroG({
            user: userAddress,
            ...decisionToLedgerParams(
              loopDecision,
              {
                actionOverride: 'EVIDENCE_MIRROR',
                mirrorBody: `Evidence anchor for ${anchor.status} rec on chain ${anchor.chainId}: ${recommendation.oneLiner || recommendation.reasoning || ''}`,
              },
            ),
            evidenceCid: '',
            settlementTxHash: anchor.status === 'failed' ? '' : anchor.txHash,
          }).catch((mirrorErr) => {
            console.warn(`[guardian-loop] 0G mirror failed for ${userAddress}: ${mirrorErr.message}`);
          });

          // Persist the new anchor to BOTH the pointer field and the
          // rolling history (and notify SSE subscribers). The pointer is the
          // single-source-of-truth for callers that only need the most recent
          // entry; the history powers the proof feed's "last N" surface.
          const newAnchor: GuardianAnchorRecord = {
            status: anchor.status,
            txHash: anchor.status === 'failed' ? undefined : anchor.txHash,
            explorerUrl: anchor.status === 'failed' ? undefined : anchor.explorerUrl,
            id: anchor.status === 'anchored' ? anchor.id : undefined,
            error: anchor.status === 'failed' ? anchor.error : undefined,
            evidenceUploaded: anchor.status === 'failed' ? undefined : anchor.evidenceUploaded,
            capturedAt: new Date().toISOString(),
            durationMs: Date.now() - execStartedAt,
          };
          await persistAnchorRecord(userAddress, newAnchor);
          // Global weekly telemetry: one attempted execution + its measured
          // duration. Fire-and-forget; telemetry never gates the loop.
          bumpGlobalActivity({
            executions: 1,
            durationMs: newAnchor.durationMs,
          }).catch(() => {});

          // Per-cycle 0G DA snapshot of the full Guardian state.
          // Awaited so the checkpoint result is recorded, not fire-and-forget.
          try {
            const currentState = await getGuardianState(userAddress);
            if (currentState) {
              const { cid } = await zeroGPersistenceService.snapshotGuardianState(
                userAddress,
                currentState as unknown as Record<string, unknown>,
              );
              await updateGuardianState(userAddress, {
                latestDaSnapshot: { cid, anchoredAt: new Date().toISOString() },
              });
            }
          } catch (snapshotErr: any) {
            console.warn(
              `[guardian-loop] DA snapshot failed for ${userAddress}:`,
              snapshotErr.message,
            );
            await updateGuardianState(userAddress, {
              latestDaSnapshot: { error: snapshotErr.message, anchoredAt: new Date().toISOString() },
            }).catch(() => {});
          }

          if (txHash) {
            guardianEventBus.publish({
              type: 'execution',
              address: userAddress,
              txHash,
              status: 'confirmed',
            });
          }

          // No implicit memory write: Guardian memory is opt-in — the
          // execution anchor above is the record.

        } else {
          const failureReason = result.results?.[0]?.reason || 'Unknown execution failure';
          if (cycleExecution) {
            await finishCycleExecution(userAddress, cycleExecution.cycle._id, {
              status: 'failed',
              error: failureReason,
            }).catch(() => {});
            cycleExecutionFinished = true;
          }
          results.push({
            userAddress,
            action: 'attempted',
            status: 'execution_failed',
            reason: failureReason,
          });
          // Surface the failed attempt in the proof feed so the user sees that
          // a background auto-execution was tried and did not land.
          await persistAnchorRecord(userAddress, {
            status: 'failed',
            error: failureReason,
            capturedAt: new Date().toISOString(),
            durationMs: Date.now() - execStartedAt,
          }).catch(() => {});
        }
      } catch (execError: any) {
        if (cycleExecution && cycleClaimed && !cycleExecutionFinished) {
          await finishCycleExecution(userAddress, cycleExecution.cycle._id, {
            status: 'failed',
            error: execError.message,
          }).catch(() => {});
          cycleExecutionFinished = true;
        }
        if (execError instanceof VaultExecutionUnavailableError) {
          // No user smart-account provider — a recorded decline, not a crash
          // or a silent skip. The operator key never substitutes (fail closed).
          trackDecline(
            userAddress,
            'execution_unavailable',
            'Vault execution unavailable — no user smart-account provider configured',
            recommendation,
          );
          results.push({
            userAddress,
            action: 'skip',
            status: 'execution_unavailable',
            reason: 'Vault execution unavailable — no smart-account provider configured',
          });
          continue;
        }
        results.push({
          userAddress,
          action: 'attempted',
          status: 'error',
          reason: execError.message,
        });
        // Surface the errored attempt in the proof feed too (e.g. RPC failure,
        // anchor write throw) so a silent background failure is still visible.
        await persistAnchorRecord(userAddress, {
          status: 'failed',
          error: execError.message,
          capturedAt: new Date().toISOString(),
          durationMs: Date.now() - execStartedAt,
        }).catch(() => {});
      } finally {
        // Always release the lock so a failed tick doesn't wedge the user
        // until the staleness window elapses. Pass the token so we only
        // release the lock we own — if a stale-reclaim handed it to another
        // tick mid-flight, this becomes a no-op instead of clobbering theirs.
        await releaseExecutionLock(userAddress, lockToken).catch(() => {});
      }
    }

    // Flush this tick's decline journal into each user's decisionLog. The
    // log is bounded + deduped server-side (appendDecisionLog); failures here
    // must never wedge the loop, so this is fire-and-forget with a warn.
    const declinesJournaled = pendingDecisions.size;
    if (pendingDecisions.size > 0) {
      await Promise.allSettled(
        [...pendingDecisions.entries()].map(([userAddress, entry]) =>
          Promise.resolve()
            .then(() => appendDecisionLog(userAddress, entry))
            .catch((err: unknown) => {
              console.warn(
                `[guardian-loop] decision-log write failed for ${userAddress}:`,
                err instanceof Error ? err.message : err,
              );
            }),
        ),
      );
    }

    // Weekly per-user counters (while-you-were-away line) + global tick
    // telemetry. Both are fire-and-forget: a counter failure never wedges
    // the loop, and a never-bumped user simply sees no activity line.
    const activityWeek = isoWeekKey();
    await Promise.allSettled(
      [...evaluatedByUser.entries()].map(([userAddress, evaluated]) => {
        const executed = results.filter(
          (r) => r.userAddress === userAddress && (r.action === 'executed' || r.action === 'attempted'),
        ).length;
        const declined = pendingDecisions.has(userAddress) ? 1 : 0;
        if (evaluated === 0 && executed === 0 && declined === 0) return Promise.resolve();
        return Promise.resolve().then(() =>
          bumpUserActivity(userAddress, { evaluated, executed, declined }, activityWeek),
        );
      }),
    );
    bumpGlobalActivity({
      checks: activePermissions.length,
      declines: declinesJournaled,
    }).catch(() => {});

    let cycleMonitor: Awaited<ReturnType<typeof runCycleMonitor>> | null = null;
    try {
      cycleMonitor = await runCycleMonitor();
    } catch (cycleErr: unknown) {
      console.warn(
        '[guardian-loop] cycle-monitor tick failed:',
        cycleErr instanceof Error ? cycleErr.message : cycleErr,
      );
    }

    // Memory maintenance pass — automatic forgetting + consolidation.
    // Runs for every active user. Sweep is cheap (one search + a few deletes)
    // so it runs every tick. Consolidation is heavier (an LLM call) so it's
    // gated to the first 5 minutes of every 6-hour window — the 5-min cron
    // catches it once per window, giving ~4 consolidation passes per user
    // per day. Both are fire-and-forget; failures never wedge the loop.
    const memoryMaintenance = await runMemoryMaintenance(
      activePermissions.map(p => p.userAddress).filter(Boolean) as string[]
    );

    // Terminal run record for /api/agent/status. An attempted-but-failed
    // execution degrades the run even though the tick completed; a tick that
    // found nobody to act for is a healthy idle, not an outage.
    const attemptsFailed = results.some(r => r.action === 'attempted');
    const runStatus = attemptsFailed
      ? 'degraded'
      : activePermissions.length === 0 && results.length === 0
        ? 'idle'
        : 'ok';
    await recordRunSafely('loop', {
      status: runStatus,
      summary: {
        permissionsChecked: activePermissions.length,
        executionsAttempted: results.filter(r => r.action === 'executed' || r.action === 'attempted').length,
        executionsSucceeded: results.filter(r => r.status === 'success').length,
        declinesJournaled,
        resultsCount: results.length,
      },
    });

    return res.status(200).json({
      success: true,
      timestamp: new Date().toISOString(),
      permissionsChecked: activePermissions.length,
      executionsAttempted: results.filter(r => r.action === 'executed' || r.action === 'attempted').length,
      executionsSucceeded: results.filter(r => r.status === 'success').length,
      declinesJournaled,
      cycleMonitor,
      memoryMaintenance,
      results,
    });
  } catch (error: any) {
    await recordRunSafely('loop', {
      status: 'failed',
      error: error.message,
    });
    return res.status(500).json({
      success: false,
      error: error.message,
      timestamp: new Date().toISOString(),
    });
  }
}
