// npm run replay -- incident | cancel: replays a real incident against the code in this folder, in-process.
// incident = QB-88412 (QuickBasket's create, timed out at 3 s and retried). cancel = CartCo's cancel of CC-20931.
import { randomUUID } from 'node:crypto';
import { startServer } from '../src/orders/server.js';
import { call, hasRoute } from './http.js';

const which = process.argv[2];
if (which !== 'incident' && which !== 'cancel') {
  console.error('✗ Which replay? npm run replay -- incident   or   npm run replay -- cancel');
  process.exit(1);
}

const start = Date.now();
const t = () => `${((Date.now() - start) / 1000).toFixed(2).padStart(5)} s`;
const line = (who: string, text: string) => console.log(`  ${t()}  ${who.padEnd(12)} ${text}`);

const server = await startServer(0, (event) => line('Kartly', event));

const TIMEOUT_MS = 3000;
const MAX_RETRY_AFTER = 3;

// A partner's client: times out at 3 s and retries once with the same body; on 409 it honours Retry-After, up to 3 times.
// It sends the same Idempotency-Key on every attempt (one per purchase), and a fresh X-Request-Id per attempt.
async function partnerClient(partner: string, path: string, body: unknown, idempotencyKey: string): Promise<void> {
  let timeouts = 0;
  let waits = 0;
  for (;;) {
    const headers = { 'Idempotency-Key': idempotencyKey, 'X-Request-Id': randomUUID() };
    line(partner, `→ POST ${path}`);
    const reply = await call(server.url + path, 'POST', headers, body, TIMEOUT_MS);
    if (reply === 'timeout') {
      line(partner, `timed out after ${TIMEOUT_MS / 1000} s`);
      if (++timeouts > 1) return;
      line(partner, 'retrying with the same body');
      continue;
    }
    const code = typeof reply.body.code === 'string' ? ` ${reply.body.code}` : '';
    const replayed = reply.headers.get('idempotent-replayed') === 'true' ? ' (Idempotent-Replayed: true)' : '';
    line(partner, `← ${reply.status}${code}${replayed}`);
    const retryAfter = Number(reply.headers.get('retry-after'));
    if (reply.status === 409 && retryAfter > 0 && waits++ < MAX_RETRY_AFTER) {
      line(partner, `waiting ${retryAfter} s (Retry-After), then retrying`);
      await new Promise((r) => setTimeout(r, retryAfter * 1000));
      continue;
    }
    return;
  }
}

let failed: boolean;
if (which === 'incident') {
  const v2 = await hasRoute(`${server.url}/v2/orders`);
  const path = v2 ? '/v2/orders' : '/orders';
  console.log(`Replaying incident QB-88412: QuickBasket creates an order, using ${v2 ? 'v2' : 'v1'} (POST ${path})\n`);
  const purchase = {
    partnerOrderRef: 'QB-88412',
    items: [{ sku: 'SKU-KETTLE', quantity: 1 }, { sku: 'SKU-TEA', quantity: 2 }],
    deliveryAddress: { line1: '14 Lake View Road', city: 'Pune', pincode: '411001' },
    paymentToken: 'tok_qb_88412',
  };
  await partnerClient('QuickBasket', path, purchase, 'qb-purchase-88412');
  await server.settled();
  const c = server.counters();
  failed = c.orders > 1 || c.shipments > 1 || c.captures > 1;
  console.log(`\norders ${c.orders} · shipments ${c.shipments} · captures ${c.captures}   ${failed ? '✗ DOUBLE SHIPMENT' : '✓ NO DOUBLE SHIPMENT'}`);
} else {
  const v2 = await hasRoute(`${server.url}/v2/orders/CC-20931/cancel`);
  const path = v2 ? '/v2/orders/CC-20931/cancel' : '/orders/CC-20931/cancel';
  console.log(`Replaying the cancel incident: CartCo cancels CC-20931, using ${v2 ? 'v2' : 'v1'} (POST ${path})\n`);
  await partnerClient('CartCo', path, { reason: 'CUSTOMER_REQUEST' }, 'cartco-cancel-20931');
  await server.settled();
  const c = server.counters();
  failed = c.refunds > 1;
  console.log(`\nrefunds ${c.refunds}   ${failed ? '✗ DOUBLE REFUND' : '✓ NO DOUBLE REFUND'}`);
}

await server.close();
process.exit(failed ? 1 : 0);
