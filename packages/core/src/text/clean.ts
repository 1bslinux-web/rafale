// text/clean.ts — turns pasted or dropped text (prose, Markdown, code) into something that can
// be typed on the selected keyboard: invisible characters go, typographic quotes and dashes become
// plain ones when the layout lacks them, whitespace is tidied.

export type CleanKind = 'prose' | 'code';

export interface CleanOptions {
  kind: CleanKind;
  /** Remove Markdown syntax (headings, emphasis, links, list markers). Prose only. */
  stripMarkdown?: boolean;
  /** Keep line breaks between paragraphs (prose). Lines are always kept for code. */
  keepParagraphs?: boolean;
  /** Keep leading indentation of code lines. */
  keepIndent?: boolean;
  /** Can this character be typed on the selected layout? Everything is allowed when omitted. */
  canType?: (ch: string) => boolean;
  /** Longest result, cut at a word boundary. */
  maxLength?: number;
}

export interface CleanResult {
  text: string;
  /** Characters replaced by a typeable equivalent. */
  replaced: number;
  /** Characters dropped because they cannot be typed. */
  removed: number;
  /** The distinct characters that were dropped. */
  unsupported: string[];
  words: number;
  /** True when the text was cut to `maxLength`. */
  truncated: boolean;
}

export const DEFAULT_MAX_LENGTH = 6000;
export const DEFAULT_PART_LENGTH = 1500;
export const COPY_DESK_MAX_LENGTH = 24_000;

/** Typeable stand-ins for typographic characters. */
const REPLACEMENTS: Readonly<Record<string, string>> = {
  '\u2018': "'",
  '\u2019': "'",
  '\u201A': "'",
  '\u201B': "'",
  '\u2032': "'",
  '\u201C': '"',
  '\u201D': '"',
  '\u201E': '"',
  '\u201F': '"',
  '\u2033': '"',
  '\u00AB': '"',
  '\u00BB': '"',
  '\u2039': "'",
  '\u203A': "'",
  '\u2013': '-',
  '\u2014': '-',
  '\u2015': '-',
  '\u2212': '-',
  '\u2010': '-',
  '\u2011': '-',
  '\u2026': '...',
  '\u00A0': ' ',
  '\u202F': ' ',
  '\u2009': ' ',
  '\u2002': ' ',
  '\u2003': ' ',
  '\u00D7': 'x',
  '\u2022': '-',
};

// Zero-width characters, the byte order mark and soft hyphens never reach the typist.
const INVISIBLE = /[\u200B-\u200D\u2060\uFEFF\u00AD]/g;
// Control characters other than tab and newline.
const CONTROL = /[\u0000-\u0008\u000B-\u001F\u007F]/g;

function stripMarkdownLine(line: string): string {
  let s = line;
  s = s.replace(/^\s{0,3}#{1,6}\s+/, ''); // headings
  s = s.replace(/^\s{0,3}>\s?/, ''); // block quotes
  s = s.replace(/^\s*(?:[-*+]|\d+[.)])\s+(\[[ xX]\]\s+)?/, ''); // list markers and task boxes
  s = s.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1'); // images → alt text
  s = s.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1'); // links → text
  s = s.replace(/`([^`]+)`/g, '$1'); // inline code
  s = s.replace(/(\*\*|__)(.+?)\1/g, '$2'); // bold
  s = s.replace(/(^|[^\w*])([*_])([^\s*_](?:.*?[^\s*_])?)\2(?=[^\w*]|$)/g, '$1$3'); // italic
  s = s.replace(/~~(.+?)~~/g, '$1'); // strikethrough
  // Strip inline HTML tags without mangling generics like Array<string> or Map<K, V>.
  s = s.replace(/(^|\s)<\/?[a-zA-Z][a-zA-Z0-9-]*(?:\s[^>]*)?\/?>(?=\s|$|[.,;:!?])/g, '$1');
  return s;
}

function isFence(line: string): boolean {
  return /^\s*(```|~~~)/.test(line);
}

function isRule(line: string): boolean {
  return /^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(line);
}

export function cleanText(raw: string, options: CleanOptions): CleanResult {
  const { kind, canType } = options;
  const maxLength = options.maxLength ?? DEFAULT_MAX_LENGTH;
  let text = raw.replace(/\r\n?/g, '\n').replace(INVISIBLE, '').replace(CONTROL, '');

  if (kind === 'prose') {
    let lines = text.split('\n');
    if (options.stripMarkdown !== false) {
      let inFence = false;
      const kept: string[] = [];
      for (const l of lines) {
        if (isFence(l)) {
          inFence = !inFence;
          continue;
        }
        if (!inFence && isRule(l)) continue;
        kept.push(inFence ? l : stripMarkdownLine(l));
      }
      lines = kept;
    }
    const paragraphs: string[] = [];
    let current: string[] = [];
    for (const line of lines) {
      const trimmed = line.replace(/\t/g, ' ').trim();
      if (trimmed.length === 0) {
        if (current.length > 0) paragraphs.push(current.join(' '));
        current = [];
      } else {
        current.push(trimmed);
      }
    }
    if (current.length > 0) paragraphs.push(current.join(' '));
    text = paragraphs.map((p) => p.replace(/ {2,}/g, ' ')).join(options.keepParagraphs === true ? '\n' : ' ');
  } else {
    const lines = text.split('\n').map((l) => {
      const noTabs = l.replace(/\t/g, '  ').replace(/\s+$/, '');
      return options.keepIndent === true ? noTabs : noTabs.trimStart();
    });
    // At most one blank line in a row, none at the ends.
    const kept: string[] = [];
    for (const l of lines) {
      if (l.length === 0 && (kept.length === 0 || kept[kept.length - 1] === '')) continue;
      kept.push(l);
    }
    while (kept.length > 0 && kept[kept.length - 1] === '') kept.pop();
    text = kept.join('\n');
  }

  let replaced = 0;
  let removed = 0;
  const unsupported = new Set<string>();
  if (canType !== undefined) {
    let out = '';
    for (const ch of text) {
      if (ch === '\n' || canType(ch)) {
        out += ch;
        continue;
      }
      const sub = REPLACEMENTS[ch];
      if (sub !== undefined && [...sub].every((c) => c === ' ' || canType(c))) {
        out += sub;
        replaced++;
        continue;
      }
      removed++;
      unsupported.add(ch);
    }
    text = out;
  }

  text =
    kind === 'prose'
      ? text.replace(/ {2,}/g, ' ').replace(/ *\n */g, '\n').replace(/\n{2,}/g, '\n').trim()
      : text
          .split('\n')
          .map((l) => l.replace(/\s+$/, ''))
          .join('\n')
          .replace(/\n{3,}/g, '\n\n')
          .replace(/^\n+|\n+$/g, '');
  let truncated = false;
  if (text.length > maxLength) {
    let cut = Math.max(text.lastIndexOf(' ', maxLength), text.lastIndexOf('\n', maxLength));
    if (cut <= maxLength * 0.6) {
      cut = maxLength;
      // Avoid splitting a UTF-16 surrogate pair.
      const prev = text.charCodeAt(cut - 1);
      if (prev >= 0xd800 && prev <= 0xdbff) cut--;
    }
    text = text.slice(0, cut).trimEnd();
    truncated = true;
  }
  const words = text.length === 0 ? 0 : text.split(/\s+/).filter((w) => w.length > 0).length;
  return { text, replaced, removed, unsupported: [...unsupported], words, truncated };
}

/** Guesses whether a text is source code: many lines that look like code. */
export function looksLikeCode(raw: string, fileName = ''): boolean {
  if (/\.(js|jsx|ts|tsx|py|rs|go|java|kt|c|h|cpp|hpp|cs|rb|php|swift|sh|ps1|css|scss|html|json|toml|yaml|yml|sql|lua)$/i.test(fileName)) {
    return true;
  }
  if (/\.(txt|md|markdown)$/i.test(fileName)) return false;
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 3) return false;
  const codeish = lines.filter((l) => /[{};=]\s*$|^\s*(import|export|def|fn|function|class|const|let|var|return|if|for|while)\b/.test(l));
  return codeish.length / lines.length > 0.4;
}

/**
 * Splits a long cleaned text into readable parts of at most `partLength` characters, preferring
 * paragraph breaks, then newlines, sentence ends, and finally spaces.
 */
export function splitTextParts(text: string, partLength = DEFAULT_PART_LENGTH): string[] {
  const clean = text.trim();
  if (clean.length === 0) return [];
  const limit = Math.max(100, Math.floor(partLength));
  if (clean.length <= limit) return [clean];

  const parts: string[] = [];
  let rest = clean;
  const minCut = Math.floor(limit * 0.45);
  while (rest.length > limit) {
    let cut = -1;
    const window = rest.slice(0, limit + 1);
    const para = window.lastIndexOf('\n\n');
    if (para >= minCut) {
      cut = para;
    } else {
      const nl = window.lastIndexOf('\n');
      if (nl >= minCut) {
        cut = nl;
      } else {
        let sent = -1;
        for (const sep of ['. ', '! ', '? ']) {
          const idx = window.lastIndexOf(sep);
          if (idx > sent) sent = idx;
        }
        if (sent >= minCut) {
          cut = sent + 1;
        } else {
          const sp = window.lastIndexOf(' ');
          if (sp >= minCut) cut = sp;
        }
      }
    }
    if (cut < 0) {
      cut = limit;
      const prev = rest.charCodeAt(cut - 1);
      if (prev >= 0xd800 && prev <= 0xdbff) cut--;
    }
    const piece = rest.slice(0, cut).trim();
    if (piece.length > 0) parts.push(piece);
    rest = rest.slice(cut).trimStart();
  }
  if (rest.length > 0) parts.push(rest);
  return parts;
}

/** Short, stable 64-bit id of a text (dual FNV-1a), for tracks and the list of saved texts. */
export function textId(text: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(36)}${h2.toString(36).padStart(7, '0')}`;
}

/** The 32-bit text id of v0.4 and earlier (FNV-1a); only used to find records saved under it. */
export function legacyTextId(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}
