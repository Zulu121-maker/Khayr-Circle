import type { SupportMatch } from '@workspace/api-client-react';
import type { DemoFixtureState } from './demo-store';

/** Release only unfinished reservations; completed impact is immutable. */
export function cancelDemoCommitment(state: DemoFixtureState, match: SupportMatch) {
  if (!['Pending', 'Matched'].includes(match.status)) return;
  match.status = 'Cancelled';
  match.canAccept = false;
  for (const id of new Set([match.listing.id, match.sourceListing?.id])) {
    const listing = state.listings.find(l => l.id === id);
    if (!listing) continue;
    listing.reservedQuantity = Math.max(0, listing.reservedQuantity - match.quantity);
    listing.remainingQuantity = Math.min(listing.quantity - listing.fulfilledQuantity, listing.remainingQuantity + match.quantity);
  }
}
