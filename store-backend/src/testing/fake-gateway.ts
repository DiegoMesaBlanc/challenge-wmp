import type {
  ChargeOutcome,
  ChargeRequest,
  GatewayCharge,
} from '../domain/ports/payment-gateway.js';
import { err, ok } from '../domain/result/result.js';
import type { FakeGateway } from './fake-gateway.types.js';

export const createFakeGateway = (): FakeGateway => {
  const requests: ChargeRequest[] = [];
  const lookups: string[] = [];
  const charges = new Map<string, GatewayCharge>();
  const outcomes: ChargeOutcome[] = [];
  let lookupsFail = false;

  const find = async (key: string, charge: () => GatewayCharge | undefined) => {
    lookups.push(key);
    return lookupsFail ? err({ code: 'SERVICE_BUSY' as const }) : ok(charge());
  };

  return {
    requests,
    lookups,
    charges,
    respond: (outcome) => {
      outcomes.push(outcome);
    },
    failLookups: () => {
      lookupsFail = true;
    },
    gateway: {
      createCharge: async (request) => {
        requests.push(request);
        const outcome = outcomes.shift() ?? { kind: 'UNKNOWN' };
        if (outcome.kind === 'ACCEPTED') {
          charges.set(outcome.charge.id, outcome.charge);
        }
        return outcome;
      },
      findChargeById: (id) => find(id, () => charges.get(id)),
      findChargeByReference: (reference) =>
        find(reference, () =>
          [...charges.values()].find(
            (charge) => charge.reference === reference,
          ),
        ),
    },
  };
};
