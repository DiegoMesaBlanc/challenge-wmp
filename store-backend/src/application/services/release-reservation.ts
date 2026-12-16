import type { DomainError } from '../../domain/errors/domain-error.js';
import { map } from '../../domain/result/result.js';
import type { Result } from '../../domain/result/result.types.js';
import { finalExpiry } from '../../domain/rules/expiry.js';
import type {
  Release,
  ReleaseReservationDependencies,
} from './release-reservation.types.js';

export const releaseReservation = async (
  { ledger, clock }: ReleaseReservationDependencies,
  release: Release,
): Promise<Result<undefined, DomainError>> => {
  const now = clock.now();
  const written = await ledger.release({
    ...release,
    updatedAt: now.toISOString(),
    expiresAt: finalExpiry(now),
  });

  return map(written, () => undefined);
};
