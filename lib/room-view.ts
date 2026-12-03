import type { GameMode, GameState, Player, QuestionResult } from '@/types/game'
import { CAREER_SCORE_TIERS } from '@/types/game'

// Presentation helpers shared by the shared screen and the phones. Pure, read-only
// views of room state; nothing here changes the game.

export const MODE_NAME: Record<GameMode, string> = {
  classic: 'Classic',
  career: 'Career',
  h2h: 'Head-to-Head',
  'higher-lower': 'Higher / Lower',
}

export const POSITIONS: Record<string, string> = {
  C: 'Centre',
  L: 'Left wing',
  LW: 'Left wing',
  R: 'Right wing',
  RW: 'Right wing',
  D: 'Defence',
  G: 'Goalie',
}

export const MODE_LINE: Record<GameMode, string> = {
  classic: 'Name the player',
  career: 'Recognise the career',
  h2h: 'Which one is him?',
  'higher-lower': 'Higher or lower?',
}

/**
 * The captain holds the controls (pause, skip, reveal, next, end, rematch): the
 * boss when one is set, otherwise the host when the host plays. Null when the
 * shared screen itself is the controller.
 */
export function captainOf(game: Pick<GameState, 'players' | 'bossId' | 'hostId' | 'hostPlays'> | null | undefined): Player | null {
  if (!game) return null
  const players = (game.players ?? []) as Player[]
  if (game.bossId) return players.find((p) => p.id === game.bossId) ?? null
  if (game.hostPlays !== false) return players.find((p) => p.id === game.hostId) ?? null
  return null
}

const TIER_NAME: Record<string, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard', expert: 'Expert' }
const HL_FIELD: Record<string, string> = { points: 'PTS', goals: 'G', assists: 'A', penaltyMinutes: 'PIM', gamesPlayed: 'GP' }

/** The chosen settings as short chips: "Classic", "10 rounds", "Easy + Medium". */
export function settingsChips(game: Partial<GameState> | null | undefined): string[] {
  if (!game) return []
  const mode = (game.gameMode ?? 'classic') as GameMode
  const decades = (game.eras ?? []).map((e) => Number(String(e).slice(0, 4))).filter((d) => DECADES.includes(d))
  const chips = [MODE_NAME[mode], `${game.questionCount ?? 10} rounds`]
  const tiers = (game.difficultyTiers ?? []).map((t) => TIER_NAME[t] ?? t)
  if (tiers.length) chips.push(tiers.length === 4 ? 'Every tier' : tiers.join(' + '))
  if (decades.length) chips.push(eraSummary(decades).replace(/ · \d+ decades?$/, ''))
  if (mode === 'classic') {
    chips.push(game.answerMode === 'freetext' ? 'Type it' : 'Multiple choice')
    chips.push(game.revealMode === 'timed' ? 'Column by column' : 'All at once')
    if (game.rookiesOnly) chips.push('Rookies only')
  }
  if (mode === 'career') {
    chips.push(`${game.careerMinSeasons ?? 5}+ seasons`)
    chips.push(game.careerShowYears === false ? 'Years hidden' : 'Years shown')
  }
  if (mode === 'higher-lower') chips.push(`Compare ${HL_FIELD[game.hlComparisonField ?? 'points']}`)
  if (mode === 'classic' || mode === 'career') chips.push(game.hintsEnabled ? 'Hints on' : 'Hints off')
  if (mode === 'classic') chips.push(game.powerupsEnabled ? 'Powerups on' : 'Powerups off')
  return chips
}

export function ordinal(n: number) {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}

/** Sort by score, highest first; ties keep join order. */
export function ranked<T extends { score: number }>(players: readonly T[]): T[] {
  return [...players].sort((a, b) => b.score - a.score)
}

export const DECADES = [1910, 1920, 1930, 1940, 1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020]

export function eraSummary(picked: readonly number[]) {
  if (picked.length === 0) return 'none picked'
  if (picked.length === DECADES.length) return 'every decade'
  const sorted = [...picked].sort((a, b) => a - b)
  const contiguous = sorted.every((d, i) => i === 0 || d - sorted[i - 1] === 10)
  const n = `${sorted.length} decade${sorted.length === 1 ? '' : 's'}`
  if (sorted.length === 1) return `${sorted[0]}s`
  return contiguous ? `${sorted[0]}s–${sorted[sorted.length - 1]}s · ${n}` : n
}

export interface RoundRow {
  player: Player
  answer: string
  correct: boolean
  points: number
  rank: number
  move: number
  extra?: string
}

/** Per-player results for the round just revealed, sorted by new total. */
export function roundRows(players: Player[], result: QuestionResult | undefined, answeredAt: Record<string, number>, answerText?: (raw: string) => string): RoundRow[] {
  const pts = (id: string) => result?.playerAnswers?.[id]?.points ?? 0
  const before = [...players].sort((a, b) => b.score - pts(b.id) - (a.score - pts(a.id)))
  const after = ranked(players)
  const fastest = players
    .filter((p) => result?.playerAnswers?.[p.id]?.correct && answeredAt[p.id] != null)
    .sort((a, b) => answeredAt[a.id] - answeredAt[b.id])[0]?.id
  return after.map((p, i) => {
    const a = result?.playerAnswers?.[p.id]
    const raw = a?.answer ?? ''
    return {
      player: p,
      answer: raw ? (answerText ? answerText(raw) : raw) : 'No answer',
      correct: Boolean(a?.correct),
      points: a?.points ?? 0,
      rank: i + 1,
      move: before.findIndex((b) => b.id === p.id) - i,
      extra: p.id === fastest && players.length > 1 ? 'Fastest' : undefined,
    }
  })
}

/** What a correct Career buzz is worth right now, from the share of the career shown. */
export function careerWorth(shown: number, total: number) {
  const f = total > 0 ? shown / total : 0
  return f <= 0.25 ? CAREER_SCORE_TIERS.tier1 : f <= 0.5 ? CAREER_SCORE_TIERS.tier2 : f <= 0.75 ? CAREER_SCORE_TIERS.tier3 : CAREER_SCORE_TIERS.tier4
}
