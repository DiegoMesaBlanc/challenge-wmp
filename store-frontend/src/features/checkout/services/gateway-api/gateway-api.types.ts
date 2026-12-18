import type { HttpClient } from '../../../../shared/api/http-client/http-client.types';
import type { Acceptance } from '../../types/acceptance.types';
import type { CardInput } from '../../types/card.types';

export interface GatewayApiOptions {
  // Already pointed at the gateway; the composition root builds it.
  readonly client: HttpClient;
  readonly publicKey: string;
}

export interface GatewayApi {
  getAcceptance(): Promise<Acceptance>;
  // Returns the token that stands for the card; the card itself is not kept.
  tokenizeCard(card: CardInput): Promise<string>;
}
