import type { PaymentGateway } from '../domain/ports/payment-gateway.js';
import type { ChargeRequest } from '../domain/ports/payment-gateway.js';
import type { GatewayCharge } from '../domain/ports/payment-gateway.js';
import type { ChargeOutcome } from '../domain/ports/payment-gateway.js';

export interface FakeGateway {
  readonly gateway: PaymentGateway;
  readonly requests: readonly ChargeRequest[];
  readonly lookups: readonly string[];
  readonly charges: Map<string, GatewayCharge>;
  respond(outcome: ChargeOutcome): void;
  failLookups(): void;
}
