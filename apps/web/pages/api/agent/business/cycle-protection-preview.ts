/**
 * POST /api/agent/business/cycle-protection-preview — authenticated read-only
 * live Mento sizing for one saved supplier-payment cycle.
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import connectDB from '@/lib/mongodb';
import { PurchaseCycle } from '@/models/PurchaseCycle';
import { rateLimit, getClientIp } from '@/lib/rate-limit';
import { requireWalletAuth } from '@/lib/require-wallet-auth';
import { buildCycleProtectionPreview } from '@/lib/guardian/cycle-protection-preview';
import type { CycleProtectionPreview } from '@diversifi/shared/src/types/cycle-protection-preview';

const RATE_LIMIT = 20;
const RATE_WINDOW_MS = 60_000;

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<{ preview: CycleProtectionPreview } | { error: string }>,
) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  const { allowed, retryAfterSec } = rateLimit(`cycle-protection-preview:${getClientIp(req)}`, RATE_LIMIT, RATE_WINDOW_MS);
  if (!allowed) {
    res.setHeader('Retry-After', String(retryAfterSec));
    return res.status(429).json({ error: 'Too many requests — try again shortly.' });
  }

  const userAddress = requireWalletAuth(req);
  if (!userAddress) return res.status(401).json({ error: 'Wallet signature required' });

  const cycleId = req.body?.cycleId;
  if (typeof cycleId !== 'string' || !/^[a-fA-F0-9]{24}$/.test(cycleId)) {
    return res.status(400).json({ error: 'cycleId must be a saved cycle id' });
  }

  try {
    await connectDB();
  } catch {
    return res.status(503).json({ error: 'Database unavailable' });
  }

  let cycle;
  try {
    cycle = await PurchaseCycle.findOne({ _id: cycleId, userAddress }).lean();
  } catch {
    return res.status(503).json({ error: 'Database unavailable' });
  }
  if (!cycle) return res.status(404).json({ error: 'Cycle not found' });

  try {
    const preview = await buildCycleProtectionPreview(cycle, userAddress);
    return res.status(200).json({ preview });
  } catch (error) {
    console.error('[cycle-protection-preview] unexpected preview failure', error);
    return res.status(502).json({ error: 'Live protection preview unavailable' });
  }
}
