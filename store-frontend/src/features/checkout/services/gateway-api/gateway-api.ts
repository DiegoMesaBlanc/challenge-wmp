import {
  readRecord,
  readString,
} from '../../../../shared/api/response-reader/response-reader';
import type { GatewayApi, GatewayApiOptions } from './gateway-api.types';

export const createGatewayApi = ({
  client,
  publicKey,
}: GatewayApiOptions): GatewayApi => ({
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
});
