// curriculum-data.ts — lessons generated for the selected keyboard layout, using the word
// list of the layout's language. Generation is deterministic and cached per layout.
import { buildCurriculum } from '@rafale/core';
import type { Curriculum, LogicalLayout } from '@rafale/core';
import { getCachedWords1k } from './practice-data';

const cache = new Map<string, Curriculum>();

export function curriculumFor(layout: LogicalLayout, words?: readonly string[]): Curriculum {
  const list = words ?? getCachedWords1k(layout.language) ?? [];
  const key = `${layout.id}:${list.length > 0 ? 'w' : '0'}`;
  const cached = cache.get(key);
  if (cached !== undefined) return cached;
  const curriculum = buildCurriculum(layout, { words: list });
  cache.set(key, curriculum);
  return curriculum;
}
