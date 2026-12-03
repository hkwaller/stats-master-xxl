import type { Metadata } from 'next'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { DailyChallenge } from '@/components/game/DailyChallenge'
import { DailyAbout } from '@/components/game/DailyAbout'
import { YesterdayAnswer } from '@/components/game/YesterdayAnswer'
import { getDailyChallengeForDate, yesterdayKeyUTC } from '@/lib/data/daily-challenge'
import type { Question } from '@/types/game'

const SITE_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://statsmaster.playam.app'

export const metadata: Metadata = {
  title: 'Daily NHL Stats Challenge',
  description:
    "Guess the NHL skater from one season's stat line. One free challenge a day, the same for everyone, with yesterday's answer and a daily leaderboard.",
  alternates: { canonical: `${SITE_URL}/daily` },
}

// Date-dependent ("yesterday" moves at midnight UTC) - never statically cached.
export const dynamic = 'force-dynamic'

/**
 * Public, indexable daily page. Today's skater is only fetched client-side by
 * <DailyChallenge />, so its answer never appears in the server-rendered HTML;
 * only yesterday's challenge is rendered on the server.
 */
export default async function DailyPage() {
  const yesterdayKey = yesterdayKeyUTC()
  let yesterday: Question | null = null
  try {
    yesterday = await getDailyChallengeForDate(yesterdayKey)
  } catch (err) {
    console.error('[daily] yesterday challenge unavailable:', err)
  }

  return (
    <main className="ice-bg min-h-dvh">
      <div className="mx-auto flex max-w-[720px] flex-col gap-4 px-4 py-6 sm:px-5 sm:py-8">
        <Link href="/" className="inline-flex min-h-11 items-center gap-1 self-start font-semibold">
          <ChevronLeft size={22} aria-hidden="true" />
          Stats Master
        </Link>
        <h1 className="font-display m-0 text-[clamp(40px,6vw,64px)]" style={{ lineHeight: 0.95 }}>
          Daily challenge
        </h1>
        <p className="m-0" style={{ fontSize: 15, lineHeight: 1.6, color: 'var(--color-ink-2)' }}>
          Same card for everyone. A new challenge at midnight UTC.
        </p>
        <DailyChallenge />
        <DailyAbout />
        {yesterday && <YesterdayAnswer question={yesterday} dateKey={yesterdayKey} />}
      </div>
    </main>
  )
}
