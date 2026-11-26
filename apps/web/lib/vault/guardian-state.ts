import dbConnect from '@/lib/mongodb';
import { GuardianState } from '@/models/GuardianState';
import type { GuardianRecommendationContract } from '@diversifi/shared/src/types/guardian-protection';

export interface GuardianRecommendationSnapshot {
  capturedAt: string;
  source: 'advisor-analysis' | 'proactive-yield' | 'cycle-monitor' | 'firecrawl-webhook' | 'mcp';
  /** Who filed this item — the loop or an external agent via the MCP endpoint. */
  origin?: 'guardian-loop' | 'mcp';
  action?: string;
  targetToken?: string;
  /** Executable chain the target token lives on (validated server-side). */
  targetChainId?: number;
  oneLiner?: string;
  reasoning?: string;
  /** Purchase-cycle monitor — dedupe key when source is cycle-monitor */
  cycleId?: string;
  paymentDate?: string;
  localCurrency?: string;
  /** USD obligation for purchase-cycle protection (distinct from tradeAmountUSD) */
  targetAmountUsd?: number;
  /** Optional per-payment protection ceiling; absence means the payment amount itself. */
  maxProtectionAmountUsd?: number;
  contract?: GuardianRecommendationContract;
  /**
   * Notional size of the swap in USD — the amount actually spent. This is
   * distinct from `expectedSavings` (projected annual purchasing-power
   * preserved). The Guardian loop sizes trades and accounts against the
   * daily limit using THIS field, never `expectedSavings`.
   */
  tradeAmountUSD?: number;
  expectedSavings?: number;
  /**
   * Stable identity key stamped at enqueue time so the atomic pipeline
   * update can dedup by key without a separate read. Computed by
   * `recommendationIdentityKey()`.
   */
  identityKey?: string;
  confidence?: number;
  riskLevel?: string;
  /**
   * Whether this recommendation may be auto-executed by the Guardian loop.
   * Browser-originated writes via the HTTP endpoint are always stamped
   * `manual_review` — only trusted server-side writers (cron, firecrawl
   * webhook, cycle-monitor) may set `guardian_eligible`. The Guardian loop
   * checks this field before auto-executing; a client-fabricated item with
   * high confidence and a trade amount is still never auto-executed.
   */
  executionEligibility?: 'manual_review' | 'guardian_eligible';
  protocol?: string;
  chain?: string;
  marketSymbol?: string;
  apy?: number;
  tvl?: number;
  researchEvidence?: {
    summary?: string;
    bundle?: {
      confidence: number;
      agreementScore: number;
      freshnessScore: number;
      averageReputation: number;
      sourceCount: number;
    };
    sources?: Array<{
      sourceId: string;
      label: string;
      tier?: 'free' | 'paid';
      dataType?: string;
      category?: string;
      cost?: number;
      freshnessMinutes?: number;
      reputation?: number;
    }>;
  };
}

export interface GuardianAnchorRecord {
  status: 'pending' | 'anchored' | 'failed';
  txHash?: string;
  explorerUrl?: string;
  id?: number;
  error?: string;
  capturedAt: string;
  /**
   * True only when a real 0G Storage evidence CID backed this on-chain
   * write. `anchored`/`pending` reflect the tx itself — a real tx can
   * still have `evidenceUploaded: false` if the 0G Storage upload failed
   * beforehand. The proof-feed UI must not present that combination as
   * fully verified.
   */
  evidenceUploaded?: boolean;
  /**
   * Measured wall-clock ms for the execution attempt this anchor records.
   * Optional: anchors written before instrumentation carry no timing, and
   * the UI must omit rather than interpolate 0.
   */
  durationMs?: number;
}

/**
 * A recorded Guardian decision NOT to act — the loop's skip journal.
 *
 * Successful and failed executions are persisted via anchors; declines were
 * previously only returned in the cron HTTP body, so a user whose Guardian
 * stood down (daily budget hit, awaiting first confirmation, stale proposal,
 * advisory-only cycle) saw nothing. Each entry carries the human reason the
 * loop already produces, so the drawer/proof feed can answer "why did the
 * Guardian not move?" honestly.
 *
 * Transient skips (execution locks, concurrent claims) are deliberately NOT
 * journaled — they are per-tick noise, not decisions the user can act on.
 */
export interface GuardianDecisionEntry {
  /** When the loop reached the decision (newest-first ordering key). */
  capturedAt: string;
  /** Loop skip status code, e.g. `daily_limit_reached`. */
  status: string;
  /** Human reason already produced by the loop for this skip. */
  reason: string;
  action?: string;
  source?: string;
  targetToken?: string;
  /**
   * Dedupe key stamped at append. Persistent states (e.g. the daily limit
   * being exhausted) use a stable key so every 5-min tick refreshes ONE
   * entry instead of filling the log with copies; one-shot skips key by
   * the candidate they declined.
   */
  identityKey?: string;
  /**
   * Measured wall-clock ms for executions (rebalance attempt duration).
   * Optional: entries journaled before instrumentation carry no timing,
   * and the UI must omit rather than interpolate 0.
   */
  durationMs?: number;
}

export interface GuardianActivityStats {
  /** ISO week the counters belong to; stale week means "reset on next write". */
  week: string;
  /** Recommendation candidates the loop evaluated for this user. */
  evaluated: number;
  /** Executions attempted (success/failure lives on the anchor records). */
  executed: number;
  /** Declines journaled to `decisionLog`. */
  declined: number;
}

export interface GuardianStateRecord {
  /**
   * Per-user weekly activity counters maintained by the Guardian loop
   * (`bumpUserActivity`). Reset when the ISO week rolls over; the
   * while-you-were-away line only renders same-week deltas from this.
   * Absent on legacy documents — the UI omits the line, never zeros.
   */
  activityStats?: GuardianActivityStats;
  /**
   * Head of `recommendationQueue` — kept for backward-compatible readers
   * (permission API, AgentTierStatus, rebalance). Prefer enqueue/dequeue
   * helpers over writing this field directly.
   */
  latestRecommendation?: GuardianRecommendationSnapshot;
  /**
   * Bounded pending recommendations, newest-first. Prevents cycle/yield/
   * macro writers from clobbering each other via a single pointer.
   */
  recommendationQueue?: GuardianRecommendationSnapshot[];
  latestAnchor?: GuardianAnchorRecord;
  /**
   * Last N anchor records, newest-first. Bounded to `MAX_ANCHOR_HISTORY`
   * entries on every write via `pushAnchorHistory`. The proof feed
   * renders the most recent entries; `latestAnchor` remains the
   * single-source-of-truth pointer for callers that only need the
   * most recent one.
   */
  latestAnchors?: GuardianAnchorRecord[];
  /**
   * Recent Guardian declines (why the loop did not act), newest-first,
   * bounded to MAX_DECISION_LOG. See GuardianDecisionEntry.
   */
  decisionLog?: GuardianDecisionEntry[];
  /**
   * Map of alertId → unix epoch ms when the alert was last emitted.
   * Per-user (server-side) cooldowns for the proactive monitoring loop.
   * Pruned to a 4× cooldown window on every write.
   */
  alertCooldowns?: Record<string, number>;
  /**
   * Last 0G DA (verifiable state) snapshot for this user. Captured once
   * per Guardian cycle and stored in 0G Storage. The CID is the content
   * address of the full Guardian state at the time of the snapshot.
   */
  latestDaSnapshot?: {
    cid?: string;
    error?: string;
    anchoredAt: string;
  };
}

/**
 * Upper bound on `latestAnchors`. Five entries is enough to show a
 * rolling recent history in the proof feed without bloating the
 * per-user JSON file.
 */
export const MAX_ANCHOR_HISTORY = 5;

/** Upper bound on pending recommendations per user. */
export const MAX_RECOMMENDATION_QUEUE = 5;

/**
 * Upper bound on the per-user decision log. Eight is enough to show a
 * week of nightly "stood down" beats without bloating the document.
 */
export const MAX_DECISION_LOG = 8;

function normalizeUserAddress(userAddress: string): string {
  return userAddress.trim().toLowerCase();
}

/** Fields persisted on the GuardianState document that we project back out. */
const STATE_FIELDS: Array<keyof GuardianStateRecord> = [
  'activityStats',
  'latestRecommendation',
  'recommendationQueue',
  'latestAnchor',
  'latestAnchors',
  'decisionLog',
  'alertCooldowns',
  'latestDaSnapshot',
];

/**
 * Stable identity for deduping queue entries. Cycle monitors key by cycleId;
 * other sources key by source+action+target so a newer yield alert replaces
 * an older one for the same opportunity without wiping unrelated proposals.
 */
export function recommendationIdentityKey(rec: GuardianRecommendationSnapshot): string {
  if (rec.source === 'cycle-monitor' && rec.cycleId) {
    return `cycle-monitor:${rec.cycleId}`;
  }
  const target = (rec.targetToken || '').toLowerCase();
  if (rec.source && rec.action) {
    return `${rec.source}:${rec.action}:${target}`;
  }
  return rec.capturedAt;
}

/**
 * Pure helper: upsert `next` into a newest-first queue, replacing any prior
 * entry with the same identity key, then cap length.
 */
export function mergeRecommendationQueue(
  existing: GuardianRecommendationSnapshot[] | undefined,
  next: GuardianRecommendationSnapshot,
  cap: number = MAX_RECOMMENDATION_QUEUE,
): GuardianRecommendationSnapshot[] {
  const key = recommendationIdentityKey(next);
  const withoutDup = (existing ?? []).filter((r) => recommendationIdentityKey(r) !== key);
  return [next, ...withoutDup].slice(0, Math.max(0, cap));
}

/**
 * Normalize legacy single-pointer state into a queue. Used by enqueue/dequeue
 * so older documents without `recommendationQueue` still behave correctly.
 */
export function resolveRecommendationQueue(
  state: Pick<GuardianStateRecord, 'recommendationQueue' | 'latestRecommendation'> | null | undefined,
): GuardianRecommendationSnapshot[] {
  if (state?.recommendationQueue && state.recommendationQueue.length > 0) {
    return state.recommendationQueue;
  }
  return state?.latestRecommendation ? [state.latestRecommendation] : [];
}

function toStateRecord(doc: Record<string, any> | null): GuardianStateRecord | null {
  if (!doc) return null;
  const record: GuardianStateRecord = {};
  for (const field of STATE_FIELDS) {
    if (doc[field] !== undefined && doc[field] !== null) {
      (record as any)[field] = doc[field];
    }
  }
  // Keep the legacy pointer aligned with the queue head for readers that
  // only look at latestRecommendation.
  if (record.recommendationQueue && record.recommendationQueue.length > 0) {
    record.latestRecommendation = record.recommendationQueue[0];
  }
  return record;
}

/**
 * Pure helper: prune an alertCooldowns map down to entries fired within
 * the most recent `windowMs`. Older entries are dropped to keep the
 * per-user JSON file bounded.
 */
export function pruneAlertCooldowns(
  cooldowns: Record<string, number>,
  windowMs: number,
  now: number = Date.now(),
): Record<string, number> {
  return Object.fromEntries(
    Object.entries(cooldowns).filter(([, timestamp]) => now - timestamp <= windowMs),
  );
}

/**
 * Pure helper: prepend `next` to `history` and cap the result at
 * `MAX_ANCHOR_HISTORY` entries (newest first). Empty `history` is
 * treated as `[]` so the caller does not have to special-case the
 * first anchor for a user.
 */
export function pushAnchorHistory(
  history: GuardianAnchorRecord[] | undefined,
  next: GuardianAnchorRecord,
  cap: number = MAX_ANCHOR_HISTORY,
): GuardianAnchorRecord[] {
  return [next, ...(history ?? [])].slice(0, Math.max(0, cap));
}

/**
 * Pure helper: prepend a decision entry, replacing any prior entry with the
 * same identity key (so a persistent state like an exhausted daily budget
 * keeps ONE live entry refreshed by each tick, not a wall of copies), then
 * cap at `MAX_DECISION_LOG` newest-first.
 */
export function pushDecisionLog(
  history: GuardianDecisionEntry[] | undefined,
  entry: GuardianDecisionEntry,
  cap: number = MAX_DECISION_LOG,
): GuardianDecisionEntry[] {
  const key = entry.identityKey || `${entry.status}:${entry.capturedAt}`;
  const withoutDup = (history ?? []).filter((e) => e.identityKey !== key);
  return [entry, ...withoutDup].slice(0, Math.max(0, cap));
}

/**
 * Atomically record a Guardian decline for a user. Single aggregation
 * `findOneAndUpdate`: drop any entry with the same identity key, prepend the
 * new entry, cap the log — one server-side round-trip, so concurrent ticks
 * cannot clobber each other's decision history (same guarantee as enqueue).
 */
export async function appendDecisionLog(
  userAddress: string,
  entry: GuardianDecisionEntry,
): Promise<void> {
  await dbConnect();
  const normalized = normalizeUserAddress(userAddress);
  const stamped: GuardianDecisionEntry = {
    ...entry,
    identityKey: entry.identityKey || `${entry.status}:${entry.capturedAt}`,
  };

  await GuardianState.findOneAndUpdate(
    { userAddress: normalized },
    [
      {
        $set: {
          decisionLog: {
            $slice: [
              {
                $concatArrays: [
                  [stamped],
                  {
                    $filter: {
                      input: { $ifNull: ['$decisionLog', []] },
                      as: 'item',
                      cond: { $ne: ['$$item.identityKey', stamped.identityKey] },
                    },
                  },
                ],
              },
              MAX_DECISION_LOG,
            ],
          },
        },
      },
    ],
    { upsert: true },
  ).lean();
}

/**
 * Atomically bump a user's weekly activity counters. Single aggregation
 * `findOneAndUpdate`: when the stored week differs from `week`, each counter
 * starts from 0 instead of the stale value (reset-on-week-mismatch), so the
 * read-modify-write race the old file store had cannot resurrect last week's
 * totals.
 */
export async function bumpUserActivity(
  userAddress: string,
  patch: { evaluated?: number; executed?: number; declined?: number },
  week: string,
): Promise<void> {
  const sameWeek = (field: 'evaluated' | 'executed' | 'declined') => ({
    $cond: [
      { $eq: ['$activityStats.week', week] },
      { $ifNull: [`$activityStats.${field}`, 0] },
      0,
    ],
  });
  await dbConnect();
  await GuardianState.findOneAndUpdate(
    { userAddress: normalizeUserAddress(userAddress) },
    [
      {
        $set: {
          activityStats: {
            week,
            evaluated: { $add: [sameWeek('evaluated'), patch.evaluated ?? 0] },
            executed: { $add: [sameWeek('executed'), patch.executed ?? 0] },
            declined: { $add: [sameWeek('declined'), patch.declined ?? 0] },
          },
        },
      },
    ],
    { upsert: true },
  ).lean().catch(() => undefined);
}

export async function getGuardianState(userAddress: string): Promise<GuardianStateRecord | null> {
  await dbConnect();
  const doc = await GuardianState.findOne({ userAddress: normalizeUserAddress(userAddress) }).lean();
  return toStateRecord(doc as Record<string, any> | null);
}

/**
 * Atomically merge `partial` into a user's Guardian state. Setting a field to
 * `undefined` clears it (translated to a Mongo `$unset`). This is a single
 * atomic findOneAndUpdate, so concurrent writers (cron loop + webhook) no
 * longer clobber each other the way the old read-modify-write file store did.
 */
export async function updateGuardianState(
  userAddress: string,
  partial: Partial<GuardianStateRecord>,
): Promise<GuardianStateRecord> {
  await dbConnect();
  const normalized = normalizeUserAddress(userAddress);

  const $set: Record<string, unknown> = {};
  const $unset: Record<string, ''> = {};
  for (const [key, value] of Object.entries(partial)) {
    if (value === undefined) {
      $unset[key] = '';
    } else {
      $set[key] = value;
    }
  }

  const update: Record<string, unknown> = { $setOnInsert: { userAddress: normalized } };
  if (Object.keys($set).length > 0) update.$set = $set;
  if (Object.keys($unset).length > 0) update.$unset = $unset;

  const doc = await GuardianState.findOneAndUpdate(
    { userAddress: normalized },
    update,
    { new: true, upsert: true },
  ).lean();

  return toStateRecord(doc as Record<string, any>) || {};
}

/**
 * Atomically claim the per-user execution lock. Returns the lock token (the
 * claim's ISO timestamp) if the caller won the lock, or `null` if another tick
 * already holds a fresh one. The token MUST be passed back to
 * `releaseExecutionLock` so a tick only ever releases the lock it owns.
 *
 * This is pure per-user mutual exclusion: a caller wins only if NO lock
 * exists or the existing lock is stale (older than `staleMs`). The
 * staleness reclaim is the ONLY way to take a held lock, so a crashed tick
 * can't wedge a user forever while a live, in-flight tick is never preempted.
 *
 * `recommendationCapturedAt` is recorded on the lock for observability only —
 * it is deliberately NOT a claim condition. An earlier version let a caller
 * win whenever the stored recommendation differed, which allowed a newly
 * arrived recommendation (e.g. from the firecrawl webhook) to steal a live
 * lock mid-`rebalance()` and run a second execution concurrently.
 */
export async function claimExecutionLock(
  userAddress: string,
  recommendationCapturedAt: string | undefined,
  staleMs: number = 5 * 60 * 1000,
  now: number = Date.now(),
): Promise<string | null> {
  await dbConnect();
  const normalized = normalizeUserAddress(userAddress);
  const staleBefore = new Date(now - staleMs);
  const claimedAt = new Date(now);

  // Win the lock iff no document/lock exists or the lock is stale. Upsert
  // handles the first-ever write for a user.
  const res = await GuardianState.findOneAndUpdate(
    {
      userAddress: normalized,
      $or: [
        { executionLock: null },
        { 'executionLock.claimedAt': { $lt: staleBefore } },
      ],
    },
    {
      $set: { executionLock: { claimedAt, recommendationCapturedAt } },
      $setOnInsert: { userAddress: normalized },
    },
    { new: true, upsert: true },
  ).lean().catch((err: any) => {
    // Duplicate-key (11000) means another tick won the upsert race first.
    if (err?.code === 11000) return null;
    throw err;
  });

  return res !== null ? claimedAt.toISOString() : null;
}

/**
 * Release the per-user execution lock once a tick finishes — but ONLY if the
 * lock currently held matches `lockToken` (the value returned by the
 * `claimExecutionLock` that this tick won). This owner check closes a race:
 * if a slow tick A runs past `staleMs`, tick B can reclaim the stale lock and
 * start a second execution. Without the owner check, A's `finally` would then
 * delete B's live lock, reopening the double-execution window the lock exists
 * to prevent. With it, A's release is a no-op because the stored
 * `claimedAt` no longer matches A's token.
 */
export async function releaseExecutionLock(
  userAddress: string,
  lockToken: string,
): Promise<void> {
  await dbConnect();
  await GuardianState.findOneAndUpdate(
    {
      userAddress: normalizeUserAddress(userAddress),
      'executionLock.claimedAt': new Date(lockToken),
    },
    { $set: { executionLock: null } },
  );
}

/**
 * Atomically enqueue a recommendation without clobbering unrelated pending
 * proposals or losing to a concurrent writer.
 *
 * Uses a MongoDB aggregation-pipeline update so the entire dedup-prepend-cap
 * operation happens in a single server-side round-trip:
 *
 *  1. `$filter` the existing queue to drop any entry with the same
 *     `identityKey` (the dedup).
 *  2. `$concatArrays` the new entry (stamped with `identityKey`) at the front.
 *  3. `$slice` to cap at `MAX_RECOMMENDATION_QUEUE`.
 *  4. Set `latestRecommendation` to the new head.
 *
 * Because the whole mutation is one `findOneAndUpdate` call, two concurrent
 * enqueues (e.g. cycle-monitor + firecrawl webhook) can no longer read the
 * same queue and overwrite each other's merged result the way the old
 * read-modify-write did.
 *
 * The `identityKey` field is stamped on the snapshot so the pipeline can
 * match duplicates by that field. Legacy queue entries without `identityKey`
 * are left in place (they'll be naturally evicted as the bounded queue
 * overflows), which is acceptable — the atomicity guarantee is for concurrent
 * *new* writes, not retroactive dedup of old data.
 */
export async function enqueueRecommendation(
  userAddress: string,
  recommendation: GuardianRecommendationSnapshot,
): Promise<GuardianStateRecord> {
  await dbConnect();
  const normalized = normalizeUserAddress(userAddress);
  const identityKey = recommendationIdentityKey(recommendation);
  const stamped: GuardianRecommendationSnapshot = { ...recommendation, identityKey };

  const doc = await GuardianState.findOneAndUpdate(
    { userAddress: normalized },
    [
      {
        $set: {
          recommendationQueue: {
            $slice: [
              {
                $concatArrays: [
                  [stamped],
                  {
                    $filter: {
                      input: { $ifNull: ['$recommendationQueue', []] },
                      as: 'item',
                      cond: { $ne: ['$$item.identityKey', identityKey] },
                    },
                  },
                ],
              },
              MAX_RECOMMENDATION_QUEUE,
            ],
          },
        },
      },
      {
        $set: {
          latestRecommendation: { $arrayElemAt: ['$recommendationQueue', 0] },
        },
      },
    ],
    { new: true, upsert: true },
  ).lean();

  return toStateRecord(doc as Record<string, any> | null) ?? {};
}

/**
 * Internal: the shared mutation for "remove by capturedAt". Two callers —
 * `dequeueRecommendation` (executor-side idempotency gate) and
 * `dismissRecommendation` (user-side dismiss from the drawer) — need the
 * same atomic pipeline update; the difference is purely call-site intent.
 */
async function removeRecommendationByCapturedAt(
  userAddress: string,
  capturedAt: string,
): Promise<boolean> {
  await dbConnect();
  const normalized = normalizeUserAddress(userAddress);

  const doc = await GuardianState.findOneAndUpdate(
    {
      userAddress: normalized,
      $or: [
        { 'latestRecommendation.capturedAt': capturedAt },
        { 'recommendationQueue.capturedAt': capturedAt },
      ],
    },
    [
      {
        $set: {
          recommendationQueue: {
            $filter: {
              input: { $ifNull: ['$recommendationQueue', []] },
              as: 'item',
              cond: { $ne: ['$$item.capturedAt', capturedAt] },
            },
          },
        },
      },
      {
        $set: {
          latestRecommendation: { $arrayElemAt: ['$recommendationQueue', 0] },
        },
      },
    ],
  ).lean();

  return doc !== null;
}

/**
 * Atomically dequeue (claim) a specific pending recommendation for execution.
 * Returns true if THIS caller removed it, false if it was already gone — i.e.
 * another concurrent tick claimed it, or it was already cleared.
 *
 * Uses a single MongoDB aggregation-pipeline `findOneAndUpdate` so the
 * filter-and-rebuild happens server-side. Two concurrent dequeues targeting
 * different `capturedAt` values can no longer read the same old document and
 * restore each other's removed item the way the old read-modify-write did:
 *
 *   worker 1 removes A from [A, B] → [B]
 *   worker 2 removes B from [A, B] → [A]   (stale read in the old code)
 *
 * With the pipeline update, worker 2's `$filter` runs against the document
 * AFTER worker 1's write committed, so it sees [B] and returns an empty
 * result — the recommendation is already gone.
 *
 * Matching on `capturedAt` makes this the idempotency gate for auto-execution:
 * the recommendation is removed BEFORE the swap runs, so a given recommendation
 * can be executed at most once. The recommendation is already dequeued when a
 * swap that may have landed on-chain before a post-submit failure is never
 * blindly retried.
 *
 * With a multi-entry queue, only the matched entry is removed; the next head
 * is promoted to `latestRecommendation`.
 */
export async function dequeueRecommendation(
  userAddress: string,
  capturedAt: string,
): Promise<boolean> {
  return removeRecommendationByCapturedAt(userAddress, capturedAt);
}

/**
 * User-initiated dismiss — atomically remove a specific pending
 * recommendation from the queue. Distinct from `dequeueRecommendation`
 * (which is the executor's idempotency gate) because the caller is the
 * user dismissing an advisory proposal the Guardian loop never intended
 * to execute — e.g. a cycle contract whose monitoring was turned off, or
 * a yield alert the user decided not to act on. Same atomic pipeline
 * mutation; different semantic call site so we can grep audits without
 * seeing "executor dequeue" in user-debug logs.
 *
 * Returns true if this caller removed it, false if it was already gone
 * (e.g. dismissed twice, or already cleared by the executor).
 */
export async function dismissRecommendation(
  userAddress: string,
  capturedAt: string,
): Promise<boolean> {
  return removeRecommendationByCapturedAt(userAddress, capturedAt);
}
