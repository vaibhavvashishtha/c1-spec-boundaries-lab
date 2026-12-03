// npm run collection: sends every request in requests/ (in file-name order) to an in-process server
// and checks each reply against what the corrected v2 contract says. It fails until v2 is built.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { startServer } from '../src/orders/server.js';
import { root } from './cards.js';
import { call } from './http.js';

interface Sample {
  name: string;
  partner: string;
  method: string;
  path: string;
  headers?: Record<string, string>;
  body?: unknown;
  expect: { status: number; code?: string; headers?: Record<string, string> };
}

const dir = join(root, 'requests');
const files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
const server = await startServer(0);

let passed = 0;
console.log(`Request collection: ${files.length} requests, written for the corrected v2 contract\n`);
for (const file of files) {
  const s = JSON.parse(readFileSync(join(dir, file), 'utf8')) as Sample;
  const reply = await call(server.url + s.path, s.method, s.headers ?? {}, s.body);
  const problems: string[] = [];
  if (reply === 'timeout') {
    problems.push('no reply');
  } else {
    if (reply.status !== s.expect.status) problems.push(`status ${reply.status}, expected ${s.expect.status}`);
    if (s.expect.code && reply.body.code !== s.expect.code) {
      problems.push(`code ${String(reply.body.code ?? 'none')}, expected ${s.expect.code}`);
    }
    for (const [name, value] of Object.entries(s.expect.headers ?? {})) {
      const got = reply.headers.get(name);
      if (got !== value) problems.push(`header ${name}: ${got ?? 'missing'}, expected ${value}`);
    }
  }
  if (problems.length === 0) passed++;
  console.log(`${problems.length === 0 ? '✓' : '✗'} ${s.name} (${s.partner}: ${s.method} ${s.path})`);
  for (const p of problems) console.log(`    ${p}`);
}

await server.settled();
await server.close();
console.log(`\n${passed === files.length ? '✓' : '✗'} collection: ${passed} / ${files.length} requests behave as the v2 contract says`);
process.exit(passed === files.length ? 0 : 1);
