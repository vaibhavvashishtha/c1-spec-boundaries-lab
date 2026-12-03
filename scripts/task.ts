// npm run task -- T-101: sets the current task (writes .current-task) and prints its boundary.
// A card with `base: head` also records the current commit, so npm run scope measures the task from there.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fail, readCard, root } from './cards.js';

const id = process.argv[2];
if (!id) fail('Which task? Example: npm run task -- T-101');

const card = readCard(id);
const base = card.base === 'head' ? execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim() : '';
writeFileSync(join(root, '.current-task'), base ? `${card.id} ${base}\n` : `${card.id}\n`);

console.log(`Current task: ${card.id} · ${card.title}`);
if (base) console.log(`Measured from: this commit (${base.slice(0, 7)}). Commit as you go; npm run scope still counts the whole task.`);
console.log(`Scope (the only files you may change):`);
for (const file of card.scope) console.log(`  - ${file}`);
console.log(`Limits: at most ${card.max_prod_files} production files, at most ${card.max_changed_lines} changed lines`);
console.log(`Check with: npm run scope`);
