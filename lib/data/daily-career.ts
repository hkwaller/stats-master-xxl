import 'server-only'

import { unstable_cache } from 'next/cache'
import { getCareerEligibility, getCareersForPlayers } from '@/lib/data/database'
import {
  DAILY_CAREER_MIN_BEST_POINTS,
  DAILY_CAREER_MIN_CAREER_POINTS,
  DAILY_CAREER_MIN_SEASONS,
  dailyCareerPlayerId,
} from '@/lib/game/daily-career'
import type { CareerQuestion } from '@/types/game'

/** In the cache keys, so a change to who can be picked never serves a pick made under the old rule. */
const POOL_RULE = `${DAILY_CAREER_MIN_SEASONS}-${DAILY_CAREER_MIN_BEST_POINTS}-${DAILY_CAREER_MIN_CAREER_POINTS}`

/**
 * Every skater's season count, best season and career points, read at most once a day: it
 * takes a pass over the whole seasons table (career points can't be filtered in the query),
 * and today's and yesterday's pick both need it.
 */
const getPool = unstable_cache(() => getCareerEligibility(), ['daily-career-pool', POOL_RULE], { revalidate: 86400 })

/**
 * The day's Career challenge for a UTC date key (e.g. "2026-12-18"): one player's whole
 * career, earliest season first. Deterministic, so the cache is shared by everyone.
 *
 * Like getDailyChallengeForDate this stays out of the `'use server'` actions file: an
 * exported action that takes a date would hand any client tomorrow's answer.
 */
export const getDailyCareerForDate = unstable_cache(
  async (dateKey: string): Promise<CareerQuestion | null> => {
    const playerId = dailyCareerPlayerId(await getPool(), dateKey)
    if (playerId === null) return null
    const [career] = await getCareersForPlayers([playerId])
    return career ?? null
  },
  ['daily-career', POOL_RULE],
  { revalidate: 86400 },
)
