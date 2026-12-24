// upgrades.ts — the upgrades a player picks between two waves: the catalogue and the draw.
// Every offer carries a word from the current word list; typing it takes the upgrade.
import type { ArcadeRng } from './rng';
import type { ArcadeUpgradeId, ArcadeUpgradeOffer } from './types';
import { pickArcadeWord } from './waves';

export interface ArcadeUpgradeDef {
  id: ArcadeUpgradeId;
  /** How many times it can be taken (repairs have no limit but need a missing shield). */
  maxLevel: number;
}

export const ARCADE_UPGRADES: readonly ArcadeUpgradeDef[] = [
  { id: 'armor', maxLevel: 2 },
  { id: 'repair', maxLevel: Number.POSITIVE_INFINITY },
  { id: 'recoil', maxLevel: 3 },
  { id: 'capacitor', maxLevel: 2 },
  { id: 'relay', maxLevel: 3 },
  { id: 'steady', maxLevel: 1 },
  { id: 'stretch', maxLevel: 2 },
  { id: 'lucky', maxLevel: 2 },
  { id: 'bounty', maxLevel: 2 },
];

export const UPGRADE_OFFERS = 3;

export interface UpgradeState {
  levels: ReadonlyMap<ArcadeUpgradeId, number>;
  /** A shield is missing. */
  damaged: boolean;
}

export function upgradeAvailable(def: ArcadeUpgradeDef, state: UpgradeState): boolean {
  if (def.id === 'repair') return state.damaged;
  return (state.levels.get(def.id) ?? 0) < def.maxLevel;
}

/** Up to three different upgrades, each with a word that starts with another letter. */
export function drawUpgradeOffers(
  pool: readonly string[],
  rng: ArcadeRng,
  state: UpgradeState,
  count = UPGRADE_OFFERS,
): ArcadeUpgradeOffer[] {
  const available = ARCADE_UPGRADES.filter((u) => upgradeAvailable(u, state));
  const offers: ArcadeUpgradeOffer[] = [];
  while (offers.length < count && available.length > 0) {
    const [def] = available.splice(Math.floor(rng() * available.length), 1);
    const initials = new Set(offers.map((o) => o.word[0]));
    // One-character tokens (symbol waves) would be taken by a stray key, so they come last.
    let word = pickArcadeWord(pool, rng, 'drone', (w) => w.length > 1 && !initials.has(w[0]));
    if (initials.has(word[0])) word = pickArcadeWord(pool, rng, 'drone', (w) => !initials.has(w[0]));
    offers.push({ id: def!.id, word, typed: 0, level: (state.levels.get(def!.id) ?? 0) + 1 });
  }
  return offers;
}
