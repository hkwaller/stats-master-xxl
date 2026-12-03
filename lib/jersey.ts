import type { Jersey, JerseyPattern, Player } from '../types/game'

export const JERSEY_PATTERNS: readonly { id: JerseyPattern; label: string }[] = [
  { id: 'plain', label: 'Plain' },
  { id: 'hoops', label: 'Hoops' },
  { id: 'yoke', label: 'Yoke' },
  { id: 'sleeves', label: 'Sleeves' },
  { id: 'sash', label: 'Sash' },
  { id: 'chevron', label: 'Chevron' },
]

/** Center Ice sweater colours: one palette for body and trim (trim never equals body). */
export const JERSEY_COLOURS: readonly { hex: string; label: string }[] = [
  { hex: '#E8333A', label: 'Red' },
  { hex: '#2F6FE4', label: 'Blue' },
  { hex: '#0A1622', label: 'Navy' },
  { hex: '#FFFFFF', label: 'White' },
  { hex: '#F2C14E', label: 'Gold' },
  { hex: '#F28C28', label: 'Orange' },
  { hex: '#1E7F6E', label: 'Green' },
  { hex: '#6B4FD8', label: 'Purple' },
  { hex: '#C7D3DE', label: 'Silver' },
]
export const JERSEY_BODIES = JERSEY_COLOURS
export const JERSEY_TRIMS = JERSEY_COLOURS

/**
 * Cards on Ice colours, still accepted so rooms and saved sweaters from before the
 * redesign stay valid. `legacyJerseyColour` maps each to its Center Ice neighbour.
 */
const LEGACY_COLOURS: Record<string, string> = {
  '#FF7A1A': '#F28C28',
  '#2BC48A': '#1E7F6E',
  '#FF6FA8': '#E8333A',
  '#FFD84D': '#F2C14E',
  '#A48BFF': '#6B4FD8',
  '#5EC8FF': '#2F6FE4',
  '#FF8E7A': '#E8333A',
  '#B6E43C': '#F2C14E',
  '#14213D': '#0A1622',
  '#2357FF': '#2F6FE4',
}

const COLOUR_HEXES = JERSEY_COLOURS.map((c) => c.hex)
const ACCEPTED_HEXES = [...COLOUR_HEXES, ...Object.keys(LEGACY_COLOURS)] as [string, ...string[]]

export const JERSEY_PATTERN_IDS = JERSEY_PATTERNS.map((p) => p.id) as [
  JerseyPattern,
  ...JerseyPattern[],
]
/** Every colour the room server accepts (current palette plus legacy). */
export const JERSEY_BODY_HEXES = ACCEPTED_HEXES
export const JERSEY_TRIM_HEXES = ACCEPTED_HEXES

/** A saved or legacy sweater moved onto the Center Ice palette. */
export function toCurrentPalette(j: Jersey): Jersey {
  const body = LEGACY_COLOURS[j.body] ?? j.body
  let trim = LEGACY_COLOURS[j.trim] ?? j.trim
  if (trim === body) trim = body === '#FFFFFF' ? '#0A1622' : '#FFFFFF'
  return { ...j, body, trim }
}

export const JERSEY_NUMBER_MIN = 1
export const JERSEY_NUMBER_MAX = 99

function hash(seed: string): number {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/**
 * The next number from `start` (inclusive) in `direction` that nobody else wears,
 * wrapping 99 → 1. Returns `start` if every number is taken.
 */
export function nextFreeNumber(start: number, taken: ReadonlySet<number>, direction: 1 | -1 = 1) {
  const span = JERSEY_NUMBER_MAX - JERSEY_NUMBER_MIN + 1
  for (let i = 0; i < span; i++) {
    const n =
      ((((start - JERSEY_NUMBER_MIN + i * direction) % span) + span) % span) + JERSEY_NUMBER_MIN
    if (!taken.has(n)) return n
  }
  return start
}

/** A stable starter sweater for a player id, avoiding numbers already in the room. */
export function defaultJersey(seed: string, taken: ReadonlySet<number> = new Set()): Jersey {
  const h = hash(seed)
  const body = JERSEY_COLOURS[h % JERSEY_COLOURS.length].hex
  const pattern = JERSEY_PATTERNS[(h >>> 4) % JERSEY_PATTERNS.length].id
  const light = body === '#FFFFFF' || body === '#F2C14E' || body === '#C7D3DE'
  const trim = light ? '#0A1622' : '#FFFFFF'
  const start = ((h >>> 8) % JERSEY_NUMBER_MAX) + JERSEY_NUMBER_MIN
  return { pattern, body, trim, number: nextFreeNumber(start, taken) }
}

export function isValidJersey(j: Jersey): boolean {
  return (
    JERSEY_PATTERN_IDS.includes(j.pattern) &&
    JERSEY_BODY_HEXES.includes(j.body) &&
    JERSEY_TRIM_HEXES.includes(j.trim) &&
    j.body !== j.trim &&
    Number.isInteger(j.number) &&
    j.number >= JERSEY_NUMBER_MIN &&
    j.number <= JERSEY_NUMBER_MAX
  )
}

/** Numbers worn by everyone except `exceptId`. */
export function takenNumbers(players: readonly Player[], exceptId?: string): Set<number> {
  const taken = new Set<number>()
  for (const p of players) if (p.id !== exceptId && p.jersey) taken.add(p.jersey.number)
  return taken
}

/** The sweater to draw for a player; older rooms without one get a stable default. */
export function jerseyFor(player: Pick<Player, 'id' | 'jersey'>): Jersey {
  return toCurrentPalette(player.jersey ?? defaultJersey(player.id))
}
