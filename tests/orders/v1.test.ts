// Tests for today's v1 behaviour. They pass, and they say nothing about retries. See docs/s4/incident-QB-88412.md.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type ServerHandle, startServer } from '../../src/orders/server.js';

const order = {
  partnerOrderRef: 'SN-1',
  items: [{ sku: 'SKU-MUG', quantity: 2 }],
  deliveryAddress: { line1: '14 Lake View Road', city: 'Pune', pincode: '411001' },
  paymentToken: 'tok_sn_1',
};

let server: ServerHandle;
beforeEach(async () => { server = await startServer(0); });
afterEach(async () => { await server.close(); });

const post = (path: string, body?: unknown) =>
  fetch(server.url + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const json = (res: Response) => res.json() as Promise<{ data: { id: string }; error?: string }>;

describe('v1 POST /orders', () => {
  it('creates an order, requests a shipment and captures the payment', async () => {
    const res = await post('/orders', order);
    expect(res.status).toBe(201);
    expect((await json(res)).data).toMatchObject({ partnerOrderRef: 'SN-1', status: 'CONFIRMED', totalPaise: 79_800 });
    expect(server.counters()).toMatchObject({ orders: 1, shipments: 1, captures: 1 });
  });

  it('answers every failure with the same generic 400', async () => {
    const declined = await post('/orders', { ...order, paymentToken: 'tok_declined' });
    const soldOut = await post('/orders', { ...order, items: [{ sku: 'SKU-SOLD-OUT', quantity: 1 }] });
    for (const res of [declined, soldOut]) {
      expect(res.status).toBe(400);
      expect((await json(res)).error).toBe('Bad request');
    }
  });
});

describe('v1 POST /orders/{id}/cancel', () => {
  it('cancels an order and sends one refund', async () => {
    const created = (await json(await post('/orders', order))).data;
    const res = await post(`/orders/${created.id}/cancel`);
    expect(res.status).toBe(200);
    expect(server.counters().refunds).toBe(1);
  });
});
