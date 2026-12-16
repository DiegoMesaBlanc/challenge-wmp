import type {
  StubDynamo,
  StubReply,
  StubRequest,
} from './stub-dynamo.types.js';
import { startStubServer } from './stub-server.js';

const asDynamo = (reply: StubReply): StubReply =>
  typeof reply === 'string'
    ? reply
    : {
        ...reply,
        headers: {
          ...reply.headers,
          'content-type': 'application/x-amz-json-1.0',
        },
      };

// An AWS JSON endpoint: each request names its operation in a header.
export const startStubDynamo = async (): Promise<StubDynamo> => {
  const requests: StubRequest[] = [];
  const server = await startStubServer(({ headers, body }) => {
    const target = String(headers['x-amz-target']);
    requests.push({
      operation: target.slice(target.indexOf('.') + 1),
      body: JSON.parse(body) as Record<string, unknown>,
    });
  });

  return {
    endpoint: server.endpoint,
    requests,
    reply: (...replies) => server.reply(...replies.map(asDynamo)),
    close: server.close,
  };
};
