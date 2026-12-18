import { CAREER_PENALTY_MS, CAREER_REVEAL_INTERVAL_MS, type Question } from '../../types/game'
import { careerWorth } from '../room-view'
import type { CareerEligibility } from './career-pool'

// The daily Career challenge: the party game's Career round, played alone against the clock.
// A season appears every CAREER_REVEAL_INTERVAL_MS and a right answer pays careerWorth() for
// the share of the career showing. Unlike the party round it does not end with the last
// season: the answer still pays the lowest band. Three guesses, CAREER_PENALTY_MS apart.

/**
 * Guessable players only: a 100-point season or 800 career points, and a career long enough
 * to watch unfold. The career bar lets in stars who never had a 100-point year.
 */
export const DAILY_CAREER_MIN_BEST_POINTS = 100
export const DAILY_CAREER_MIN_CAREER_POINTS = 800
export const DAILY_CAREER_MIN_SEASONS = 8
export const DAILY_CAREER_MAX_GUESSES = 3

const DAY_MS = 24 * 60 * 60 * 1000

/** A season as the browser gets it while the player is still a secret: numbers only. */
export type CareerSeasonLine = Pick<
  Question,
  'seasonId' | 'season' | 'gamesPlayed' | 'goals' | 'assists' | 'points' | 'penaltyMinutes'
>

export function toSeasonLine(season: Question): CareerSeasonLine {
  const { seasonId, season: label, gamesPlayed, goals, assists, points, penaltyMinutes } = season
  return { seasonId, season: label, gamesPlayed, goals, assists, points, penaltyMinutes }
}

export function dailyCareerPool(pool: CareerEligibility[]): number[] {
  return pool
    .filter(
      (c) =>
        c.seasons >= DAILY_CAREER_MIN_SEASONS &&
        (c.bestPoints >= DAILY_CAREER_MIN_BEST_POINTS || (c.totalPoints ?? 0) >= DAILY_CAREER_MIN_CAREER_POINTS),
    )
    .map((c) => c.playerId)
    .sort((a, b) => a - b)
}

/** Small seeded generator (mulberry32), so every server shuffles a cycle the same way. */
function seeded(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * The day's player. The pool is dealt like a deck: shuffled once per pass, one player a day,
 * so nobody comes round again until everyone has had a day.
 */
export function dailyCareerPlayerId(pool: CareerEligibility[], dateKey: string): number | null {
  const ids = dailyCareerPool(pool)
  if (!ids.length) return null
  const dayIndex = Math.floor(Date.parse(`${dateKey}T00:00:00Z`) / DAY_MS)
  const random = seeded(Math.floor(dayIndex / ids.length) + 1)
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
  }
  return ids[dayIndex % ids.length]
}

/** Seasons showing after `elapsedMs`: the first at once, then one per interval. */
export function seasonsShown(elapsedMs: number, total: number): number {
  if (total <= 0) return 0
  return Math.min(total, Math.floor(Math.max(0, elapsedMs) / CAREER_REVEAL_INTERVAL_MS) + 1)
}

/** What a right answer pays after `elapsedMs`. Never less than the lowest band. */
export function dailyCareerWorth(elapsedMs: number, total: number): number {
  return careerWorth(seasonsShown(elapsedMs, total), total)
}

/** Milliseconds left in the box after a wrong guess; 0 when free to guess. */
export function penaltyLeftMs(lastWrongAtMs: number | null | undefined, nowMs: number): number {
  if (!lastWrongAtMs) return 0
  return Math.max(0, lastWrongAtMs + CAREER_PENALTY_MS - nowMs)
}

// ─── What a wrong guess tells you ─────────────────────────────────────────────

/**
 * A wrong guess compared with the hidden player, as in Football Bingo's Transfer Trail:
 * `position` is 'same', 'close' (both forwards) or 'no'; `teams` are the clubs both played
 * for; `teammates` is true when they were on the same team in the same season.
 */
export type CareerHint = {
  name: string
  position: 'same' | 'close' | 'no'
  positionCode: string
  teams: string[]
  teammates: boolean
}

type Stint = Pick<Question, 'seasonId' | 'teamAbbrevs' | 'positionCode' | 'firstName' | 'lastName'>

const FORWARDS = ['C', 'L', 'R']
const teamsOf = (season: Pick<Question, 'teamAbbrevs'>) => season.teamAbbrevs.split(',').map((t) => t.trim()).filter(Boolean)

export function compareCareers(answer: Stint[], guess: Stint[]): CareerHint {
  const answerPos = answer[0]?.positionCode ?? ''
  const guessPos = guess[0]?.positionCode ?? ''
  const answerTeams = new Set(answer.flatMap(teamsOf))
  const answerStints = new Set(answer.flatMap((s) => teamsOf(s).map((t) => `${s.seasonId}:${t}`)))
  const teams = [...new Set(guess.flatMap(teamsOf))].filter((t) => answerTeams.has(t))
  return {
    name: guess[0] ? `${guess[0].firstName} ${guess[0].lastName}` : '',
    position: guessPos === answerPos ? 'same' : FORWARDS.includes(guessPos) && FORWARDS.includes(answerPos) ? 'close' : 'no',
    positionCode: guessPos,
    teams,
    teammates: guess.some((s) => teamsOf(s).some((t) => answerStints.has(`${s.seasonId}:${t}`))),
  }
}
