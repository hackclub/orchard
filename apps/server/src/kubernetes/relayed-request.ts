import * as http from 'node:http';
import { Duplex, type Readable, type Writable } from 'node:stream';

export interface RequestChannel {
  stdin: Writable;
  stdout: Readable;
  stderr(): string;
  close(): void;
}

export interface RelayedRequest {
  method: string;
  path: string;
  host: string;
  timeoutMs: number;
  maxBodyBytes: number;
}

export interface RelayedResponse {
  status: number;
  statusText: string;
  headers: Record<string, string[]>;
  body: string;
  bodyEncoding: 'utf8' | 'base64';
  truncated: boolean;
}

export class RelayTimeout extends Error {}

const MAX_HEADER_BYTES = 64 * 1024;

export function encodeBody(
  body: Buffer,
  truncated: boolean
): Pick<RelayedResponse, 'body' | 'bodyEncoding'> {
  try {
    const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
    return { body: decoder.decode(body, { stream: truncated }), bodyEncoding: 'utf8' };
  } catch {
    return { body: body.toString('base64'), bodyEncoding: 'base64' };
  }
}

export function relayRequest(
  channel: RequestChannel,
  request: RelayedRequest
): Promise<RelayedResponse> {
  return new Promise((resolve, reject) => {
    const outgoing: Buffer[] = [];
    const body: Buffer[] = [];
    let size = 0;
    let response: http.IncomingMessage | null = null;
    let settled = false;
    let timer: NodeJS.Timeout | undefined;

    const socket = new Duplex({
      read() {},
      write(chunk, _encoding, callback) {
        outgoing.push(chunk);
        callback();
      }
    });
    const req = http.request({
      method: request.method,
      path: request.path,
      headers: {
        Host: request.host,
        'User-Agent': 'orchard-deploy-curl',
        Accept: '*/*',
        Connection: 'close'
      },
      maxHeaderSize: MAX_HEADER_BYTES,
      createConnection: () => socket
    });

    const settle = (action: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      channel.close();
      req.destroy();
      action();
    };
    const finish = (truncated: boolean) => {
      const res = response;
      if (!res) return;
      settle(() =>
        resolve({
          status: res.statusCode ?? 0,
          statusText: res.statusMessage ?? '',
          headers: { ...(res.headersDistinct as Record<string, string[]>) },
          ...encodeBody(Buffer.concat(body), truncated),
          truncated
        })
      );
    };
    const fail = (error: Error) => settle(() => reject(error));
    timer = setTimeout(() => {
      if (response) finish(true);
      else fail(new RelayTimeout('the app did not answer in time'));
    }, request.timeoutMs);

    const accept = (res: http.IncomingMessage) => {
      response = res;
      res.on('data', (chunk: Buffer) => {
        if (settled) return;
        const room = request.maxBodyBytes - size;
        body.push(chunk.subarray(0, room));
        size += Math.min(chunk.length, room);
        if (chunk.length > room) finish(true);
      });
      res.on('end', () => finish(false));
      res.on('error', fail);
    };
    req.on('response', accept);
    req.on('upgrade', (res) => {
      response = res;
      finish(false);
    });
    req.on('error', fail);
    req.on('finish', () => {
      channel.stdin.write(`${Buffer.concat(outgoing).toString('base64')}\n`);
    });

    channel.stdout.on('data', (chunk: Buffer) => {
      if (!settled) socket.push(chunk);
    });
    channel.stdout.on('end', () => {
      if (!settled) socket.push(null);
    });
    req.end();
  });
}
