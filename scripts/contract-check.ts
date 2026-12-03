// npm run contract-check: static checks on contracts/orders.v2.yaml, the things an AI draft usually gets wrong.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { root } from './cards.js';

const file = join(root, 'contracts', 'orders.v2.yaml');
if (!existsSync(file)) {
  console.log('✗ contracts/orders.v2.yaml not found: draft it first (LAB-S4.md part 2)');
  process.exit(1);
}

// YAML from a learner or an AI can be any shape, so this script reads it loosely and checks as it goes.
type Node = Record<string, any>;
const text = readFileSync(file, 'utf8');
let doc: Node;
try {
  doc = (parse(text) ?? {}) as Node;
} catch (err) {
  console.log(`✗ contracts/orders.v2.yaml is not valid YAML: ${(err as Error).message.split('\n')[0]}`);
  process.exit(1);
}

// Follow a local $ref such as '#/components/parameters/IdempotencyKey'.
const resolve = (node: Node | undefined): Node | undefined => {
  if (!node || typeof node.$ref !== 'string') return node;
  return resolve(node.$ref.replace(/^#\//, '').split('/').reduce((n: Node | undefined, k: string) => n?.[k], doc));
};

const METHODS = ['get', 'put', 'post', 'patch', 'delete'];
const operations: { name: string; op: Node; params: Node[] }[] = [];
for (const [path, item] of Object.entries((doc.paths ?? {}) as Record<string, Node>)) {
  for (const method of METHODS) {
    const op = item?.[method] as Node | undefined;
    if (!op) continue;
    const params = [...(item.parameters ?? []), ...(op.parameters ?? [])].map(resolve).filter(Boolean) as Node[];
    operations.push({ name: `${method.toUpperCase()} ${path}`, op, params });
  }
}

const create = operations.find((o) => o.name === 'POST /v2/orders');
const key = create?.params.find((p) => p.in === 'header' && String(p.name).toLowerCase() === 'idempotency-key');
const versionHeaders = operations.filter((o) => o.params.some((p) => String(p.name).toLowerCase() === 'x-api-version'));
const responses = Object.keys((create?.op.responses ?? {}) as Node);
const missingStatuses = ['402', '409', '422'].filter((s) => !responses.includes(s));
const errorProps = Object.keys(((resolve(doc.components?.schemas?.Error) ?? {}).properties ?? {}) as Node);
const missingProps = ['code', 'message', 'retryable'].filter((p) => !errorProps.includes(p));
const CODES = ['VALIDATION_FAILED', 'OUT_OF_STOCK', 'PAYMENT_DECLINED', 'ADDRESS_UNDELIVERABLE', 'UNSUPPORTED_VERSION', 'REQUEST_IN_PROGRESS', 'IDEMPOTENCY_KEY_REUSED'];
const missingCodes = CODES.filter((c) => !text.includes(c));
const perRequest = /unique per request/i.test(text);

const checks: [boolean, string][] = [
  [!!create && key?.required === true,
    !create ? 'POST /v2/orders is not defined'
      : !key ? 'POST /v2/orders has no Idempotency-Key header'
        : key.required === true ? 'POST /v2/orders requires an Idempotency-Key header' : 'POST /v2/orders has an Idempotency-Key header, but it is optional'],
  [versionHeaders.length === 0,
    versionHeaders.length === 0 ? 'no operation uses X-Api-Version (the version is in the path)' : `X-Api-Version is still used by: ${versionHeaders.map((o) => o.name).join(', ')}`],
  [!!create && missingStatuses.length === 0,
    missingStatuses.length === 0 && create ? 'POST /v2/orders defines 402, 409 and 422 responses' : `POST /v2/orders is missing responses: ${missingStatuses.join(', ')}`],
  [missingProps.length === 0,
    missingProps.length === 0 ? 'components.schemas.Error has code, message and retryable' : `components.schemas.Error is missing: ${missingProps.join(', ')}`],
  [missingCodes.length === 0,
    missingCodes.length === 0 ? 'all 7 error codes appear' : `missing error codes: ${missingCodes.join(', ')}`],
  [!perRequest,
    perRequest ? 'a field is described as "unique per request": a retry would get a new one, so it can\'t stop a duplicate' : 'no field is described as "unique per request"'],
];

for (const [ok, message] of checks) console.log(`${ok ? '✓' : '✗'} ${message}`);
const passed = checks.filter(([ok]) => ok).length;
console.log(`\n${passed === checks.length ? '✓' : '✗'} contract-check: ${passed} / ${checks.length} checks pass`);
process.exit(passed === checks.length ? 0 : 1);
