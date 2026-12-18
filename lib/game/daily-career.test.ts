import { describe, expect, it } from 'vitest'
import {
  DAILY_CAREER_MIN_BEST_POINTS,
  DAILY_CAREER_MIN_SEASONS,
  compareCareers,
  dailyCareerPlayerId,
  dailyCareerPool,
  dailyCareerWorth,
  penaltyLeftMs,
  seasonsShown,
  toSeasonLine,
} from './daily-career'
import type { CareerEligibility } from './career-pool'
import type { Question } from '../../types/game'

const career = (playerId: number, seasons: number, bestPoints: number, totalPoints = bestPoints * 5): CareerEligibility => ({ playerId, seasons, bestPoints, totalPoints, eras: [] })

/** 20 guessable players (ids 1-20) and some who must never be picked. */
const pool: CareerEligibility[] = [
  ...Array.from({ length: 20 }, (_, i) => career(i + 1, 12, 110)),
  career(100, DAILY_CAREER_MIN_SEASONS - 1, 150), // too short a career
  career(101, 15, DAILY_CAREER_MIN_BEST_POINTS - 1), // never a 100-point season
  career(102, 20, 25, 400), // long, obscure
  career(103, 7, 90, 900), // the career points, but too few seasons
]

const day = (n: number) => new Date(Date.UTC(2026, 11, 18) + n * 86_400_000).toISOString().slice(0, 10)

describe('daily career pick', () => {
  it('only draws players with a 100-point season and a long enough career', () => {
    expect(dailyCareerPool(pool)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1))
    // A star who never had a 100-point year gets in on career points.
    expect(dailyCareerPool([career(7, 20, 80, 1142), career(8, 20, 80, 799)])).toEqual([7])
    for (let n = 0; n < 60; n++) expect(dailyCareerPlayerId(pool, day(n))).toBeLessThanOrEqual(20)
  })

  it('is the same for everyone on a day, whatever order the pool arrives in', () => {
    expect(dailyCareerPlayerId([...pool].reverse(), day(3))).toBe(dailyCareerPlayerId(pool, day(3)))
  })

  it('gives every player one day before anyone comes round again', () => {
    // Start at a pass boundary: day index divisible by the pool size.
    const start = 20 * 1024
    const key = (i: number) => new Date(i * 86_400_000).toISOString().slice(0, 10)
    const pass = Array.from({ length: 20 }, (_, i) => dailyCareerPlayerId(pool, key(start + i)))
    expect(new Set(pass).size).toBe(20)
    const next = Array.from({ length: 20 }, (_, i) => dailyCareerPlayerId(pool, key(start + 20 + i)))
    expect(new Set(next).size).toBe(20)
    expect(next).not.toEqual(pass)
  })

  it('has no pick when nobody qualifies', () => {
    expect(dailyCareerPlayerId([career(1, 3, 40)], day(0))).toBeNull()
    // A pool saved without career points still works on the 100-point rule alone.
    expect(dailyCareerPool([{ playerId: 5, seasons: 10, bestPoints: 120, eras: [] }, { playerId: 6, seasons: 10, bestPoints: 90, eras: [] }])).toEqual([5])
  })
})

describe('daily career clock', () => {
  it('shows the first season at once, then one every 3 seconds, and stops at the last', () => {
    expect(seasonsShown(0, 16)).toBe(1)
    expect(seasonsShown(2_999, 16)).toBe(1)
    expect(seasonsShown(3_000, 16)).toBe(2)
    expect(seasonsShown(45_000, 16)).toBe(16)
    expect(seasonsShown(10 * 60_000, 16)).toBe(16)
    expect(seasonsShown(-500, 16)).toBe(1)
  })

  it('pays by the share of the career showing, and still pays 50 once it is all out', () => {
    // 16 seasons: quarters end at seasons 4, 8 and 12.
    expect(dailyCareerWorth(0, 16)).toBe(150)
    expect(dailyCareerWorth(3 * 3_000, 16)).toBe(150) // 4 showing
    expect(dailyCareerWorth(4 * 3_000, 16)).toBe(100) // 5 showing
    expect(dailyCareerWorth(8 * 3_000, 16)).toBe(75) // 9 showing
    expect(dailyCareerWorth(12 * 3_000, 16)).toBe(50) // 13 showing
    expect(dailyCareerWorth(60 * 60_000, 16)).toBe(50) // an hour later
  })

  it('boxes a wrong guess for 10 seconds', () => {
    expect(penaltyLeftMs(null, 5_000)).toBe(0)
    expect(penaltyLeftMs(1_000, 5_000)).toBe(6_000)
    expect(penaltyLeftMs(1_000, 11_000)).toBe(0)
  })
})

describe('what the browser gets', () => {
  it('is the numbers and the year, never the name, team or position', () => {
    const season: Question = {
      id: '9', playerId: 8447400, firstName: 'Wayne', lastName: 'Gretzky', seasonId: 19851986, season: '1985-86', era: '1980s',
      positionCode: 'C', teamAbbrevs: 'EDM', teamNames: 'Edmonton Oilers', points: 215, gamesPlayed: 80, goals: 52, assists: 163,
      penaltyMinutes: 46, difficulty: 'easy',
    }
    expect(toSeasonLine(season)).toEqual({
      seasonId: 19851986, season: '1985-86', gamesPlayed: 80, goals: 52, assists: 163, points: 215, penaltyMinutes: 46,
    })
  })
})

describe('what a wrong guess tells you', () => {
  const stint = (name: string, positionCode: string, seasonId: number, teamAbbrevs: string) => {
    const [firstName, lastName] = name.split(' ')
    return { firstName, lastName, positionCode, seasonId, teamAbbrevs }
  }
  const answer = [stint('Rick Tocchet', 'R', 19841985, 'PHI'), stint('Rick Tocchet', 'R', 19911992, 'PHI, PIT'), stint('Rick Tocchet', 'R', 19921993, 'PIT')]

  it('same position, a shared team and a shared season make teammates', () => {
    const guess = [stint('Jaromir Jagr', 'R', 19921993, 'PIT'), stint('Jaromir Jagr', 'R', 20112012, 'PHI')]
    expect(compareCareers(answer, guess)).toEqual({ name: 'Jaromir Jagr', position: 'same', positionCode: 'R', teams: ['PIT', 'PHI'], teammates: true })
  })

  it('another forward is close; the same club in other years is not a teammate', () => {
    const guess = [stint('Bobby Clarke', 'C', 19751976, 'PHI')]
    expect(compareCareers(answer, guess)).toMatchObject({ position: 'close', teams: ['PHI'], teammates: false })
  })

  it('a defenceman from elsewhere shares nothing', () => {
    const guess = [stint('Ray Bourque', 'D', 19921993, 'BOS')]
    expect(compareCareers(answer, guess)).toMatchObject({ position: 'no', positionCode: 'D', teams: [], teammates: false })
  })

  it('reads a traded season as both teams', () => {
    const guess = [stint('Mark Recchi', 'R', 19911992, 'PIT, PHI')]
    expect(compareCareers(answer, guess)).toMatchObject({ teams: ['PIT', 'PHI'], teammates: true })
  })
})
