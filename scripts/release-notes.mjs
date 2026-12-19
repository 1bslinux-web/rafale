#!/usr/bin/env node
// release-notes.mjs — extracts the CHANGELOG section for a release tag's version.
// The Release workflow uses the result for both latest.json and the GitHub release.
//
// Usage: node scripts/release-notes.mjs --tag v0.2.1 [--file CHANGELOG.md] [--out release-notes.md]
import { readFileSync, writeFileSync } from 'node:fs';

function opt(name) {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return undefined;
  const value = process.argv[index + 1];
  if (value === undefined || value.startsWith('--')) throw new Error(`missing --${name}`);
  return value;
}

const tag = opt('tag');
if (tag === undefined) throw new Error('missing --tag');
const file = opt('file') ?? 'CHANGELOG.md';
const version = tag.replace(/^v/, '');
if (!/^\d+\.\d+\.\d+(?:[-+].+)?$/.test(version)) throw new Error(`not a version tag: ${tag}`);

const lines = readFileSync(file, 'utf8').split(/\r?\n/);
const escaped = version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const heading = new RegExp(`^## \\[?${escaped}\\]?(?:\\s|$)`);
const start = lines.findIndex((line) => heading.test(line));
if (start === -1) throw new Error(`${file}: no section for ${version}`);

let end = lines.length;
for (let i = start + 1; i < lines.length; i += 1) {
  if (/^##\s/.test(lines[i])) {
    end = i;
    break;
  }
}
const body = lines.slice(start + 1, end).join('\n').trim();
if (body === '') throw new Error(`${file}: the section for ${version} is empty`);

const out = opt('out');
if (out !== undefined) {
  writeFileSync(out, `${body}\n`);
  console.log(`wrote ${out} from the ${version} section of ${file} (${body.split('\n').length} lines)`);
} else {
  process.stdout.write(`${body}\n`);
}
