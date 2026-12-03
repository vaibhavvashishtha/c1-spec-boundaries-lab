// Order logic for Kartly's order API: an in-memory store, plus counters the replay scripts read.
import { OrderError } from './errors.js';

export interface OrderItem {
  sku: string;
  quantity: number;
}
export interface OrderRequest {
  partnerOrderRef: string;
  items: OrderItem[];
  deliveryAddress: { line1: string; city: string; pincode: string };
  paymentToken: string;
}
export interface Order {
  id: string;
  partnerOrderRef: string;
  status: 'CONFIRMED' | 'CANCELLED';
  items: OrderItem[];
  totalPaise: number;
}
export interface Counters {
  orders: number;
  shipments: number;
  captures: number;
  refunds: number;
}

// Fixtures. The first request for these takes 3.4 s (a slow payment gateway), like the real incidents.
export const SLOW_FIRST_CREATE = 'QB-88412';
export const SLOW_FIRST_CANCEL = 'CC-20931';
export const SLOW_MS = 3400;

export const PRICES_PAISE: Record<string, number> = { 'SKU-TEA': 24_900, 'SKU-MUG': 39_900, 'SKU-KETTLE': 1_89_900, 'SKU-SOLD-OUT': 99_900 };
const SOLD_OUT = new Set(['SKU-SOLD-OUT']);
const DECLINED_TOKEN = 'tok_declined';
const UNDELIVERABLE_PINCODE = '000000';

export type Log = (event: string) => void;

// Idempotency: one entry per Idempotency-Key, kept 24 hours. `order` is empty while the first attempt is still running.
export const KEY_TTL_MS = 24 * 60 * 60 * 1000;
interface KeyEntry { body: string; at: number; order?: Order }
export interface CreateResult { order: Order; replayed: boolean }

export class OrderService {
  readonly orders = new Map<string, Order>();
  readonly counters: Counters = { orders: 0, shipments: 0, captures: 0, refunds: 0 };
  private seq = 1000;
  private slowDone = new Set<string>();
  private keys = new Map<string, KeyEntry>();
  now = () => Date.now();

  constructor(private readonly log: Log = () => {}) {
    // CartCo's order from the cancel incident already exists.
    this.orders.set(SLOW_FIRST_CANCEL, {
      id: SLOW_FIRST_CANCEL, partnerOrderRef: 'CARTCO-5531', status: 'CONFIRMED', items: [{ sku: 'SKU-KETTLE', quantity: 1 }], totalPaise: 1_89_900,
    });
  }

  async create(input: unknown): Promise<Order> {
    const req = validate(input);
    if (req.items.some((i) => SOLD_OUT.has(i.sku))) throw new OrderError('OUT_OF_STOCK', 'An item is out of stock');
    if (req.deliveryAddress.pincode === UNDELIVERABLE_PINCODE) throw new OrderError('ADDRESS_UNDELIVERABLE', 'We do not deliver to this pincode');
    if (req.paymentToken === DECLINED_TOKEN) throw new OrderError('PAYMENT_DECLINED', 'The payment was declined');
    await this.slowOnce(`create:${req.partnerOrderRef}`, req.partnerOrderRef === SLOW_FIRST_CREATE);

    const order: Order = {
      id: `KRT-${++this.seq}`, partnerOrderRef: req.partnerOrderRef, status: 'CONFIRMED', items: req.items,
      totalPaise: req.items.reduce((sum, i) => sum + (PRICES_PAISE[i.sku] ?? 0) * i.quantity, 0),
    };
    this.orders.set(order.id, order);
    this.counters.orders++;
    this.counters.shipments++;
    this.counters.captures++;
    this.log(`order ${order.id} created for ${order.partnerOrderRef} · shipment requested · payment captured`);
    return order;
  }

  // The retry rule: the same purchase (same key, same body) within 24 hours returns the original order.
  async createOnce(key: string, input: unknown): Promise<CreateResult> {
    const body = canonical(input);
    const seen = this.keys.get(key);
    if (seen && this.now() - seen.at < KEY_TTL_MS) {
      if (seen.body !== body) throw new OrderError('IDEMPOTENCY_KEY_REUSED', 'This Idempotency-Key was already used for a different request');
      if (!seen.order) throw new OrderError('REQUEST_IN_PROGRESS', 'An earlier attempt with this Idempotency-Key is still being worked on');
      this.log(`replayed order ${seen.order.id} for Idempotency-Key ${key}: nothing new created`);
      return { order: seen.order, replayed: true };
    }
    const entry: KeyEntry = { body, at: this.now() };
    this.keys.set(key, entry);
    try {
      entry.order = await this.create(input);
      return { order: entry.order, replayed: false };
    } catch (err) {
      this.keys.delete(key); // nothing was created, so the purchase can be tried again
      throw err;
    }
  }

  async cancel(id: string): Promise<Order> {
    const order = this.orders.get(id);
    if (!order) throw new OrderError('ORDER_NOT_FOUND', `No order ${id}`);
    if (order.status === 'CANCELLED') throw new OrderError('ALREADY_CANCELLED', `Order ${id} is already cancelled`);
    await this.slowOnce(`cancel:${id}`, id === SLOW_FIRST_CANCEL);

    order.status = 'CANCELLED';
    this.counters.refunds++;
    this.log(`order ${id} cancelled · refund sent`);
    return order;
  }

  private async slowOnce(key: string, slow: boolean): Promise<void> {
    if (!slow || this.slowDone.has(key)) return;
    this.slowDone.add(key);
    await new Promise((r) => setTimeout(r, SLOW_MS));
  }
}

// The same JSON with keys in any order gives the same string.
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${canonical((value as Record<string, unknown>)[k])}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

function validate(input: unknown): OrderRequest {
  const bad = (why: string): never => { throw new OrderError('VALIDATION_FAILED', why); };
  const body = (typeof input === 'object' && input !== null ? input : bad('The body must be a JSON object')) as Record<string, unknown>;
  if (typeof body.partnerOrderRef !== 'string' || !body.partnerOrderRef) bad('partnerOrderRef is required');
  if (!Array.isArray(body.items) || body.items.length === 0) bad('items must list at least one item');
  for (const item of body.items as Record<string, unknown>[]) {
    if (typeof item?.sku !== 'string' || !(item.sku in PRICES_PAISE)) bad(`Unknown sku ${String(item?.sku)}`);
    if (!Number.isInteger(item.quantity) || (item.quantity as number) < 1) bad('quantity must be a whole number, 1 or more');
  }
  const address = body.deliveryAddress as Record<string, unknown> | undefined;
  if (typeof address?.pincode !== 'string' || !/^\d{6}$/.test(address.pincode)) bad('deliveryAddress.pincode must be 6 digits');
  if (typeof body.paymentToken !== 'string' || !body.paymentToken) bad('paymentToken is required');
  return body as unknown as OrderRequest;
}
