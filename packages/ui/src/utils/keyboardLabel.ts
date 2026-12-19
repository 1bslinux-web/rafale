// keyboardLabel.ts — short labels for the keyboard button: "FR-CH" in the rail, "FR-CH (QWERTZ)" in tooltips.
export interface KeyboardLabelSource {
  id: string;
  name: string;
}

const FAMILY_BY_ID: Readonly<Record<string, string>> = {
  'fr-CH': 'QWERTZ',
  'de-CH': 'QWERTZ',
  'de-DE': 'QWERTZ',
  'fr-FR': 'AZERTY',
  'fr-CA': 'QWERTY',
  'tr-Q': 'QWERTY',
  'tr-F': 'F',
  'en-US': 'QWERTY',
  'es-ES': 'QWERTY',
  'it-IT': 'QWERTY',
  'pt-PT': 'QWERTY',
  'en-DV': 'Dvorak',
  'en-CO': 'Colemak',
};

function familyOf(id: string, name: string): string {
  const known = FAMILY_BY_ID[id];
  if (known !== undefined) return known;
  const upper = name.toUpperCase();
  if (upper.includes('AZERTY')) return 'AZERTY';
  if (upper.includes('QWERTZ')) return 'QWERTZ';
  if (upper.includes('QWERTY')) return 'QWERTY';
  if (upper.includes('DVORAK')) return 'DVORAK';
  if (upper.includes('COLEMAK')) return 'COLEMAK';
  if (id.toUpperCase().endsWith('-F')) return 'F';
  return '';
}

/** A short label that fits ("FR-CH (QWERTZ)") instead of the full name ("Français (Suisse - QWERTZ)"). */
export function keyboardShortLabel(layout: KeyboardLabelSource): string {
  const id = keyboardCode(layout);
  const family = familyOf(layout.id, layout.name);
  return family.length > 0 && !id.endsWith(`-${family}`) ? `${id} (${family})` : id;
}

/** The layout code alone, for the narrow rail: "FR-CH", "TR-Q". */
export function keyboardCode(layout: KeyboardLabelSource): string {
  return layout.id.toUpperCase();
}
