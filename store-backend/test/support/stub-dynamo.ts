import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

import type {
  StubDynamo,
  StubReply,
  StubRequest,
} from './stub-dynamo.types.js';

// A DynamoDB endpoint that records each request and answers from a script.
export const startStubDynamo = async (): Promise<StubDynamo> => {
  const requests: StubRequest[] = [];
  const replies: StubReply[] = [];

  const server = createServer((request, response) => {
    let raw = '';
    request.on('data', (chunk: Buffer) => (raw += chunk.toString()));
    request.on('end', () => {
      const target = String(request.headers['x-amz-target']);
      requests.push({
        operation: target.slice(target.indexOf('.') + 1),
        body: JSON.parse(raw) as Record<string, unknown>,
      });

      const reply = replies.shift() ?? { status: 200, body: {} };
      if (reply === 'hang') return;
      response.writeHead(reply.status, {
        'content-type': 'application/x-amz-json-1.0',
      });
      response.end(JSON.stringify(reply.body));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;

  return {
    endpoint: `http://127.0.0.1:${port}`,
    requests,
    reply: (...next) => void replies.push(...next),
    close: async () => {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    },
  };
};
