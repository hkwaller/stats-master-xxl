import 'server-only'

import { unstable_cache } from 'next/cache'
import { getCareerEligibilityAbove, getCareersForPlayers } from '@/lib/data/database'
import { DAILY_CAREER_MIN_BEST_POINTS, dailyCareerPlayerId } from '@/lib/game/daily-career'
import type { CareerQuestion } from '@/types/game'

/**
 * Season count and best season of every skater with a big enough season to be picked.
 * Cached for a day; a miss costs a handful of queries, not a pass over the whole table.
 */
const getPool = unstable_cache(() => getCareerEligibilityAbove(DAILY_CAREER_MIN_BEST_POINTS), ['daily-career-pool'], { revalidate: 86400 })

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
  ['daily-career'],
  { revalidate: 86400 },
)
