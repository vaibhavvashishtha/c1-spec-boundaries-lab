// npm run evidence: the ship gate. Runs every check in order and says READY TO SHIP or what's missing.
// npm run scope is not part of it: scope is checked per task, while you work.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { root } from './cards.js';

const steps: [string, string[]][] = [
  ['npm run check (tests and typecheck)', ['run', '-s', 'check']],
  ['npm run contract-check', ['run', '-s', 'contract-check']],
  ['npm run collection', ['run', '-s', 'collection']],
  ['npm run replay -- incident', ['run', '-s', 'replay', '--', 'incident']],
];

const missing: string[] = [];
for (const [name, args] of steps) {
  const run = spawnSync('npm', args, { cwd: root, encoding: 'utf8' });
  const ok = run.status === 0;
  const lines = `${run.stdout}${run.stderr}`.split('\n').map((l) => l.trim()).filter(Boolean);
  const last = [...lines].reverse().find((l) => /✓|✗|Tests\s/.test(l)) ?? lines.pop() ?? '';
  console.log(`${ok ? '✓' : '✗'} ${name}${last ? `: ${last.replace(/^[✓✗]\s*/, '')}` : ''}`);
  if (!ok) missing.push(`${name} fails. Run it on its own to see why.`);
}

// The decision record: there, no <placeholders> left, and the three sections a reviewer reads first are filled in.
const adr = join(root, 'docs', 'adr', 'ADR-001.md');
const adrProblems: string[] = [];
if (!existsSync(adr)) {
  adrProblems.push('docs/adr/ADR-001.md does not exist: copy docs/adr/TEMPLATE.md and fill it in');
} else {
  const text = readFileSync(adr, 'utf8');
  const placeholders = text.match(/<[a-z][^<>\n]*>/gi)?.filter((p) => !/^<\/?(br|code|b|i|em|strong)>$/i.test(p)) ?? [];
  if (placeholders.length) adrProblems.push(`ADR-001.md still has placeholders: ${[...new Set(placeholders)].slice(0, 3).join(' ')}`);
  for (const heading of ['Alternatives rejected', 'Evidence', 'Approved by']) {
    const section = text.match(new RegExp(`^##\\s+${heading}[^\\n]*\\n([\\s\\S]*?)(?=^##\\s|(?![\\s\\S]))`, 'm'))?.[1] ?? '';
    if (!section.trim()) adrProblems.push(`ADR-001.md: the "${heading}" section is missing or empty`);
  }
}
console.log(`${adrProblems.length ? '✗' : '✓'} docs/adr/ADR-001.md${adrProblems.length ? '' : ': filled in, with alternatives, evidence and approval'}`);
missing.push(...adrProblems);

if (missing.length === 0) {
  console.log('\nREADY TO SHIP');
} else {
  console.log('\nNot ready to ship. Missing:');
  missing.forEach((m, i) => console.log(`  ${i + 1}. ${m}`));
  process.exit(1);
}
