import { describe, expect, test } from '@jest/globals';

import { maskAddress, maskEmail, maskName, maskPhone } from './mask.js';

describe('mask', () => {
  test.each([
    ['Ada Lovelace', 'A*** L***'],
    ['A', '***'],
    ['', ''],
  ])('hides a name: %s', (name, masked) => {
    expect(maskName(name)).toBe(masked);
  });

  test.each([
    ['ada@example.com', 'a***@example.com'],
    ['a@example.com', '***@example.com'],
    ['first.last+tag@example.com', 'f***@example.com'],
    ['not-an-email', '***'],
    ['@example.com', '***'],
  ])('hides the local part of %s', (email, masked) => {
    expect(maskEmail(email)).toBe(masked);
  });

  test.each([
    ['3001234567', '***4567'],
    ['123', '***'],
  ])('keeps only the last digits of %s', (phone, masked) => {
    expect(maskPhone(phone)).toBe(masked);
  });

  test.each([
    ['Calle 1 # 2-3', 'Cal***'],
    ['Ab', '***'],
  ])('keeps only the start of %s', (address, masked) => {
    expect(maskAddress(address)).toBe(masked);
  });
});
