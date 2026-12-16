/**
 * The player card's layouts. A style is the card's structure; its colours come
 * from the league's template (templates.ts), so any style works with any
 * template. Each id has a face in components/player-card, and the compiler
 * holds the two lists together. Ids are stored on leagues: never rename one.
 */
export const CARD_STYLES = [
  { id: 'spotlight',  name: 'Spotlight',  description: 'Full photo, bold name' },
  { id: 'foil',       name: 'Foil',       description: 'Metallic collector frame' },
  { id: 'broadcast',  name: 'Broadcast',  description: 'Angled TV graphic' },
  { id: 'ivory',      name: 'Ivory',      description: 'Classic printed card' },
  { id: 'spine',      name: 'Spine',      description: 'Name up the side' },
  { id: 'headline',   name: 'Headline',   description: 'Giant name on colour' },
  { id: 'medallion',  name: 'Medallion',  description: 'Round portrait' },
  { id: 'scoreboard', name: 'Scoreboard', description: 'Details in rows and tiles' },
  { id: 'original',   name: 'Original',   description: 'The first Pickbid card' },
] as const;

export type CardStyleId = (typeof CARD_STYLES)[number]['id'];

export const DEFAULT_CARD_STYLE_ID: CardStyleId = 'spotlight';

export function isCardStyleId(value: unknown): value is CardStyleId {
  return CARD_STYLES.some((s) => s.id === value);
}

/** A stored or broadcast value as a usable style; anything unknown is the default. */
export function toCardStyleId(value: unknown): CardStyleId {
  return isCardStyleId(value) ? value : DEFAULT_CARD_STYLE_ID;
}
