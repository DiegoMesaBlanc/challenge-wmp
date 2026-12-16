export const buildGatewayReference = (
  transactionId: string,
  suffix: string,
): string => `${transactionId}_${suffix}`;

export const transactionIdFromReference = (reference: string): string =>
  reference.split('_', 1)[0];
