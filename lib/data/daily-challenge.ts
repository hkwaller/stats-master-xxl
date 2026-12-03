import 'server-only'

import { unstable_cache } from 'next/cache'
import { getQuestionsByTiers } from '@/lib/data/database'
import { generateChoices } from '@/lib/data/choices'
import type { Question } from '@/types/game'

const DAY_MS = 24 * 60 * 60 * 1000

/** UTC date key, e.g. "2026-04-06". */
export function dateKeyUTC(date: Date): string {
  return date.toISOString().slice(0, 10)
}

/** Yesterday's UTC date key. */
export function yesterdayKeyUTC(now: Date = new Date()): string {
  return dateKeyUTC(new Date(now.getTime() - DAY_MS))
}

/**
 * Computes the day's challenge for a given UTC date key (e.g. "2026-04-06").
 *
 * Wrapped in `unstable_cache` keyed by the date, so the expensive full-pool
 * query + sort runs at most ONCE per UTC day across every request/user, instead
 * of on every page load. The result is deterministic, so the cache is safe to
 * share globally. `revalidate` is a safety net in case the date key ever lags.
 *
 * Lives outside the `'use server'` actions file on purpose: an exported action
 * that takes a date would let any client ask for tomorrow's answer.
 */
export const getDailyChallengeForDate = unstable_cache(
  async (dateKey: string): Promise<Question | null> => {
    const pool = await getQuestionsByTiers(['easy', 'medium', 'hard', 'expert'])
    if (pool.length === 0) return null

    // Sort by numeric ID for a stable, deterministic ordering
    pool.sort((a, b) => Number(a.id) - Number(b.id))

    const dayIndex = Math.floor(Date.parse(`${dateKey}T00:00:00Z`) / DAY_MS)
    const selected = pool[dayIndex % pool.length]

    // Pass dayIndex as seed so choices are identical for every user all day
    selected.choices = generateChoices(selected, pool, dayIndex)

    return selected
  },
  ['daily-challenge'],
  { revalidate: 86400 },
)
