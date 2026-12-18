'use server'

import { auth, clerkClient } from '@clerk/nextjs/server'
import { createSupabaseClient } from '@/lib/supabase/server'
import { dateKeyUTC } from '@/lib/data/daily-challenge'
import { getDailyCareerForDate } from '@/lib/data/daily-career'
import { findCareerByName } from '@/lib/data/database'
import { buildNameMap, getPeriodStartDate, type LeaderboardPeriod } from '@/lib/daily-leaderboard'
import { isCorrectAnswer } from '@/lib/game/classic'
import {
  DAILY_CAREER_MAX_GUESSES,
  compareCareers,
  dailyCareerWorth,
  penaltyLeftMs,
  toSeasonLine,
  type CareerHint,
  type CareerSeasonLine,
} from '@/lib/game/daily-career'
import { CAREER_SCORE_TIERS, type CareerQuestion } from '@/types/game'

// The daily Career challenge (app/daily/career). The browser only ever gets stat lines:
// the name is checked here and sent back once the day is over for that player.
//
// A signed-in player's clock, guess count and penalty live in their row, so a reload or a
// second device can't buy time. A guest's live on the device (lib/daily-career-state.ts)
// and are taken on trust, as their answer to the classic daily is.

const TABLE = 'nhl_stats_master_daily_career_scores'
const COLUMNS = 'challenge_date, player_id, started_at, guesses, last_wrong_at, is_correct, points, finished_at'
const DAY_MS = 24 * 60 * 60 * 1000

type Row = {
  challenge_date: string
  player_id: number
  started_at: string
  guesses: number
  last_wrong_at: string | null
  is_correct: boolean
  points: number
  finished_at: string | null
}

export type CareerAnswer = { firstName: string; lastName: string; position: string; teams: string[] }

export type DailyCareerResult = { correct: boolean; points: number; guesses: number; answer: CareerAnswer }

export type DailyCareerState = {
  dateKey: string
  seasons: CareerSeasonLine[]
  /** What this account has on the server; null for a guest or an account that hasn't started. */
  account: null | { elapsedMs: number; guesses: number; penaltyLeftMs: number; result: DailyCareerResult | null }
}

export type DailyCareerGuess =
  | { status: 'unavailable' }
  /** Not a player we know: no guess used. */
  | { status: 'unknown' }
  | { status: 'boxed'; penaltyLeftMs: number }
  | { status: 'wrong'; guesses: number; hint: CareerHint }
  | ({ status: 'done'; hint?: CareerHint } & DailyCareerResult)

export type CareerLeaderboardEntry = { userId: string; displayName: string; points: number; guesses?: number }

function answerOf(career: CareerQuestion): CareerAnswer {
  const teams = [...new Set(career.seasons.flatMap((s) => s.teamNames.split(',').map((t) => t.trim())))].filter(Boolean)
  return { firstName: career.firstName, lastName: career.lastName, position: career.seasons[0]?.positionCode ?? '', teams }
}

function resultOf(row: Row, career: CareerQuestion): DailyCareerResult | null {
  if (!row.finished_at) return null
  return { correct: row.is_correct, points: row.points, guesses: row.guesses, answer: answerOf(career) }
}

/** The signed-in player's row for the day, or null (guest, not started, or the table is unreachable). */
async function readRow(userId: string, dateKey: string): Promise<Row | null> {
  const { data, error } = await createSupabaseClient()
    .from(TABLE)
    .select(COLUMNS)
    .eq('user_id', userId)
    .eq('challenge_date', dateKey)
    .maybeSingle()
  if (error) console.error('[daily-career] readRow error:', error)
  return (data as Row | null) ?? null
}

/** Today's stat lines, and where this account stands if it has already started. Does not start the clock. */
export async function loadDailyCareer(): Promise<DailyCareerState | null> {
  const dateKey = dateKeyUTC(new Date())
  const career = await getDailyCareerForDate(dateKey)
  if (!career) return null

  const { userId } = await auth()
  const row = userId ? await readRow(userId, dateKey) : null
  const now = Date.now()
  return {
    dateKey,
    seasons: career.seasons.map(toSeasonLine),
    account: row && {
      elapsedMs: now - Date.parse(row.started_at),
      guesses: row.guesses,
      penaltyLeftMs: penaltyLeftMs(row.last_wrong_at ? Date.parse(row.last_wrong_at) : null, now),
      result: resultOf(row, career),
    },
  }
}

/**
 * Starts the clock. Returns how long this account has been on the clock: 0 for a fresh
 * start or a guest, more when the account started earlier (another tab or device).
 */
export async function startDailyCareer(): Promise<{ elapsedMs: number }> {
  const { userId } = await auth()
  if (!userId) return { elapsedMs: 0 }

  const dateKey = dateKeyUTC(new Date())
  const career = await getDailyCareerForDate(dateKey)
  if (!career) return { elapsedMs: 0 }

  const { error } = await createSupabaseClient()
    .from(TABLE)
    .upsert(
      { user_id: userId, challenge_date: dateKey, player_id: career.playerId, started_at: new Date().toISOString() },
      { onConflict: 'user_id,challenge_date', ignoreDuplicates: true },
    )
  if (error) {
    console.error('[daily-career] startDailyCareer error:', error)
    return { elapsedMs: 0 }
  }
  const row = await readRow(userId, dateKey)
  return { elapsedMs: row ? Math.max(0, Date.now() - Date.parse(row.started_at)) : 0 }
}

/**
 * Checks a guess. `device` is the clock and guess count as the device has them; it is used
 * for a guest (and when the account has no row), and ignored when the account has one.
 */
export async function guessDailyCareer(params: {
  guess: string
  device: { elapsedMs: number; guesses: number }
}): Promise<DailyCareerGuess> {
  const guess = typeof params.guess === 'string' ? params.guess.slice(0, 80) : ''
  const dateKey = dateKeyUTC(new Date())
  const career = await getDailyCareerForDate(dateKey)
  if (!career || !guess.trim()) return { status: 'unavailable' }

  const { userId } = await auth()
  const row = userId ? await readRow(userId, dateKey) : null
  const now = Date.now()

  if (row?.finished_at) return { status: 'done', ...resultOf(row, career)! }
  if (row) {
    const boxed = penaltyLeftMs(row.last_wrong_at ? Date.parse(row.last_wrong_at) : null, now)
    if (boxed > 0) return { status: 'boxed', penaltyLeftMs: boxed }
  }

  const deviceElapsed = Number.isFinite(params.device?.elapsedMs) ? Math.min(Math.max(0, params.device.elapsedMs), DAY_MS) : 0
  const deviceGuesses = Number.isInteger(params.device?.guesses) ? Math.min(Math.max(0, params.device.guesses), DAILY_CAREER_MAX_GUESSES - 1) : 0
  const elapsedMs = row ? now - Date.parse(row.started_at) : deviceElapsed
  const guesses = (row ? row.guesses : deviceGuesses) + 1

  const correct = isCorrectAnswer(guess, career.seasons[0])
  // A wrong name has to be a real player: it is compared with the answer, and a typo costs nothing.
  let hint: CareerHint | undefined
  if (!correct) {
    let guessed: CareerQuestion | null
    try {
      guessed = await findCareerByName(guess)
    } catch (err) {
      console.error('[daily-career] findCareerByName error:', err)
      return { status: 'unavailable' }
    }
    if (!guessed) return { status: 'unknown' }
    hint = compareCareers(career.seasons, guessed.seasons)
  }
  const done = correct || guesses >= DAILY_CAREER_MAX_GUESSES
  const points = correct ? dailyCareerWorth(elapsedMs, career.seasons.length) : 0

  if (row && userId) {
    const stamp = new Date(now).toISOString()
    const { error } = await createSupabaseClient()
      .from(TABLE)
      .update({
        guesses,
        is_correct: correct,
        points,
        last_wrong_at: correct ? row.last_wrong_at : stamp,
        finished_at: done ? stamp : null,
      })
      .eq('user_id', userId)
      .eq('challenge_date', dateKey)
      // Two tabs guessing at once: only the one that saw this guess count lands.
      .eq('guesses', row.guesses)
    if (error) console.error('[daily-career] guessDailyCareer error:', error)
  }

  if (!done) return { status: 'wrong', guesses, hint: hint! }
  return { status: 'done', correct, points, guesses, answer: answerOf(career), hint }
}

const BANDS: number[] = Object.values(CAREER_SCORE_TIERS)

/**
 * Puts a finished guest game on the account after sign-in, unless the account already has
 * a row for today, which then wins and comes back instead.
 */
export async function saveDailyCareerResult(params: {
  correct: boolean
  points: number
  guesses: number
}): Promise<DailyCareerResult | null> {
  const { userId } = await auth()
  if (!userId) return null
  const dateKey = dateKeyUTC(new Date())
  const career = await getDailyCareerForDate(dateKey)
  if (!career) return null

  const correct = params.correct === true
  const guesses = Number.isInteger(params.guesses) ? Math.min(Math.max(1, params.guesses), DAILY_CAREER_MAX_GUESSES) : DAILY_CAREER_MAX_GUESSES
  const points = correct && BANDS.includes(params.points) ? params.points : 0
  if (correct && !points) return null
  if (!correct && guesses < DAILY_CAREER_MAX_GUESSES) return null

  const stamp = new Date().toISOString()
  const { error } = await createSupabaseClient()
    .from(TABLE)
    .upsert(
      {
        user_id: userId,
        challenge_date: dateKey,
        player_id: career.playerId,
        started_at: stamp,
        guesses,
        is_correct: correct,
        points,
        finished_at: stamp,
      },
      { onConflict: 'user_id,challenge_date', ignoreDuplicates: true },
    )
  if (error) {
    console.error('[daily-career] saveDailyCareerResult error:', error)
    return null
  }
  const row = await readRow(userId, dateKey)
  return row ? resultOf(row, career) : null
}

/**
 * Top 10 for a period. 'today': most points, then fewest guesses, then earliest finish.
 * Longer periods: total points.
 */
export async function getDailyCareerLeaderboard(period: LeaderboardPeriod = 'today'): Promise<CareerLeaderboardEntry[]> {
  const supabase = createSupabaseClient()
  const startDate = getPeriodStartDate(period)

  let top: CareerLeaderboardEntry[]
  if (period === 'today') {
    const { data, error } = await supabase
      .from(TABLE)
      .select('user_id, points, guesses')
      .eq('challenge_date', startDate!)
      .eq('is_correct', true)
      .order('points', { ascending: false })
      .order('guesses', { ascending: true })
      .order('finished_at', { ascending: true })
      .limit(10)
    if (error) console.error('[daily-career] getDailyCareerLeaderboard error:', error)
    top = (data ?? []).map((r) => ({ userId: r.user_id, displayName: '', points: r.points, guesses: r.guesses }))
  } else {
    let query = supabase.from(TABLE).select('user_id, points').eq('is_correct', true)
    if (startDate) query = query.gte('challenge_date', startDate)
    const { data, error } = await query
    if (error) console.error('[daily-career] getDailyCareerLeaderboard error:', error)
    const totals = new Map<string, number>()
    for (const r of data ?? []) totals.set(r.user_id, (totals.get(r.user_id) ?? 0) + r.points)
    top = [...totals.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([userId, points]) => ({ userId, displayName: '', points }))
  }
  if (!top.length) return []

  const clerk = await clerkClient()
  const { data: users } = await clerk.users.getUserList({ userId: top.map((e) => e.userId) })
  const names = buildNameMap(users)
  return top.map((e) => ({ ...e, displayName: names.get(e.userId) ?? 'Anonymous' }))
}
