#!/usr/bin/env node
// update-manifest.mjs — writes the Tauri updater's static manifest (latest.json) for a release.
// The release workflow uploads it next to the NSIS installer; installed apps fetch
// https://github.com/<repo>/releases/latest/download/latest.json to find the update.
//
// Usage: node scripts/update-manifest.mjs --tag v0.2.0 --exe path/Rafale.exe --repo owner/name --out latest.json [--notes "…" | --notes-file path]
import { readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';

function arg(name) {
  const index = process.argv.indexOf(`--${name}`);
  const value = index === -1 ? undefined : process.argv[index + 1];
  if (value === undefined || value.startsWith('--')) throw new Error(`missing --${name}`);
  return value;
}

function opt(name) {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return undefined;
  const value = process.argv[index + 1];
  if (value === undefined || value.startsWith('--')) throw new Error(`missing --${name}`);
  return value;
}

const tag = arg('tag');
const exe = arg('exe');
const repo = arg('repo');
const out = arg('out');
const notesText = opt('notes');
const notesFile = opt('notes-file');
if (notesText !== undefined && notesFile !== undefined) throw new Error('use either --notes or --notes-file');
const notes = notesFile !== undefined ? readFileSync(notesFile, 'utf8').trim() : (notesText ?? `Rafale ${tag}`);
if (notes === '') throw new Error(`empty release notes${notesFile !== undefined ? `: ${notesFile}` : ''}`);
const version = tag.replace(/^v/, '');
if (!/^\d+\.\d+\.\d+(?:[-+].+)?$/.test(version)) throw new Error(`not a version tag: ${tag}`);

const signature = readFileSync(`${exe}.sig`, 'utf8').trim();
if (signature === '') throw new Error(`empty signature: ${exe}.sig`);
const url = `https://github.com/${repo}/releases/download/${encodeURIComponent(tag)}/${encodeURIComponent(basename(exe))}`;

const manifest = {
  version,
  notes,
  pub_date: new Date().toISOString(),
  platforms: {
    'windows-x86_64': { signature, url },
  },
};
writeFileSync(out, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`wrote ${out} for ${version} (${basename(exe)})`);
