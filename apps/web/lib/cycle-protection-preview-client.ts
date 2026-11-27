/** Client fetch helper for the authenticated read-only cycle protection preview. */

import type { CycleProtectionPreview } from '@diversifi/shared/src/types/cycle-protection-preview';
import { getWalletAuthHeaders } from './wallet-auth';
import { apiUrl } from './api-url';

export async function fetchCycleProtectionPreview(args: {
  cycleId: string;
  userAddress: string;
  signMessage?: (message: string) => Promise<string>;
}): Promise<CycleProtectionPreview> {
  const authHeaders = await getWalletAuthHeaders(args.userAddress, args.signMessage);
  if (!authHeaders) throw new Error('Wallet signature required');

  const res = await fetch(apiUrl('/api/agent/business/cycle-protection-preview'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify({ cycleId: args.cycleId }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? 'Live protection preview unavailable');
  const preview = data.preview as CycleProtectionPreview | undefined;
  if (!preview || (preview.status !== 'ready' && preview.status !== 'blocked')) {
    throw new Error('Live protection preview was malformed');
  }
  return preview;
}
