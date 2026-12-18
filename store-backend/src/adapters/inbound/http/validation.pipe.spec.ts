import { BadRequestException } from '@nestjs/common';
import { describe, expect, test } from '@jest/globals';
import { z } from 'zod';

import { ValidationPipe } from './validation.pipe.js';

describe('ValidationPipe', () => {
  const pipe = new ValidationPipe(z.strictObject({ id: z.uuid() }));

  test('returns the parsed value when it matches the schema', () => {
    const value = { id: '6f1c1f7e-3c0d-4f0e-9d53-6a1f4a1d2b10' };

    expect(pipe.transform(value)).toEqual(value);
  });

  test.each([
    [null],
    [undefined],
    ['text'],
    [42],
    [[]],
    [{ id: 'x' }],
    [{ id: 1 }],
    [{ id: '6f1c1f7e-3c0d-4f0e-9d53-6a1f4a1d2b10', extra: true }],
  ])(
    'rejects %p with a bad request that says nothing about the schema',
    (value) => {
      expect(() => pipe.transform(value)).toThrow(BadRequestException);
      expect(() => pipe.transform(value)).toThrow(/^Bad Request$/);
    },
  );
});
