import { HttpException, HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';

import { AUDIT_LOG } from '../../../app.tokens.js';
import type { AuditLog } from '../../../domain/ports/audit-log.js';
import { RATE_LIMIT_KEY } from './rate-limit.decorators.js';
import { READ_LIMIT } from './rate-limits.js';
import { createRateLimiter } from './rate-limiter.js';
import type { RateLimit } from './rate-limiter.types.js';

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly limiter = createRateLimiter(Date.now);

  constructor(
    private readonly reflector: Reflector,
    @Inject(AUDIT_LOG)
    private readonly auditLog: Pick<AuditLog, 'rateLimited'>,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const targets = [context.getHandler(), context.getClass()];

    const limit =
      this.reflector.getAllAndOverride<RateLimit | undefined>(
        RATE_LIMIT_KEY,
        targets,
      ) ?? READ_LIMIT;
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    // A route has its own count, so reading never uses up the writes.
    const route = `${context.getClass().name}.${context.getHandler().name}`;
    const key = `${request.ip ?? 'unknown'}|${route}`;

    const decision = this.limiter.hit(key, limit);
    if (decision.allowed) return true;

    // The address stays out of the trail: it names the route only.
    if (decision.firstRefusal) this.auditLog.rateLimited({ route });

    http
      .getResponse<Response>()
      .setHeader('Retry-After', String(decision.retryAfterSeconds));
    throw new HttpException('Too many requests', HttpStatus.TOO_MANY_REQUESTS);
  }
}
