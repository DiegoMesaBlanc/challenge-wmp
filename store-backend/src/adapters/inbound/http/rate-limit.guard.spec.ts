import { HttpException, HttpStatus } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { describe, expect, jest, test } from '@jest/globals';

import { RATE_LIMIT_KEY } from './rate-limit.decorators.js';
import { RateLimitGuard } from './rate-limit.guard.js';
import { READ_LIMIT } from './rate-limits.js';
import type { RateLimit } from './rate-limiter.types.js';
import type { AuditLog } from '../../../domain/ports/audit-log.js';

class OneController {}
class OtherController {}

const reflectorWith = (limit?: RateLimit) =>
  ({
    getAllAndOverride: jest.fn((key: string, targets: unknown[]) =>
      key === RATE_LIMIT_KEY && targets.length === 2 ? limit : undefined,
    ),
  }) as unknown as Reflector;

const anAuditLog = () => ({
  rateLimited: jest.fn<AuditLog['rateLimited']>(),
});

const callTo = (
  controller: new () => object,
  handlerName: string,
  ip: string | undefined,
) => {
  const headers: Record<string, string> = {};
  const handler = { [handlerName]: () => undefined }[handlerName] as () => void;
  const context = {
    getHandler: () => handler,
    getClass: () => controller,
    switchToHttp: () => ({
      getRequest: () => ({ ip }),
      getResponse: () => ({
        setHeader: (name: string, value: string) => {
          headers[name] = value;
        },
      }),
    }),
  } as unknown as ExecutionContext;
  return { context, headers };
};

describe('RateLimitGuard', () => {
  test('uses the read limit when a route declares none', () => {
    const guard = new RateLimitGuard(reflectorWith(), anAuditLog());
    const { context } = callTo(OneController, 'list', '10.0.0.1');

    for (let hit = 0; hit < READ_LIMIT.limit; hit += 1) {
      expect(guard.canActivate(context)).toBe(true);
    }
    expect(() => guard.canActivate(context)).toThrow(
      expect.objectContaining({ status: HttpStatus.TOO_MANY_REQUESTS }),
    );
  });

  test('uses the limit a route declares, read from its handler and its class', () => {
    const guard = new RateLimitGuard(
      reflectorWith({ ttl: 60_000, limit: 1 }),
      anAuditLog(),
    );
    const { context } = callTo(OneController, 'pay', '10.0.0.9');

    expect(guard.canActivate(context)).toBe(true);
    expect(() => guard.canActivate(context)).toThrow(HttpException);
  });

  test('answers 429 with the seconds to wait when the limit is spent', () => {
    const guard = new RateLimitGuard(
      reflectorWith({ ttl: 60_000, limit: 1 }),
      anAuditLog(),
    );
    const { context, headers } = callTo(OneController, 'pay', '10.0.0.1');
    guard.canActivate(context);

    let thrown: unknown;
    try {
      guard.canActivate(context);
    } catch (error) {
      thrown = error;
    }

    expect((thrown as HttpException).getStatus()).toBe(
      HttpStatus.TOO_MANY_REQUESTS,
    );
    expect(Number(headers['Retry-After'])).toBeGreaterThan(0);
    expect(Number(headers['Retry-After'])).toBeLessThanOrEqual(60);
  });

  test('counts each caller and each route on its own', () => {
    const guard = new RateLimitGuard(
      reflectorWith({ ttl: 60_000, limit: 1 }),
      anAuditLog(),
    );
    const first = callTo(OneController, 'pay', '10.0.0.1').context;
    guard.canActivate(first);

    expect(
      guard.canActivate(callTo(OneController, 'pay', '10.0.0.2').context),
    ).toBe(true);
    expect(
      guard.canActivate(callTo(OneController, 'list', '10.0.0.1').context),
    ).toBe(true);
    expect(
      guard.canActivate(callTo(OtherController, 'pay', '10.0.0.1').context),
    ).toBe(true);
    expect(() => guard.canActivate(first)).toThrow(HttpException);
  });

  test('counts the callers whose address is unknown together', () => {
    const guard = new RateLimitGuard(
      reflectorWith({ ttl: 60_000, limit: 1 }),
      anAuditLog(),
    );
    guard.canActivate(callTo(OneController, 'pay', undefined).context);

    expect(() =>
      guard.canActivate(callTo(OneController, 'pay', undefined).context),
    ).toThrow(HttpException);
  });

  test('reports only the first refusal of a caller and route in a window, by route and never by address', () => {
    const auditLog = anAuditLog();
    const guard = new RateLimitGuard(
      reflectorWith({ ttl: 60_000, limit: 1 }),
      auditLog,
    );
    const { context } = callTo(OneController, 'pay', '10.0.0.77');
    guard.canActivate(context);
    expect(auditLog.rateLimited).not.toHaveBeenCalled();

    for (let refusal = 0; refusal < 3; refusal += 1) {
      expect(() => guard.canActivate(context)).toThrow(HttpException);
    }

    expect(auditLog.rateLimited.mock.calls).toEqual([
      [{ route: 'OneController.pay' }],
    ]);
  });
});
