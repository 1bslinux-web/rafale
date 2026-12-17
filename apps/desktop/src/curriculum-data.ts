// curriculum-data.ts — lessons generated for the selected keyboard layout, using the word
// list of the layout's language. Generation is deterministic and cached per layout.
import { buildCurriculum } from '@rafale/core';
import type { Curriculum, LogicalLayout } from '@rafale/core';
import { practiceLanguages } from './practice-data';

const cache = new Map<string, Curriculum>();

export function curriculumFor(layout: LogicalLayout): Curriculum {
  const cached = cache.get(layout.id);
  if (cached !== undefined) return cached;
  const words = practiceLanguages.find((l) => l.id === layout.language)?.source.words ?? [];
  const curriculum = buildCurriculum(layout, { words });
  cache.set(layout.id, curriculum);
  return curriculum;
}
