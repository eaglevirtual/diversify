/**
 * Vault Service — Guardian profile + permission-bounded execution.
 *
 * The "vault" record is a per-user Guardian profile (strategy + bookkeeping),
 * NOT a custodial account: savings stay in the user's own wallet and no
 * deposit/withdrawal flow exists. Auto-execution redeems an ERC-7715/7710
 * permission on-chain via the user's own smart account (MetaMask Advanced
 * Permissions); without a configured provider the loop falls back to
 * one-tap proposals the user signs themselves.
 */

import { CELO_TOKEN_ADDRESSES } from '../../config/celo-tokens';
import { baseUnitsToTokenAmount, canonicalCeloTokenSymbol, type UsdPerTokenResolver } from './celo-usd-valuation';

// Types are defined here rather than importing from MongoDB models
// to keep the shared package decoupled from the app's DB layer.
// The API routes bridge between these types and the Mongoose models.

export type VaultStatus = 'active' | 'paused' | 'closed';
export type VaultType = 'circle' | 'erc4626' | 'earn-vault';

export interface VaultAllocation {
  token: string;
  tokenAddress: string;
  amount: string;
  valueUSD: number;
  region: string;
  chainId: number;
  percentage: number;
}

export interface Vault {
  _id: string;
  userAddress: string;
  vaultType: VaultType;
  circleWalletId?: string;
  circleWalletAddress?: string;
  contractAddress?: string;
  strategy: string;
  allocationPlan?: import('../../config/allocation-plans').ExposurePlan;
  status: VaultStatus;
  totalDepositedUSD: number;
  totalWithdrawnUSD: number;
  currentValueUSD: number;
  highWaterMarkUSD: number;
  allocations: VaultAllocation[];
  totalFeesPaidUSD: number;
  feesPendingUSD: number;
  lastFeeChargeAt?: Date;
  lastRebalanceAt?: Date;
  lastDepositAt?: Date;
  lastWithdrawalAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface VaultPermission {
  _id: string;
  vaultId: string;
  userAddress: string;
  sessionKeyAddress: string;
  spendingLimitUSD: number;
  dailyLimitUSD: number;
  allowedActions: string[];
  allowedTokens: string[];
  expiresAt: number;
  autonomyLevel: 'ADVISORY' | 'COPILOT' | 'GUARDIAN';
  chainId: number;
  nonce: string;
  signature: string;
  signedAt?: string;
  spentTodayUSD: number;
  spentDate: string;
  totalSpentUSD: number;
  firstAutoExecutionConfirmed: boolean;
  autoExecuteCycleProtection?: boolean;
  /**
   * ERC-7715 grant context — the delegation authority the session account
   * redeems on the user's own smart account. Absent when the user has not
   * granted Advanced Permissions.
   */
  delegationContext?: {
    context: string;
    delegationManager: string;
    dependencies: { factory: string; factoryData: string }[];
  } | null;
  status: 'active' | 'expired' | 'revoked';
}

export interface VaultTransaction {
  vaultId: string;
  userAddress: string;
  type: 'deposit' | 'withdraw' | 'swap' | 'rebalance' | 'fee_deduction';
  status: 'pending' | 'confirmed' | 'failed';
  chainId: number;
  txHash?: string;
  explorerUrl?: string;
  tokenIn?: string;
  tokenOut?: string;
  amountIn?: string;
  amountOut?: string;
  amountUSD: number;
  executionLayer: 'circle_sdk' | 'direct_rpc' | 'erc7710';
  strategyUsed?: string;
  feeUSD: number;
  feePercentage: number;
  error?: string;
  createdAt?: string;
}

export interface VaultSummary {
  vault: Vault;
  permission: VaultPermission | null;
  recentTransactions: VaultTransaction[];
  allocationByRegion: Record<string, { valueUSD: number; percentage: number }>;
}

export interface RebalanceRecommendation {
  action: 'swap';
  urgency: 'low' | 'medium' | 'high' | 'critical';
  tokenIn: string;
  tokenInAddress: string;
  tokenOut: string;
  tokenOutAddress: string;
  amountIn: string;
  reason: string;
  estimatedAmountUSD: number;
  /**
   * Optional caller-specified authority ceiling for the independently valued
   * input debit. `estimatedAmountUSD` is only a display/fallback estimate;
   * this field, when present, is enforced as a hard bound.
   */
  maxDebitUSD?: number;
}

export interface RebalanceResult {
  vaultId: string;
  executed: number;
  skipped: number;
  failed: number;
  transactions: VaultTransaction[];
  totalFeesUSD: number;
  results: Array<{
    status: 'executed' | 'skipped' | 'failed';
    tokenIn: string;
    tokenOut: string;
    amountUSD: number;
    reason?: string;
    txHash?: string;
    explorerUrl?: string;
    error?: string;
  }>;
}

// ─── Database Bridge Interface ──────────────────────────────────────────
// The API routes implement these by calling Mongoose. This keeps the
// service logic testable without a live MongoDB connection.

export interface VaultStore {
  findVaultByUser(userAddress: string): Promise<Vault | null>;
  findVaultById(vaultId: string): Promise<Vault | null>;
  createVault(data: Omit<Vault, '_id' | 'createdAt' | 'updatedAt'>): Promise<Vault>;
  updateVault(vaultId: string, update: Partial<Vault>): Promise<Vault>;
  findActivePermission(vaultId: string): Promise<VaultPermission | null>;
  createPermission(data: Omit<VaultPermission, '_id'>): Promise<VaultPermission>;
  updatePermission(permissionId: string, update: Partial<VaultPermission>): Promise<void>;
  createTransaction(data: Omit<VaultTransaction, '_id'>): Promise<VaultTransaction>;
  findTransactions(vaultId: string, limit?: number): Promise<VaultTransaction[]>;
  /** Optional idempotency lookup — reject a txHash already recorded. */
  findTransactionByTxHash?(txHash: string): Promise<VaultTransaction | null>;
}

/**
 * Thrown when a user vault action needs a transaction signer and no user
 * smart-account provider is configured. The operator key
 * (VAULT_PRIVATE_KEY) is settlement/ledger infrastructure — it must never
 * sign user vault transactions, so execution fails closed instead of
 * falling back to it.
 */
export class VaultExecutionUnavailableError extends Error {
  constructor(message = 'No user smart-account provider configured — set SMART_ACCOUNT_PROVIDER') {
    super(message);
    this.name = 'VaultExecutionUnavailableError';
  }
}

// ─── Execution Bridge Interface ─────────────────────────────────────────
// Abstracts the execution layer (Circle SDK or smart contract).

export interface VaultExecutor {
  getHoldings(vault: Vault): Promise<VaultAllocation[]>;
  executeSwap(
    vault: Vault,
    tokenInAddress: string,
    tokenOutAddress: string,
    amountIn: string,
    chainId: number
  ): Promise<{ txHash: string; amountOut?: string }>;
}

// ─── Spend accounting ───────────────────────────────────────────────────

/**
 * Actual USD debit of an execution, derived from the real input amount
 * (`amountIn` wei at the funding token's decimals) rather than the
 * caller-supplied `estimatedAmountUSD`.
 *
 * The daily/total spending caps bound how much of the user's money the
 * Guardian can MOVE, and `amountIn` is what actually leaves the wallet — so
 * the cap check and the spend counter must be keyed to it. Trusting the
 * estimate alone let a caller understate the real debit (an `amountIn` worth
 * $50 paired with a $10 estimate) and sail past the signed limit. When
 * `amountIn` is missing or unparseable we fall back to the estimate rather
 * than refusing (the executor will reject a missing amount anyway), but a
 * real debit always wins.
 */
export function usdDebitOfAmountIn(
  tokenIn: string | undefined,
  tokenInAddress: string | undefined,
  amountIn: string | undefined,
  usdPerToken?: number | null,
): number | null {
  const symbol = tokenIn || '';
  const canonical = canonicalCeloTokenSymbol(tokenIn, tokenInAddress);
  const known = canonical ? CELO_TOKEN_ADDRESSES[canonical] : undefined;
  const decimals =
    known?.decimals ??
    (['USDC', 'USDT'].includes(symbol.toUpperCase()) ? 6 : 18);
  const units = baseUnitsToTokenAmount(amountIn, decimals);
  if (units == null) return null;
  if (usdPerToken !== undefined) {
    if (usdPerToken == null || !Number.isFinite(usdPerToken) || usdPerToken <= 0) return null;
    return units * usdPerToken;
  }
  return units;
}

// ─── Service ────────────────────────────────────────────────────────────

export class VaultService {
  private store: VaultStore;
  private executor: VaultExecutor;
  private usdPerTokenResolver?: UsdPerTokenResolver;

  constructor(store: VaultStore, executor: VaultExecutor, usdPerTokenResolver?: UsdPerTokenResolver) {
    this.store = store;
    this.executor = executor;
    this.usdPerTokenResolver = usdPerTokenResolver;
  }

  /**
   * Measure the real input debit in USD. When a resolver is configured, an
   * unpriced token is distinguished from an unparseable amount: unpriced means
   * fail closed, while a missing amount keeps the legacy estimate fallback
   * because the executor will reject the malformed swap anyway.
   */
  private measuredDebitUSD(
    permission: VaultPermission,
    rec: RebalanceRecommendation,
  ): { debitUSD: number | null; unpriced: boolean } {
    let usdPerToken: number | null | undefined;
    if (this.usdPerTokenResolver) {
      usdPerToken = this.usdPerTokenResolver(rec.tokenIn, rec.tokenInAddress, permission.chainId);
      if (usdPerToken == null || !Number.isFinite(usdPerToken) || usdPerToken <= 0) {
        return { debitUSD: null, unpriced: true };
      }
    }
    const measured = usdDebitOfAmountIn(rec.tokenIn, rec.tokenInAddress, rec.amountIn, usdPerToken);
    return {
      debitUSD: measured ?? rec.estimatedAmountUSD ?? 0,
      unpriced: false,
    };
  }

/**
    * Get or create a vault for a user.
    * Defaults to 'circle' type but supports 'earn-vault' for LI.FI Earn integration.
    */
  async getOrCreateVault(
    userAddress: string,
    strategy: string = 'global',
    vaultType: VaultType = 'circle'
  ): Promise<Vault> {
    const existing = await this.store.findVaultByUser(userAddress);
    if (existing) return existing;

    return this.store.createVault({
      userAddress: userAddress.toLowerCase(),
      vaultType,
      strategy,
      status: 'active',
      totalDepositedUSD: 0,
      totalWithdrawnUSD: 0,
      currentValueUSD: 0,
      highWaterMarkUSD: 0,
      allocations: [],
      totalFeesPaidUSD: 0,
      feesPendingUSD: 0,
    });
  }

  /**
   * Execute a rebalance under permission constraints.
   */
  async rebalance(
    vaultId: string,
    recommendations: RebalanceRecommendation[]
  ): Promise<RebalanceResult> {
    const vault = await this.store.findVaultById(vaultId);
    if (!vault) throw new Error('Vault not found');

    const permission = await this.store.findActivePermission(vaultId);
    if (!permission || permission.status !== 'active') {
      return { vaultId, executed: 0, skipped: recommendations.length, failed: 0, transactions: [], totalFeesUSD: 0, results: [] };
    }

    // Check permission expiry
    const now = Math.floor(Date.now() / 1000);
    if (permission.expiresAt > 0 && permission.expiresAt < now) {
      return { vaultId, executed: 0, skipped: recommendations.length, failed: 0, transactions: [], totalFeesUSD: 0, results: [] };
    }

    let executed = 0;
    let skipped = 0;
    let failed = 0;
    const transactions: VaultTransaction[] = [];
    const results: RebalanceResult['results'] = [];
    let totalFeesUSD = 0;

    // Reset daily counter if new day
    const today = new Date().toISOString().slice(0, 10);
    if (permission.spentDate !== today) {
      permission.spentTodayUSD = 0;
      permission.spentDate = today;
    }

    for (const rec of recommendations) {
      // Validate against permission
      const validation = this.validateSwap(permission, rec);
      if (!validation.allowed) {
        skipped++;
        results.push({
          status: 'skipped',
          tokenIn: rec.tokenIn,
          tokenOut: rec.tokenOut,
          amountUSD: rec.estimatedAmountUSD,
          reason: validation.reason,
        });
        continue;
      }

      // The real debit is the input amount (what leaves the wallet), not the
      // caller's estimate — the cap check and counter use it (see
      // usdDebitOfAmountIn). The estimate remains only as the display fallback.
      const debitUSD = this.measuredDebitUSD(permission, rec).debitUSD
        ?? rec.estimatedAmountUSD
        ?? 0;

      // Fees are under review (they presupposed a custodial vault) — none
      // are charged on execution.
      const swapFee = 0;

      const executionChainId = permission.chainId || 42220;
      const explorerBase = executionChainId === 42161 ? 'https://arbiscan.io' : 'https://celoscan.io';

      try {
        const result = await this.executor.executeSwap(
          vault,
          rec.tokenInAddress,
          rec.tokenOutAddress,
          rec.amountIn,
          executionChainId
        );

        const tx: VaultTransaction = {
          vaultId,
          userAddress: vault.userAddress,
          type: 'swap',
          status: 'confirmed',
          chainId: executionChainId,
          txHash: result.txHash,
          explorerUrl: `${explorerBase}/tx/${result.txHash}`,
          tokenIn: rec.tokenIn,
          tokenOut: rec.tokenOut,
          amountIn: rec.amountIn,
          amountOut: result.amountOut,
          amountUSD: debitUSD,
          executionLayer: 'erc7710',
          strategyUsed: 'vault-rebalance',
          feeUSD: swapFee,
          feePercentage: debitUSD > 0 ? (swapFee / debitUSD) * 100 : 0,
        };

        await this.store.createTransaction(tx);
        transactions.push(tx);
        results.push({
          status: 'executed',
          tokenIn: rec.tokenIn,
          tokenOut: rec.tokenOut,
          amountUSD: debitUSD,
          reason: rec.reason,
          txHash: tx.txHash,
          explorerUrl: tx.explorerUrl,
        });

        // Update permission spending
        permission.spentTodayUSD += debitUSD;
        permission.totalSpentUSD += debitUSD;

        executed++;
        totalFeesUSD += swapFee;
      } catch (error) {
        // No configured smart-account provider is a global condition, not a
        // per-swap failure — rethrow so callers record an "execution
        // unavailable" decline instead of journaling N failed swaps.
        if (error instanceof VaultExecutionUnavailableError) throw error;
        failed++;
        const failedTx = await this.store.createTransaction({
          vaultId,
          userAddress: vault.userAddress,
          type: 'swap',
          status: 'failed',
          chainId: executionChainId,
          tokenIn: rec.tokenIn,
          tokenOut: rec.tokenOut,
          amountIn: rec.amountIn,
          amountUSD: rec.estimatedAmountUSD,
          executionLayer: 'erc7710',
          feeUSD: 0,
          feePercentage: 0,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
        transactions.push(failedTx);
        results.push({
          status: 'failed',
          tokenIn: rec.tokenIn,
          tokenOut: rec.tokenOut,
          amountUSD: rec.estimatedAmountUSD,
          reason: rec.reason,
          txHash: failedTx.txHash,
          explorerUrl: failedTx.explorerUrl,
          error: failedTx.error,
        });
      }
    }

    // Update permission spending tracker
    if (executed > 0) {
      await this.store.updatePermission(permission._id, {
        spentTodayUSD: permission.spentTodayUSD,
        spentDate: permission.spentDate,
        totalSpentUSD: permission.totalSpentUSD,
      });

      // Update vault
      await this.store.updateVault(vaultId, {
        lastRebalanceAt: new Date(),
      });
    }

    return { vaultId, executed, skipped, failed, transactions, totalFeesUSD, results };
  }

  /**
   * Get vault summary for UI display.
   */
  async getSummary(vaultId: string): Promise<VaultSummary> {
    const vault = await this.store.findVaultById(vaultId);
    if (!vault) throw new Error('Vault not found');

    const permission = await this.store.findActivePermission(vaultId);
    const transactions = await this.store.findTransactions(vaultId, 20);

    // Aggregate allocation by region
    const allocationByRegion: Record<string, { valueUSD: number; percentage: number }> = {};
    for (const alloc of vault.allocations) {
      if (!allocationByRegion[alloc.region]) {
        allocationByRegion[alloc.region] = { valueUSD: 0, percentage: 0 };
      }
      allocationByRegion[alloc.region].valueUSD += alloc.valueUSD;
      allocationByRegion[alloc.region].percentage += alloc.percentage;
    }

    return { vault, permission, recentTransactions: transactions, allocationByRegion };
  }

  /**
   * Validate a swap against permission constraints.
   */
  private validateSwap(
    permission: VaultPermission,
    rec: RebalanceRecommendation
  ): { allowed: boolean; reason?: string } {
    if (!permission.allowedActions.includes('swap') && !permission.allowedActions.includes('rebalance')) {
      return { allowed: false, reason: 'Swap not in allowed actions' };
    }
    // The acquired (destination) token must be explicitly allowed. Checking
    // tokenIn OR tokenOut was a bypass: tokenIn is always the funding token
    // (cUSD), so an OR check let the agent acquire ANY tokenOut. A wildcard
    // '*' opts into any destination token. Token comparison is
    // case-insensitive to match the guardian-loop gate.
    const allowedTokens = permission.allowedTokens.map((t) => t.toLowerCase());
    const destinationAllowed =
      allowedTokens.includes('*') || allowedTokens.includes(rec.tokenOut.toLowerCase());
    if (!destinationAllowed) {
      return { allowed: false, reason: `Destination token ${rec.tokenOut} not in allowed list` };
    }
    // Cap checks are keyed to the ACTUAL debit (amountIn → USD), not the
    // caller-supplied estimate — an understated estimate must not let the
    // real spend sail past the signed daily/total limits.
    const measuredDebit = this.measuredDebitUSD(permission, rec);
    if (measuredDebit.unpriced) {
      return {
        allowed: false,
        reason: `Cannot verify the USD value of ${rec.tokenIn || 'the funding token'} — failing closed`,
      };
    }
    const debitUSD = measuredDebit.debitUSD ?? 0;
    if (rec.maxDebitUSD !== undefined) {
      if (!Number.isFinite(rec.maxDebitUSD) || rec.maxDebitUSD <= 0) {
        return { allowed: false, reason: 'Invalid maximum debit bound' };
      }
      // Floating-point conversion through a fiat rate can differ by a tiny
      // representation error even when integer token math was floored. Only
      // tolerate that representation noise; a real rate movement still fails.
      if (debitUSD - rec.maxDebitUSD > 1e-9) {
        return {
          allowed: false,
          reason: `Valued debit exceeds the authorized amount ($${debitUSD.toFixed(2)} > $${rec.maxDebitUSD.toFixed(2)})`,
        };
      }
    }
    if (permission.spentTodayUSD + debitUSD > permission.dailyLimitUSD) {
      return {
        allowed: false,
        reason: `Daily limit exceeded ($${permission.spentTodayUSD.toFixed(2)} + $${debitUSD.toFixed(2)} > $${permission.dailyLimitUSD})`,
      };
    }
    if (permission.totalSpentUSD + debitUSD > permission.spendingLimitUSD) {
      return {
        allowed: false,
        reason: `Total spending limit exceeded ($${permission.totalSpentUSD.toFixed(2)} + $${debitUSD.toFixed(2)} > $${permission.spendingLimitUSD})`,
      };
    }
    return { allowed: true };
  }
}
