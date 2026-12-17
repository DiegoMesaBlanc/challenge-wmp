import { describe, expect, jest, test } from '@jest/globals';

import { ConfigError } from '../../../../shared/config/config-error/config-error';
import type {
  FetchLike,
  FetchResponse,
} from '../../../../shared/api/http-client/http-client.types';
import { createGatewayApi } from './gateway-api';

const BASE = 'https://gateway.example.com/v1';
const KEY = 'pub_test_key';

const answer = (status: number, body: unknown): FetchResponse => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

const merchant = {
  data: {
    presigned_acceptance: { acceptance_token: 'acc_terms' },
    presigned_personal_data_auth: { acceptance_token: 'acc_data' },
  },
};

const card = {
  number: '4242424242424242',
  cvc: '123',
  expMonth: '08',
  expYear: '28',
  holder: 'Ada Lovelace',
};

describe('createGatewayApi', () => {
  test('reads both acceptance tokens of the merchant with the public key', async () => {
    const fetchFn = jest.fn<FetchLike>(async () => answer(200, merchant));

    const acceptance = await createGatewayApi({
      baseUrl: BASE,
      publicKey: KEY,
      fetchFn,
    }).getAcceptance();

    expect(acceptance).toEqual({
      acceptanceToken: 'acc_terms',
      personalDataToken: 'acc_data',
    });
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe(`${BASE}/merchants/${KEY}`);
    expect(init.headers).toEqual({ Authorization: `Bearer ${KEY}` });
  });

  test('turns the card into a token and sends the fields the gateway names', async () => {
    const fetchFn = jest.fn<FetchLike>(async () =>
      answer(201, { data: { id: 'tok_1' } }),
    );

    const token = await createGatewayApi({
      baseUrl: BASE,
      publicKey: KEY,
      fetchFn,
    }).tokenizeCard(card);

    expect(token).toBe('tok_1');
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe(`${BASE}/tokens/cards`);
    expect(JSON.parse(init.body as string)).toEqual({
      number: '4242424242424242',
      cvc: '123',
      exp_month: '08',
      exp_year: '28',
      card_holder: 'Ada Lovelace',
    });
  });

  test('reports a rejection of the gateway under its own code', async () => {
    const fetchFn: FetchLike = async () =>
      answer(422, { error: { type: 'INPUT_VALIDATION_ERROR' } });

    await expect(
      createGatewayApi({ baseUrl: BASE, publicKey: KEY, fetchFn }).tokenizeCard(
        card,
      ),
    ).rejects.toMatchObject({ code: 'GATEWAY_REJECTED', status: 422 });
  });

  test.each([
    ['a merchant answer with no acceptance', { data: {} }],
    ['a merchant answer that is not an object', null],
  ])('rejects %s', async (_, body) => {
    const fetchFn: FetchLike = async () => answer(200, body);

    await expect(
      createGatewayApi({
        baseUrl: BASE,
        publicKey: KEY,
        fetchFn,
      }).getAcceptance(),
    ).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  });

  test('rejects a card answer with no token id', async () => {
    const fetchFn: FetchLike = async () => answer(201, { data: {} });

    await expect(
      createGatewayApi({ baseUrl: BASE, publicKey: KEY, fetchFn }).tokenizeCard(
        card,
      ),
    ).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  });

  test('refuses a gateway address that is not https', () => {
    expect(() =>
      createGatewayApi({
        baseUrl: 'http://gateway.example.com/v1',
        publicKey: KEY,
      }),
    ).toThrow(ConfigError);
  });
});
