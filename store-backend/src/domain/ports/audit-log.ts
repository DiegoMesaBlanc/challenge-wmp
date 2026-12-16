export interface AuditLog {
  paymentMismatch(details: {
    readonly transactionId: string;
    readonly chargeId: string;
  }): void;
}
