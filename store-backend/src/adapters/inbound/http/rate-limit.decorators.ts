import { SetMetadata } from '@nestjs/common';

import type { RateLimit } from './rate-limiter.types.js';

export const RATE_LIMIT_KEY = 'rateLimit';

export const LimitRate = (limit: RateLimit) =>
  SetMetadata(RATE_LIMIT_KEY, limit);
