import { readApiBaseUrl } from '../../../../shared/api/api-base-url/api-base-url';
import { createHttpClient } from '../../../../shared/api/http-client/http-client';
import {
  readRecord,
  readString,
} from '../../../../shared/api/response-reader/response-reader';
import type { GatewayApi, GatewayApiOptions } from './gateway-api.types';

const GATEWAY_TIMEOUT_MS = 20_000;
const GATEWAY_REJECTED = 'GATEWAY_REJECTED';

export const createGatewayApi = ({
  baseUrl,
  publicKey,
  fetchFn,
}: GatewayApiOptions): GatewayApi => {
  const client = createHttpClient({
    baseUrl: readApiBaseUrl(baseUrl),
    timeoutMs: GATEWAY_TIMEOUT_MS,
    headers: { Authorization: `Bearer ${publicKey}` },
    fetchFn,
    // The gateway words its errors differently from our backend.
    readErrorCode: () => GATEWAY_REJECTED,
  });

  return {
    getAcceptance: async () => {
      const data = readRecord(
        readRecord(await client.get(['merchants', publicKey])).data,
      );
      return {
        acceptanceToken: readString(
          readRecord(data.presigned_acceptance),
          'acceptance_token',
        ),
        personalDataToken: readString(
          readRecord(data.presigned_personal_data_auth),
          'acceptance_token',
        ),
      };
    },
    tokenizeCard: async (card) => {
      const answer = await client.post(['tokens', 'cards'], {
        number: card.number,
        cvc: card.cvc,
        exp_month: card.expMonth,
        exp_year: card.expYear,
        card_holder: card.holder,
      });
      return readString(readRecord(readRecord(answer).data), 'id');
    },
  };
};
