// Reads a task card (tasks/T-101.md) and its small YAML front-matter block, and the current task.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const root = resolve(import.meta.dirname, '..');

export interface TaskCard {
  id: string;
  title: string;
  scope: string[];
  reads: string[];
  max_prod_files: number;
  max_changed_lines: number;
  base?: string; // 'head': measure the task from the commit where it was set (Session 4 cards)
}

export function readCard(id: string): TaskCard {
  const file = join(root, 'tasks', `${id}.md`);
  if (!existsSync(file)) {
    const ids = readdirSync(join(root, 'tasks')).filter((f) => /^T-\d+\.md$/.test(f)).map((f) => f.slice(0, -3));
    fail(`No task card tasks/${id}.md. Try one of: ${ids.join(', ')}`);
  }
  const block = readFileSync(file, 'utf8').match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
  const card: Record<string, unknown> = {};
  for (const line of block.split('\n')) {
    const [, key, raw = ''] = line.match(/^(\w+):\s*(.*)$/) ?? [];
    if (!key) continue;
    const value = raw.trim();
    card[key] = value.startsWith('[')
      ? value.slice(1, -1).split(',').map((s) => s.trim()).filter(Boolean)
      : /^\d+$/.test(value) ? Number(value) : value;
  }
  return card as unknown as TaskCard;
}

// .current-task holds the task id, and for a card with `base: head` also the commit it started from: "T-202 <sha>".
export function currentTask(): { id: string; base: string | null } | null {
  const file = join(root, '.current-task');
  const [id, base] = existsSync(file) ? readFileSync(file, 'utf8').trim().split(/\s+/) : [];
  return id ? { id, base: base ?? null } : null;
}

export function currentTaskId(): string | null {
  return currentTask()?.id ?? null;
}

export function fail(message: string): never {
  console.error(`✗ ${message}`);
  process.exit(1);
}
