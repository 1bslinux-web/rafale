// keyboardLabel.ts — short label for the keyboard button in the header ("FR-CH · QWERTZ").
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
};

function familyOf(id: string, name: string): string {
  const known = FAMILY_BY_ID[id];
  if (known !== undefined) return known;
  const upper = name.toUpperCase();
  if (upper.includes('AZERTY')) return 'AZERTY';
  if (upper.includes('QWERTZ')) return 'QWERTZ';
  if (upper.includes('QWERTY')) return 'QWERTY';
  if (id.toUpperCase().endsWith('-F')) return 'F';
  return '';
}

/** A short label that fits ("FR-CH · QWERTZ") instead of the full name ("Français (Suisse - QWERTZ)"). */
export function keyboardShortLabel(layout: KeyboardLabelSource): string {
  const id = layout.id.toUpperCase();
  const family = familyOf(layout.id, layout.name);
  return family.length > 0 ? `${id} · ${family}` : id;
}
