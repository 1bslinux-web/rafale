import { describe, expect, it } from 'vitest';
import { cleanText, looksLikeCode, splitTextParts, textId } from '../../src/index';

describe('cleanText', () => {
  it('removes Markdown and joins paragraphs for prose', () => {
    const raw = '# Title\n\nSome **bold** and _italic_ text\nwith a [link](http://x.y).\n\n- item one\n- item two\n\n---\n';
    expect(cleanText(raw, { kind: 'prose' }).text).toBe('Title Some bold and italic text with a link. item one item two');
    expect(cleanText(raw, { kind: 'prose', keepParagraphs: true }).text.split('\n')).toHaveLength(3);
  });

  it('replaces typographic characters the layout lacks and drops the rest', () => {
    const typeable = new Set([...'abcdefghijklmnopqrstuvwxyz \'".-']);
    const res = cleanText('\u201Chello\u201D \u2014 it\u2019s ok\u2026 \u263A\u200B', { kind: 'prose', canType: (c) => typeable.has(c) });
    expect(res.text).toBe('"hello" - it\'s ok...');
    expect(res.replaced).toBe(5);
    expect(res.removed).toBe(1);
    expect(res.unsupported).toEqual(['\u263A']);
  });

  it('keeps lines for code, drops indentation and extra blank lines', () => {
    const raw = 'function f() {\r\n\treturn 1;   \r\n}\r\n\r\n\r\n\r\nf();\n';
    expect(cleanText(raw, { kind: 'code' }).text).toBe('function f() {\nreturn 1;\n}\n\nf();');
    expect(cleanText(raw, { kind: 'code', keepIndent: true }).text).toContain('\n  return 1;');
  });

  it('cuts long texts at a word boundary', () => {
    const res = cleanText('word '.repeat(50), { kind: 'prose', maxLength: 22 });
    expect(res.text).toBe('word word word word');
    expect(res.truncated).toBe(true);
    expect(res.words).toBe(4);
  });

  it('recognizes code and gives stable text ids', () => {
    expect(looksLikeCode('', 'main.rs')).toBe(true);
    expect(looksLikeCode('const a = 1;\nif (a) {\n  b();\n}\n')).toBe(true);
    expect(looksLikeCode('Just a few\nlines of\nplain prose here.')).toBe(false);
    expect(textId('abc')).toBe(textId('abc'));
    expect(textId('abc')).not.toBe(textId('abd'));
  });

  it('splits long texts into readable parts along paragraph, sentence, or space boundaries', () => {
    expect(splitTextParts('   ')).toEqual([]);
    expect(splitTextParts('short text', 200)).toEqual(['short text']);
    const paraA = 'Alpha sentence one. '.repeat(6).trim();
    const paraB = 'Beta sentence two. '.repeat(6).trim();
    const parts = splitTextParts(`${paraA}\n\n${paraB}`, 150);
    expect(parts.length).toBeGreaterThanOrEqual(2);
    expect(parts.every((p) => p.length > 0 && p.length <= 150)).toBe(true);
    expect(parts[0]).toBe(paraA);
  });
});
