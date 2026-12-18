import type { AuditTransition } from './audit-transition.js';

// No method throws: the trail must never change the outcome of a request.
export interface AuditLog {
  paymentMismatch(details: {
    readonly transactionId: string;
    readonly chargeId: string;
  }): void;
  transition(entry: AuditTransition): void;
  rateLimited(entry: { readonly route: string }): void;
}
