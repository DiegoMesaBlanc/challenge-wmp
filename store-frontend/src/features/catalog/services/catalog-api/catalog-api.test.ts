import { describe, expect, jest, test } from '@jest/globals';

import type { HttpClient } from '../../../../shared/api/http-client/http-client.types';
import { createCatalogApi } from './catalog-api';

const product = {
  id: 'sport-watch',
  name: 'Sport watch',
  description: 'Tracks every run',
  priceInCents: 18_990_000,
  currency: 'COP',
  stock: 3,
  imageUrl: '/images/sport-watch.svg',
};

const clientAnswering = (answer: unknown) => {
  const get = jest.fn<HttpClient['get']>(async () => answer);
  return { client: { get, post: jest.fn() } as unknown as HttpClient, get };
};

describe('createCatalogApi', () => {
  test('lists the products the backend returns', async () => {
    const { client, get } = clientAnswering([product]);

    await expect(createCatalogApi(client).listProducts()).resolves.toEqual([
      product,
    ]);
    expect(get).toHaveBeenCalledWith(['products']);
  });

  test.each([
    ['an answer that is not a list', { products: [] }],
    ['a product with a text stock', [{ ...product, stock: '3' }]],
    ['a product with an unknown currency', [{ ...product, currency: 'XYZ' }]],
    ['a product that is not an object', ['sport-watch']],
    [
      'an image on another host',
      [{ ...product, imageUrl: '//evil.example/x.svg' }],
    ],
    [
      'an image with a full address',
      [{ ...product, imageUrl: 'https://evil.example/x.svg' }],
    ],
    [
      'an image outside the images folder',
      [{ ...product, imageUrl: '/admin/x.svg' }],
    ],
    [
      'an image that climbs out of the images folder',
      [{ ...product, imageUrl: '/images/../admin/x.svg' }],
    ],
  ])('rejects %s', async (_, answer) => {
    const { client } = clientAnswering(answer);

    await expect(createCatalogApi(client).listProducts()).rejects.toMatchObject(
      {
        code: 'INVALID_RESPONSE',
      },
    );
  });
});
