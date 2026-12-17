// useKeyboardEngine.ts — active logical layout + physical geometry + combination resolving.
// Every mode (Training, Flow, Arcade) shares the same engine object.
import { useCallback, useMemo } from 'react';
import { resolveCharacter } from '@rafale/core';
import type { DeadComboStep, ComboStep, LogicalLayout } from '@rafale/core';
import { buildGeometry } from './geometries';
import type { GeometryOptions, PhysicalGeometry } from './types';
import { DEFAULT_GEOMETRY } from './types';
import { findLayout, languageOptions, layoutsForLanguage, type LanguageOption } from './catalog';
import { detectWebKeyboard, type DetectedKeyboard } from './detect';
import type { KeyboardSelection } from '../settings';

export type ComboSteps = readonly (ComboStep | DeadComboStep)[];

export interface UseKeyboardEngineOptions {
  layouts: readonly LogicalLayout[];
  selection: KeyboardSelection;
  onChange: (next: KeyboardSelection) => void;
}

export interface KeyboardEngine {
  layouts: readonly LogicalLayout[];
  selection: KeyboardSelection;
  layout: LogicalLayout;
  geometry: PhysicalGeometry;
  languages: LanguageOption[];
  label: string;
  layoutsForLanguage: (language: string) => LogicalLayout[];
  setSelection: (next: KeyboardSelection) => void;
  detect: () => Promise<DetectedKeyboard | null>;
  comboFor: (ch: string | null | undefined) => ComboSteps | null;
}

export function useKeyboardEngine({
  layouts,
  selection,
  onChange,
}: UseKeyboardEngineOptions): KeyboardEngine {
  const layout = useMemo(
    () => findLayout(layouts, selection.layoutId) ?? layouts[0],
    [layouts, selection.layoutId],
  );
  const geometry = useMemo(
    () => buildGeometry({ ...DEFAULT_GEOMETRY, ...selection.geometry }),
    [selection.geometry],
  );
  const languages = useMemo(() => languageOptions(layouts), [layouts]);

  const setSelection = useCallback(
    (next: KeyboardSelection) => {
      onChange({ ...next, geometry: { ...next.geometry } });
    },
    [onChange],
  );

  const detect = useCallback(async () => {
    const hit = await detectWebKeyboard(layouts);
    if (hit !== null) {
      onChange({
        language: hit.language,
        layoutId: hit.layoutId,
        geometry: { ...geometry.options },
      });
    }
    return hit;
  }, [layouts, onChange, geometry.options]);

  const comboFor = useCallback(
    (ch: string | null | undefined): ComboSteps | null => {
      if (ch === null || ch === undefined || ch === '') return null;
      return resolveCharacter(layout, ch);
    },
    [layout],
  );

  const label = `${layout.name} · ${geometry.label}`;

  return {
    layouts,
    selection,
    layout,
    geometry,
    languages,
    label,
    layoutsForLanguage: (language: string) => layoutsForLanguage(layouts, language),
    setSelection,
    detect,
    comboFor,
  };
}

export type { GeometryOptions };
