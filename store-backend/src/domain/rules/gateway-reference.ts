export const buildGatewayReference = (
  transactionId: string,
  suffix: string,
): string => `${transactionId}_${suffix}`;
