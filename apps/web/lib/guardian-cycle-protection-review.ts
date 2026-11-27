/**
 * Tap-time review handoff for supplier-payment protection.
 *
 * Cycle recommendations are not executable evidence by themselves: their fiat
 * amount is only an authority ceiling. This helper re-checks the authenticated
 * live preview and hands Exchange the exact quote-sized input. Every failure
 * falls back to the payment-cycle inspector, which can render the blocker —
 * never to a guessed Exchange prefill.
 */

import type { SwapPrefill } from "../context/app/types";
import { fetchCycleProtectionPreview } from "./cycle-protection-preview-client";

export async function reviewGuardianCycleProtectionMove(args: {
  cycleId: string;
  userAddress?: string | null;
  signMessage?: (message: string) => Promise<string>;
  navigateToSwap: (prefill: SwapPrefill) => void;
  openCycleInspector: (cycleId: string) => void;
  fetchPreview?: typeof fetchCycleProtectionPreview;
}): Promise<'exchange' | 'inspector'> {
  try {
    if (!args.userAddress) throw new Error('Connect your wallet first');
    const preview = await (args.fetchPreview ?? fetchCycleProtectionPreview)({
      cycleId: args.cycleId,
      userAddress: args.userAddress,
      signMessage: args.signMessage,
    });
    if (preview.status !== 'ready' || !preview.prefill) {
      args.openCycleInspector(args.cycleId);
      return 'inspector';
    }
    args.navigateToSwap({
      ...preview.prefill,
      origin: { source: 'guardian' },
    });
    return 'exchange';
  } catch {
    args.openCycleInspector(args.cycleId);
    return 'inspector';
  }
}
