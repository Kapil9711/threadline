import { createServer } from 'node:http';
import { Duplex } from 'node:stream';
import type { Express } from 'express';

type Options = {
  method?: string;
  body?: unknown;
  raw?: string;
  token?: string;
  headers?: Record<string, string>;
};

export function request(app: Express, path: string, options: Options = {}) {
  const { method = 'GET', body, raw, token, headers = {} } = options;
  const content = raw ?? (body === undefined ? '' : JSON.stringify(body));
  const lines = [
    `${method} ${path} HTTP/1.1`, 'Host: localhost', 'Connection: close',
    `Content-Length: ${Buffer.byteLength(content)}`,
    ...(token ? [`Authorization: Bearer ${token}`] : []),
    ...(body === undefined && raw === undefined ? [] : ['Content-Type: application/json']),
    ...Object.entries({ 'X-Act-As-Client': 'ad1b49d5-92d1-47af-a09a-5a16efc6c061', ...headers })
      .map(([name, value]) => `${name}: ${value}`),
  ];
  return new Promise<{ status: number; headers: Record<string, string>; body: string; json: () => any }>((resolve, reject) => {
    const received: Buffer[] = [];
    const socket = new Duplex({
      read() {},
      write(chunk: Buffer, _encoding, callback) {
        received.push(Buffer.from(chunk));
        callback();
      },
    });
    const timeout = setTimeout(() => socket.destroy(new Error(`HTTP response timed out for ${path}`)), 5000);
    socket.once('error', (error) => { clearTimeout(timeout); reject(error); });
    socket.once('finish', () => {
      clearTimeout(timeout);
      const response = Buffer.concat(received);
      const end = response.indexOf('\r\n\r\n');
      const head = response.subarray(0, end).toString().split('\r\n');
      const status = Number(head.shift()?.split(' ')[1]);
      const responseHeaders = Object.fromEntries(head.map((header) => {
        const delimiter = header.indexOf(':');
        return [header.slice(0, delimiter).toLowerCase(), header.slice(delimiter + 1).trim()];
      }));
      let responseBody = response.subarray(end + 4).toString();
      if (responseHeaders['transfer-encoding'] === 'chunked') {
        const chunks: Buffer[] = [];
        let cursor = end + 4;
        while (cursor < response.length) {
          const separator = response.indexOf('\r\n', cursor);
          const size = parseInt(response.subarray(cursor, separator).toString(), 16);
          if (!size) break;
          chunks.push(response.subarray(separator + 2, separator + 2 + size));
          cursor = separator + 2 + size + 2;
        }
        responseBody = Buffer.concat(chunks).toString();
      }
      socket.destroy();
      resolve({ status, headers: responseHeaders, body: responseBody, json: () => JSON.parse(responseBody) });
    });
    // Drive Node's HTTP parser through a duplex stream. This exercises the Express stack without a listening socket.
    createServer(app).emit('connection', socket);
    socket.push(Buffer.from(lines.join('\r\n') + '\r\n\r\n' + content));
  });
}
