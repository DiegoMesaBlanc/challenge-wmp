import type { FetchLike } from '../../../../shared/api/http-client/http-client.types';
import type { Acceptance } from '../../types/acceptance.types';
import type { CardInput } from '../../types/card.types';

export interface GatewayApiOptions {
  readonly baseUrl: string;
  readonly publicKey: string;
  readonly fetchFn?: FetchLike;
}

export interface GatewayApi {
  getAcceptance(): Promise<Acceptance>;
  // Returns the token that stands for the card; the card itself is not kept.
  tokenizeCard(card: CardInput): Promise<string>;
}
