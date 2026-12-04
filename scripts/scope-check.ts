// npm run scope: checks the working diff (plus untracked files) against the current task card.
// A file counts as changed only if it differs from main AND from `git merge-base main HEAD` (or is untracked),
// so a commit that lands on main later (a README fix, say) doesn't show up as "out of scope" on a branch.
// Line counts come from the diff against main. On main itself both bases are HEAD.
// A card with `base: head` (Session 4) is measured from the commit recorded by npm run task instead.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { currentTask, fail, readCard, root } from './cards.js';

const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();

const task = currentTask();
if (!task) fail('No current task. Run: npm run task -- T-101');
const card = readCard(task.id);

let base = 'HEAD';
let label: string;
let mergeBase: string;
if (card.base === 'head') {
  if (!task.base) fail(`${card.id} is measured from the commit where it was set. Run: npm run task -- ${card.id}`);
  base = task.base;
  mergeBase = base;
  label = `the commit where ${card.id} was set (${base.slice(0, 7)})`;
} else {
  try { base = git('rev-parse', '--verify', '--quiet', 'main'); } catch { /* no main branch: compare with HEAD */ }
  label = base === git('rev-parse', 'HEAD') || base === 'HEAD' ? 'HEAD' : `main (${base.slice(0, 7)})`;
  mergeBase = base;
  try { mergeBase = git('merge-base', base, 'HEAD'); } catch { /* unrelated histories: use main only */ }
}
const sinceMergeBase = new Set(git('diff', '--name-only', mergeBase).split('\n').filter(Boolean));

const changed = new Map<string, number>();
for (const line of git('diff', '--numstat', base).split('\n').filter(Boolean)) {
  const [added = '0', deleted = '0', file = ''] = line.split('\t');
  if (!sinceMergeBase.has(file)) continue; // differs only because main moved on
  // npm rewrites the lockfile on install (different npm versions write it differently). A real dependency
  // change still shows up, because package.json changes with it.
  if (file === 'package-lock.json') continue;
  changed.set(file, (Number(added) || 0) + (Number(deleted) || 0));
}
for (const file of git('ls-files', '--others', '--exclude-standard').split('\n').filter(Boolean)) {
  changed.set(file, readFileSync(join(root, file), 'utf8').split('\n').length);
}

const files = [...changed.keys()];
const outside = files.filter((f) => !card.scope.includes(f));
const prod = files.filter((f) => f.startsWith('src/'));
const lines = [...changed.values()].reduce((a, b) => a + b, 0);
const brief = files.filter((f) => f.startsWith('brief/'));

console.log(`${card.id} · ${card.title}`);
console.log(`Comparing with ${label}: ${files.length} changed file(s), ${lines} changed line(s)\n`);

const problems: string[] = [];
function rule(ok: boolean, text: string, problem: string) {
  console.log(`${ok ? '✓' : '✗'} ${text}`);
  if (!ok) problems.push(problem);
}
rule(outside.length === 0, 'every changed file is in scope', `Out of scope: ${outside.join(', ')}`);
rule(prod.length <= card.max_prod_files, `production files changed: ${prod.length} (max ${card.max_prod_files})`,
  `Too many production files: ${prod.length} > ${card.max_prod_files}`);
rule(lines <= card.max_changed_lines, `lines changed: ${lines} (max ${card.max_changed_lines})`,
  `Too many changed lines: ${lines} > ${card.max_changed_lines}`);
rule(brief.length === 0, 'no file under brief/ changed', `The brief changed: ${brief.join(', ')}`);

if (problems.length === 0) {
  console.log('\nIN SCOPE');
} else {
  console.log('\nOUT OF SCOPE:');
  problems.forEach((p, i) => console.log(`  ${i + 1}. ${p}`));
  console.log('Undo the extra changes, or ask the human to widen the task or start a new one.');
  process.exit(1);
}
