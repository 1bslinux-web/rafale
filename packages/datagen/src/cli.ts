// cli.ts — `pnpm data:generate`: data/practice/raw → data/practice/*.json
// Usage: tsx src/cli.ts [--in <raw dir>] [--out <data/practice>] [--quiet]
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { findRepoRoot } from './paths';
import { buildPracticeBundle, writePracticeBundle } from './practice';

const { values } = parseArgs({
  options: {
    in: { type: 'string' },
    out: { type: 'string' },
    quiet: { type: 'boolean', default: false },
  },
  strict: true,
});

function main(): void {
  const repoRoot = findRepoRoot(process.cwd());
  const rawDir = values.in !== undefined ? resolve(values.in) : join(repoRoot, 'data', 'practice', 'raw');
  const outDir = values.out !== undefined ? resolve(values.out) : join(repoRoot, 'data', 'practice');
  const bundle = buildPracticeBundle(rawDir);
  writePracticeBundle(bundle, outDir);
  if (!values.quiet) {
    console.log(
      `done: ${bundle.index.languages.length} languages, ${bundle.stats.words} words, ` +
        `${bundle.stats.quotes} quotes, ${bundle.stats.code} code snippets → ${outDir}`,
    );
  }
}

main();
