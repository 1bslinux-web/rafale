import type { KeyCode } from '@rafale/core';

export type EnterStyle = 'ansi' | 'iso';
export type FormFactor = 'laptop' | 'tkl' | 'full';
export type PlatformStyle = 'windows' | 'mac';
export type ZoneId = '5L' | '4L' | '3L' | '2L' | '1L' | '5R' | '4R' | '3R' | '2R' | '1R';

export interface GeometryOptions {
  enter: EnterStyle;
  formFactor: FormFactor;
  platform: PlatformStyle;
}

export interface GeometryKey {
  code: KeyCode;
  /** Top-left corner and size in key units (1u). */
  x: number;
  y: number;
  width: number;
  height: number;
  finger: ZoneId;
  /** Visible label of special keys; letter and symbol keys take their label from the layout. */
  label?: string;
}

export interface PhysicalGeometry {
  id: string;
  label: string;
  options: GeometryOptions;
  /** Total width and height in key units. */
  width: number;
  height: number;
  keys: GeometryKey[];
}

export const DEFAULT_GEOMETRY: GeometryOptions = {
  enter: 'iso',
  formFactor: 'laptop',
  platform: 'windows',
};
