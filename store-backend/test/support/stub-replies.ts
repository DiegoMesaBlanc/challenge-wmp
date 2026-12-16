import type { StubReply } from './stub-dynamo.types.js';

const errorType = (name: string) => `com.amazonaws.dynamodb.v20120810#${name}`;

export const serverError: StubReply = {
  status: 500,
  body: { __type: errorType('InternalServerError'), message: 'stub' },
};

export const conditionFailed: StubReply = {
  status: 400,
  body: {
    __type: errorType('ConditionalCheckFailedException'),
    message: 'stub',
  },
};

export const cancelled = (...codes: readonly string[]): StubReply => ({
  status: 400,
  body: {
    __type: errorType('TransactionCanceledException'),
    message: 'stub',
    CancellationReasons: codes.map((Code) => ({ Code })),
  },
});
