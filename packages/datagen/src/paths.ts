// paths.ts — locates the repository root (first parent directory with pnpm-workspace.yaml).
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

export function findRepoRoot(start: string): string {
  let dir = resolve(start);
  for (;;) {
    if (existsSync(join(dir, 'pnpm-workspace.yaml'))) return dir;
    const parent = dirname(dir);
    if (parent === dir) {
      throw new Error(`Could not locate repository root (pnpm-workspace.yaml) from ${start}`);
    }
    dir = parent;
  }
}
