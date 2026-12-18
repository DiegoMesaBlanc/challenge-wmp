import type { INestApplication } from '@nestjs/common';
import { describe, expect, jest, test } from '@jest/globals';

import { configureApp } from './configure-app.js';

describe('configureApp', () => {
  const setup = (origins: readonly string[]) => {
    const app = { use: jest.fn(), enableCors: jest.fn() };
    configureApp(app as unknown as INestApplication, origins);
    return app;
  };

  test('puts the security headers in front of every route', () => {
    const app = setup([]);

    expect(app.use).toHaveBeenCalledTimes(1);
    expect(app.use).toHaveBeenCalledWith(expect.any(Function));
  });

  test('allows exactly the listed origins, only to read and to post', () => {
    const app = setup(['https://shop.example.com']);

    expect(app.enableCors).toHaveBeenCalledWith({
      origin: ['https://shop.example.com'],
      methods: ['GET', 'POST'],
      maxAge: 600,
    });
  });

  test('allows no browser origin when none is listed', () => {
    const app = setup([]);

    expect(app.enableCors).toHaveBeenCalledWith(
      expect.objectContaining({ origin: [] }),
    );
  });
});
