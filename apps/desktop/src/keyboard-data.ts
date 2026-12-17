// keyboard-data.ts — logical keyboard layout catalog (static JSON bundled with the app).
import layoutsJson from '../../../data/keyboards/layouts.json';
import { parseKeyboardLayouts } from '@rafale/ui';
import type { LogicalLayout } from '@rafale/core';

export const keyboardLayouts: LogicalLayout[] = parseKeyboardLayouts(layoutsJson);
