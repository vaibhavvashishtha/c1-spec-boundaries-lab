// PreToolUse hook: blocks Edit/Write/MultiEdit on files outside the current task's scope.
// Exit 0 = allow. Exit 2 = block (Claude Code shows stderr to the agent). Reads are never blocked.
import { existsSync, readFileSync } from 'node:fs';
import { basename, join, relative, resolve, sep } from 'node:path';

const root = process.env.CLAUDE_PROJECT_DIR || resolve(import.meta.dirname, '..', '..');
const input = JSON.parse(readFileSync(0, 'utf8') || '{}');

const WRITE_TOOLS = ['Edit', 'Write', 'MultiEdit'];
const filePath = input.tool_input?.file_path;
if (!WRITE_TOOLS.includes(input.tool_name) || !filePath) process.exit(0);

const file = relative(root, resolve(root, filePath)).split(sep).join('/');
if (file.startsWith('..')) process.exit(0); // outside this project: not this hook's job

const taskFile = join(root, '.current-task');
// The first word is the task id (Session 4 cards add the commit they started from after it).
const id = existsSync(taskFile) ? readFileSync(taskFile, 'utf8').trim().split(/\s+/)[0] : '';
if (!id) {
  console.error('Reminder: no current task is set. Run npm run task -- T-101 to set the task boundary.');
  process.exit(0);
}

const cardFile = join(root, 'tasks', `${id}.md`);
if (!existsSync(cardFile)) {
  console.error(`Reminder: .current-task says ${id}, but tasks/${id}.md does not exist.`);
  process.exit(0);
}
const scopeLine = readFileSync(cardFile, 'utf8').match(/^scope:\s*\[(.*)\]\s*$/m)?.[1] ?? '';
const scope = scopeLine.split(',').map((s) => s.trim()).filter(Boolean);

if (!scope.includes(file)) {
  const names = scope.map((s) => basename(s)).join(', ');
  console.error(
    `Blocked by task boundary: ${file} is not in ${id}'s scope (${names}). ` +
      'Ask the human to widen the task or start a new one.',
  );
  process.exit(2);
}
process.exit(0);
