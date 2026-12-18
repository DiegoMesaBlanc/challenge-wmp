// Why a checkout write happened, for the steps that give no status reason of
// their own. A release carries its own StatusReason.
export const TRANSITION_REASON = {
  CREATED: 'CREATED',
  STOCK_RESERVED: 'STOCK_RESERVED',
  SUBMISSION_CLAIMED: 'SUBMISSION_CLAIMED',
  APPROVED: 'APPROVED',
} as const;
