import 'server-only'

import type { clerkClient } from '@clerk/nextjs/server'

// Shared by the two daily leaderboards (app/actions/daily-challenge-actions.ts and daily-career-actions.ts).

export type LeaderboardPeriod = 'today' | 'week' | 'month' | 'ytd' | 'all'

/** First UTC date of a leaderboard period, or null for all time. */
export function getPeriodStartDate(period: LeaderboardPeriod): string | null {
  const now = new Date()
  if (period === 'today') return now.toISOString().slice(0, 10)
  if (period === 'week') {
    const d = new Date(now)
    d.setUTCDate(d.getUTCDate() - 6)
    return d.toISOString().slice(0, 10)
  }
  if (period === 'month') {
    const y = now.getUTCFullYear()
    const m = String(now.getUTCMonth() + 1).padStart(2, '0')
    return `${y}-${m}-01`
  }
  if (period === 'ytd') {
    return `${now.getUTCFullYear()}-01-01`
  }
  return null
}

/** Clerk user id to the name shown on a leaderboard. */
export function buildNameMap(
  clerkUsers: Awaited<
    ReturnType<Awaited<ReturnType<typeof clerkClient>>['users']['getUserList']>
  >['data'],
) {
  return new Map(
    clerkUsers.map((u) => [
      u.id,
      u.firstName && u.lastName
        ? `${u.firstName} ${u.lastName}`
        : (u.firstName ?? u.username ?? 'Anonymous'),
    ]),
  )
}
