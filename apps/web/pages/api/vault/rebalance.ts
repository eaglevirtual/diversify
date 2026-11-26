import type { NextApiRequest, NextApiResponse } from 'next';
import dbConnect from '../../../lib/mongodb';
import { vaultStore } from '@/lib/vault/store';
import { smartAccountExecutor } from '@/lib/vault/executor';
import { VaultService, type RebalanceRecommendation } from '@diversifi/shared/src/services/vault/vault.service';
import { buildCeloUsdPerTokenResolver } from '@diversifi/shared/src/services/vault/celo-usd-valuation';
import { requireWalletAuth } from '@/lib/require-wallet-auth';
import { CELO_TOKEN_ADDRESS_BY_SYMBOL } from '@diversifi/shared/src/config/celo-tokens';
import { ChainDetectionService } from '@diversifi/shared/src/services/swap/chain-detection.service';
import { celoExecutionTarget } from '@/lib/target-chain';
import { guardianProposalPrefill } from '@/lib/guardian-proposal-prefill';
import type { SwapPrefill } from '@/context/app/types';
import {
  getGuardianState,
} from '@/lib/vault/guardian-state';
import { Permission } from '../../../models/Permission';

type GuardianLoopStatus = 'ready' | 'executed' | 'partial' | 'blocked' | 'noop' | 'failed';

const rebalanceRateMap = new Map<string, number>();

function buildDemoRecommendation(
  celoTarget: string,
  amountUSD: number,
  reason: string,
): RebalanceRecommendation[] {
  return [{
    action: 'swap',
    urgency: 'high',
    tokenIn: 'cUSD',
    tokenInAddress: CELO_TOKEN_ADDRESS_BY_SYMBOL.cUSD,
    tokenOut: celoTarget,
    tokenOutAddress: CELO_TOKEN_ADDRESS_BY_SYMBOL[celoTarget],
    amountIn: `${Math.max(1, Math.round(amountUSD))}000000000000000000`,
    reason,
    estimatedAmountUSD: Math.max(1, Math.round(amountUSD)),
  }];
}

interface OffRailTarget {
  targetToken: string;
  /** Exchange ticket for the user's own signature; null when no rail holds the token. */
  handoff: SwapPrefill | null;
}

interface ResolvedRecommendations {
  recommendations: RebalanceRecommendation[];
  offRail?: OffRailTarget;
}

async function resolveRecommendations(
  userAddress: string | undefined,
  recommendations: RebalanceRecommendation[],
  dryRun: boolean,
): Promise<ResolvedRecommendations> {
  if (recommendations.length > 0) return { recommendations };
  if (!userAddress) return { recommendations: [] };

  const guardianState = await getGuardianState(userAddress);
  const latestRecommendation = guardianState?.latestRecommendation;
  if (!latestRecommendation?.targetToken) return { recommendations: [] };

  const celoTarget = celoExecutionTarget(
    latestRecommendation.targetToken,
    latestRecommendation.targetChainId,
  );
  if (!celoTarget) {
    return {
      recommendations: [],
      offRail: {
        targetToken: latestRecommendation.targetToken,
        handoff: guardianProposalPrefill(latestRecommendation),
      },
    };
  }

  // Size from the explicit trade notional when present. Fall back to a
  // bounded default — never derive the spend from expectedSavings, which is
  // projected annual purchasing-power preserved, not an amount to spend.
  const fallbackAmount = latestRecommendation.tradeAmountUSD && latestRecommendation.tradeAmountUSD > 0
    ? Math.max(1, Math.min(100, Math.round(latestRecommendation.tradeAmountUSD)))
    : 10;
  const reason = latestRecommendation.oneLiner
    || latestRecommendation.reasoning
    || (dryRun
      ? 'Guardian recommendation converted into a dry-run.'
      : 'Guardian recommendation converted into an execution.');

  return { recommendations: buildDemoRecommendation(celoTarget, fallbackAmount, reason) };
}

function offRailMessage({ targetToken, handoff }: OffRailTarget): string {
  if (!handoff?.toChainId) {
    return `${targetToken} isn't buyable in-app, so Guardian is only watching it.`;
  }
  const chain = ChainDetectionService.getNetworkName(handoff.toChainId);
  return `Guardian executes on Celo only. Review ${targetToken} on ${chain} in Exchange and sign it yourself.`;
}

/**
 * POST /api/vault/rebalance — Agent-triggered rebalance.
 *
 * Replaces the old execute-loop.ts. Key differences:
 *   1. Executes via the user's own smart account under an ERC-7710
 *      delegation — never a custodial wallet, never the operator key
 *   2. Reads from MongoDB Vault model (Guardian profile), not in-memory sessions
 *   3. Validates against persisted ERC-7715 Permission
 *   4. Records every action to Transaction model (audit trail)
 *
 * Body:
 *   { vaultId: "..." }       — rebalance single vault
 *   { userAddress: "0x..." } — rebalance vault for user
 *   { dryRun: true }         — analyze only
 *   { recommendations: [...] } — pre-computed recommendations (from strategy engine)
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  // User-invoked rebalance — the caller must prove they control the wallet.
  // (The autonomous guardian-loop uses VaultService directly under
  // GUARDIAN_LOOP_SECRET, not this route.)
  const auth = requireWalletAuth(req);
  if (!auth) {
    return res.status(401).json({ error: 'Wallet signature required (x-wallet-auth-message / x-wallet-auth-signature headers)' });
  }

  await dbConnect();
  const service = new VaultService(vaultStore, smartAccountExecutor);

  const { vaultId, userAddress, dryRun = false, recommendations = [] } = req.body || {};

  if (userAddress && typeof userAddress === 'string' && userAddress.toLowerCase() !== auth) {
    return res.status(403).json({ error: 'userAddress does not match the authenticated wallet' });
  }

  // Rate limit: max 10 rebalance requests per minute per IP
  const clientIp = (req.headers['x-forwarded-for'] as string)?.split(',')[0] || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const windowKey = `${clientIp}:${Math.floor(now / 60000)}`;
  if (!rebalanceRateMap.has(windowKey)) rebalanceRateMap.set(windowKey, 0);
  const count = rebalanceRateMap.get(windowKey)! + 1;
  rebalanceRateMap.set(windowKey, count);
  // Evict old entries
  for (const [k] of rebalanceRateMap) { if (!k.endsWith(`:${Math.floor(now / 60000)}`)) rebalanceRateMap.delete(k); }
  if (count > 10) {
    return res.status(429).json({ error: 'Rate limit exceeded. Max 10 requests/min.' });
  }

  try {
    let id: string;

    if (vaultId) {
      // vaultId alone must not reach another user's vault — prove ownership.
      const vault = await vaultStore.findVaultById(vaultId);
      if (!vault) return res.status(404).json({ error: 'No vault found' });
      if (vault.userAddress !== auth) {
        return res.status(403).json({ error: 'vaultId belongs to a different wallet' });
      }
      id = vaultId;
    } else {
      const vault = await vaultStore.findVaultByUser(auth);
      if (!vault) return res.status(404).json({ error: 'No vault found for this user' });
      id = vault._id;
    }

    const resolved = await resolveRecommendations(
      auth,
      recommendations as RebalanceRecommendation[],
      dryRun,
    );
    const resolvedRecommendations = resolved.recommendations;
    const timestamp = new Date().toISOString();

    if (resolved.offRail) {
      return res.status(200).json({
        success: true,
        dryRun,
        status: 'noop',
        reasonCode: 'target_not_on_rail',
        message: offRailMessage(resolved.offRail),
        summary: { total: 0, executed: 0, skipped: 0, failed: 0 },
        recommendations: [],
        transactions: [],
        handoff: resolved.offRail.handoff,
        timestamp,
      });
    }
    const summary = await service.getSummary(id);
    const permission = summary.permission;
    const now = Math.floor(Date.now() / 1000);
    const permissionExpired = Boolean(permission && permission.expiresAt > 0 && permission.expiresAt < now);

    if (!permission) {
      const payload = {
        success: false,
        dryRun,
        status: 'blocked',
        reasonCode: 'missing_permission',
        message: 'Guardian needs an active permission before it can act.',
        summary: { total: resolvedRecommendations.length, executed: 0, skipped: resolvedRecommendations.length, failed: 0 },
        recommendations: resolvedRecommendations,
        transactions: [],
        timestamp,
      };
      return res.status(200).json(payload);
    }

    if (permissionExpired) {
      const payload = {
        success: false,
        dryRun,
        status: 'blocked',
        reasonCode: 'permission_expired',
        message: 'Guardian permission has expired. Renew access before running execution again.',
        summary: { total: resolvedRecommendations.length, executed: 0, skipped: resolvedRecommendations.length, failed: 0 },
        recommendations: resolvedRecommendations,
        transactions: [],
        timestamp,
      };
      return res.status(200).json(payload);
    }

    if (resolvedRecommendations.length === 0) {
      const guardianState = await getGuardianState(auth);
      const payload = {
        success: true,
        dryRun,
        status: 'noop',
        reasonCode: guardianState?.latestRecommendation ? 'no_executable_recommendations' : 'missing_recommendation',
        message: guardianState?.latestRecommendation
          ? 'Guardian found no executable swaps for its latest recommendation.'
          : 'Ask Guardian for an analysis first so it has a recommendation to act on.',
        summary: { total: 0, executed: 0, skipped: 0, failed: 0 },
        recommendations: [],
        transactions: [],
        timestamp,
      };
      return res.status(200).json(payload);
    }

    if (dryRun) {
      const payload = {
        success: true,
        dryRun: true,
        vault: summary.vault,
        permission: summary.permission,
        status: 'ready',
        reasonCode: 'dry_run_ready',
        message: `${resolvedRecommendations.length} Guardian action${resolvedRecommendations.length === 1 ? '' : 's'} ready for execution.`,
        summary: {
          total: resolvedRecommendations.length,
          executed: 0,
          skipped: 0,
          failed: 0,
        },
        recommendations: resolvedRecommendations,
        transactions: [],
        timestamp,
      };
      return res.status(200).json(payload);
    }

    // Debit valuation is needed only at the execution boundary. Building it
    // here keeps dry-runs and off-rail handoffs from paying the FX lookup
    // latency, while real execution still fails closed for unpriced funding.
    const usdPerTokenResolver = await buildCeloUsdPerTokenResolver();
    const executionService = new VaultService(vaultStore, smartAccountExecutor, usdPerTokenResolver);
    const result = await executionService.rebalance(id, resolvedRecommendations as RebalanceRecommendation[]);

    // After a successful manual (non-dry-run) execution, mark the permission
    // as firstAutoExecutionConfirmed so the guardian-loop consent gate passes.
    // This is belt-and-suspenders: GUARDIAN-tier grants already set this at
    // permission creation time, but a manual execution also confirms intent.
    if (result.executed > 0 && permission && !permission.firstAutoExecutionConfirmed) {
      await Permission.updateOne(
        { _id: permission._id },
        { $set: { firstAutoExecutionConfirmed: true } },
      ).catch(() => {});
    }

    const executionSummary = {
      total: resolvedRecommendations.length,
      executed: result.executed,
      skipped: result.skipped,
      failed: result.failed,
    };
    const status: GuardianLoopStatus =
      result.executed === resolvedRecommendations.length ? 'executed'
        : result.executed > 0 ? 'partial'
          : result.failed > 0 ? 'failed'
            : 'blocked';
    const reasonCode =
      status === 'executed' ? 'execution_complete'
        : status === 'partial' ? 'partial_execution'
          : status === 'failed' ? 'execution_failed'
            : 'blocked_by_policy';
    const message =
      status === 'executed'
        ? `Guardian executed ${result.executed} action${result.executed === 1 ? '' : 's'} successfully.`
        : status === 'partial'
          ? `Guardian executed ${result.executed} action${result.executed === 1 ? '' : 's'} and skipped or failed ${result.skipped + result.failed}.`
          : status === 'failed'
            ? 'Guardian could not complete the requested action. Review the latest failure details below.'
            : (result.results.find((item) => item.status === 'skipped')?.reason || 'Guardian was blocked by the current permission or policy limits.');

    return res.status(200).json({
      success: true,
      status,
      reasonCode,
      message,
      ...result,
      summary: executionSummary,
      recommendations: resolvedRecommendations,
      timestamp,
    });
  } catch (error: any) {
    if (error?.name === 'VaultExecutionUnavailableError') {
      return res.status(503).json({
        status: 'blocked',
        reasonCode: 'execution_unavailable',
        message: 'Vault execution is unavailable — no smart-account provider configured.',
        error: error.message,
      });
    }
    return res.status(500).json({ status: 'failed', message: error.message, error: error.message });
  }
}
