import { describe, expect, test } from '@jest/globals';

import { aCustomer, aReservedTransaction } from '../../../testing/fixtures.js';
import {
  toCustomerView,
  toDeliveryView,
  toTransactionView,
} from './presenters.js';

const internal = {
  submitClaimId: 'claim',
  gatewayReference: 'ref',
  gatewayTransactionId: 'charge',
  reservedAt: '2026-01-10T12:00:00.000Z',
  submittedAt: '2026-01-10T12:00:01.000Z',
  expiresAt: 1_800_000_000,
};

describe('presenters', () => {
  test('a transaction shows no internal field and no address', () => {
    const view = toTransactionView(aReservedTransaction(internal));

    expect(Object.keys(view).sort()).toEqual(
      [
        'amounts',
        'createdAt',
        'customerId',
        'deliveryId',
        'id',
        'productId',
        'quantity',
        'status',
        'statusReason',
        'updatedAt',
      ].sort(),
    );
    expect(view.deliveryId).toBeUndefined();
    expect(JSON.stringify(view)).not.toContain('Calle');
  });

  test('an approved transaction points at its delivery', () => {
    const view = toTransactionView(
      aReservedTransaction({ id: 'tx-9', status: 'APPROVED' }),
    );

    expect(view.deliveryId).toBe('tx-9');
  });

  test('a customer is masked and has no expiry', () => {
    const view = toCustomerView(aCustomer({ expiresAt: 1_800_000_000 }));

    expect(view).toEqual({
      id: 'customer-1',
      fullName: 'A*** L***',
      email: 'a***@example.com',
      phone: '***4567',
      createdAt: '2026-01-10T12:00:00.000Z',
    });
  });

  test('a delivery hides its address and has no customer or expiry', () => {
    const view = toDeliveryView({
      id: 'tx-1',
      transactionId: 'tx-1',
      customerId: 'customer-1',
      productId: 'product-1',
      address: 'Calle 1 # 2-3',
      city: 'Bogota',
      region: 'Cundinamarca',
      status: 'ASSIGNED',
      createdAt: '2026-01-10T12:00:00.000Z',
      expiresAt: 1_800_000_000,
    });

    expect(view).toEqual({
      id: 'tx-1',
      transactionId: 'tx-1',
      productId: 'product-1',
      address: 'Cal***',
      city: 'Bogota',
      region: 'Cundinamarca',
      status: 'ASSIGNED',
      createdAt: '2026-01-10T12:00:00.000Z',
    });
  });
});
