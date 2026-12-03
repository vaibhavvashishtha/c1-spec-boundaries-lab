// A tiny HTTP server for Kartly's order API (node:http, no framework). startServer(0) picks a free port.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { send, sendError } from './errors.js';
import { type Counters, type Log, OrderService } from './orders.js';

export interface ServerHandle {
  url: string;
  close(): Promise<void>;
  counters(): Counters;
  settled(): Promise<void>; // resolves when no request is still being worked on
}

type Handler = (req: IncomingMessage, res: ServerResponse, body: unknown, params: string[]) => Promise<void>;
interface Route { method: string; path: RegExp; handler: Handler }

export async function startServer(port = 0, log: Log = () => {}): Promise<ServerHandle> {
  const service = new OrderService(log);

  const routes: Route[] = [
    // v1: POST /orders, with an X-Api-Version header whose missing value is undefined. It is ignored here.
    { method: 'POST', path: /^\/orders$/, handler: async (_req, res, body) => {
      try { send(res, 201, { data: await service.create(body) }); } catch (err) { sendError(res, err); }
    } },
    { method: 'POST', path: /^\/orders\/([^/]+)\/cancel$/, handler: async (_req, res, _body, [id = '']) => {
      try { send(res, 200, { data: await service.cancel(id) }); } catch (err) { sendError(res, err); }
    } },
    // v2 cancel, from the draft contracts/cancel.v2.yaml: de-duplicated on X-Request-Id.
    { method: 'POST', path: /^\/v2\/orders\/([^/]+)\/cancel$/, handler: async (req, res, _body, [id = '']) => {
      const requestId = req.headers['x-request-id'];
      try { send(res, 200, { data: await service.cancelByRequestId(typeof requestId === 'string' ? requestId : undefined, id) }); } catch (err) { sendError(res, err); }
    } },
    { method: 'GET', path: /^\/__counters$/, handler: async (_req, res) => send(res, 200, service.counters) },
  ];

  let inFlight = 0;
  let waiters: (() => void)[] = [];
  const server = createServer((req, res) => {
    inFlight++;
    handle(req, res).finally(() => {
      inFlight--;
      if (inFlight === 0) { waiters.forEach((w) => w()); waiters = []; }
    });
  });

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const path = new URL(req.url ?? '/', 'http://localhost').pathname;
    const matches = routes.filter((r) => r.path.test(path));
    if (matches.length === 0) return send(res, 404, { error: 'Not found' });
    const route = matches.find((r) => r.method === req.method);
    if (!route) return send(res, 405, { error: 'Method not allowed' });

    const raw = await readBody(req);
    let body: unknown;
    try { body = raw ? JSON.parse(raw) : undefined; } catch { return sendError(res, new Error('The body is not valid JSON')); }
    await route.handler(req, res, body, route.path.exec(path)?.slice(1) ?? []);
  }

  await new Promise<void>((resolve) => server.listen(port, '127.0.0.1', resolve));
  const { port: actual } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${actual}`,
    counters: () => ({ ...service.counters }),
    settled: () => (inFlight === 0 ? Promise.resolve() : new Promise((resolve) => waiters.push(resolve))),
    close: () => new Promise((resolve) => { server.closeAllConnections(); server.close(() => resolve()); }),
  };
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let data = '';
    req.setEncoding('utf8');
    req.on('data', (chunk: string) => { data += chunk; });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

// npm run serve: run it on port 3000 to try it with curl.
if (import.meta.url === `file://${process.argv[1]}`) {
  const handle = await startServer(Number(process.env.PORT ?? 3000), (e) => console.log(e));
  console.log(`Kartly order API on ${handle.url}`);
}
