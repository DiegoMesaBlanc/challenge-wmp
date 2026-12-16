import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

import type {
  ReceivedRequest,
  StubReply,
  StubServer,
} from './stub-dynamo.types.js';

// A local HTTP endpoint that records each request and answers from a script.
export const startStubServer = async (
  record: (request: ReceivedRequest) => void,
): Promise<StubServer> => {
  const replies: StubReply[] = [];

  const server = createServer((request, response) => {
    let raw = '';
    request.on('data', (chunk: Buffer) => (raw += chunk.toString()));
    request.on('end', () => {
      const { method = '', url = '', headers } = request;
      record({ method, url, headers, body: raw });

      const reply: StubReply = replies.shift() ?? { status: 200, body: {} };
      if (reply === 'hang') return;
      if (reply === 'stall') {
        response.writeHead(200, { 'content-type': 'application/json' });
        response.write('{');
        return;
      }
      response.writeHead(reply.status, {
        'content-type': 'application/json',
        ...reply.headers,
      });
      response.end(
        typeof reply.body === 'string'
          ? reply.body
          : JSON.stringify(reply.body),
      );
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;

  return {
    endpoint: `http://127.0.0.1:${port}`,
    reply: (...next) => void replies.push(...next),
    close: async () => {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    },
  };
};
