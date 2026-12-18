import type { Metadata } from 'next'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { DailyCareer } from '@/components/game/DailyCareer'
import { DailyCareerAbout } from '@/components/game/DailyCareerAbout'
import { YesterdayCareer } from '@/components/game/YesterdayCareer'
import { RinkBackground } from '@/components/ice/RinkBackground'
import { TodayLabel } from '@/components/ice/solo'
import { yesterdayKeyUTC } from '@/lib/data/daily-challenge'
import { getDailyCareerForDate } from '@/lib/data/daily-career'
import type { CareerQuestion } from '@/types/game'

const SITE_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://statsmaster.playam.app'

export const metadata: Metadata = {
  title: 'Daily NHL Career Challenge',
  description:
    "Name the NHL skater as his career appears season by season. One career a day, the same for everyone: the earlier you name him, the more it pays.",
  alternates: { canonical: `${SITE_URL}/daily/career` },
}

// Date-dependent ("yesterday" moves at midnight UTC) - never statically cached.
export const dynamic = 'force-dynamic'

/**
 * Public, indexable page for the daily Career challenge. Today's seasons are fetched
 * client-side by <DailyCareer /> without the name; only yesterday's career, with its
 * answer, is rendered on the server.
 */
export default async function DailyCareerPage() {
  const yesterdayKey = yesterdayKeyUTC()
  let yesterday: CareerQuestion | null = null
  try {
    yesterday = await getDailyCareerForDate(yesterdayKey)
  } catch (err) {
    console.error('[daily-career] yesterday unavailable:', err)
  }

  return (
    <div className="flex min-h-dvh flex-col" data-theme="ice" data-scheme="auto">
      <header data-theme="arena" className="sm-has-rink sm-redline overflow-hidden">
        <div className="mx-auto flex w-full max-w-[880px] flex-col gap-8 px-5 pt-6 pb-10 md:px-10">
          <nav className="flex items-center justify-between gap-4" aria-label="Site">
            <Link href="/" className="sm-display no-underline" style={{ fontSize: 28, color: 'var(--color-text)' }}>
              Stats Master
            </Link>
            <Link href="/daily" className="flex min-h-11 items-center gap-1.5 no-underline" style={{ fontSize: 16, fontWeight: 600, color: 'var(--color-text-2)' }}>
              <ChevronLeft size={20} strokeWidth={2.2} aria-hidden />
              Daily season
            </Link>
          </nav>
          <div className="flex flex-col gap-2">
            <span className="flex items-center gap-2.5">
              <span className="sm-label" style={{ color: 'var(--color-lamp-text)' }}>
                Daily career
              </span>
              <TodayLabel />
            </span>
            <h1 className="sm-display m-0" style={{ fontSize: 'clamp(44px, 7vw, 76px)', lineHeight: 0.9 }}>
              Whose career is this?
            </h1>
            <p className="m-0" style={{ fontSize: 17, lineHeight: 1.5, color: 'var(--color-text-2)' }}>
              Same career for everyone. A season every 3 seconds. A new one at midnight UTC.
            </p>
          </div>
          <section aria-label="Today’s career" style={{ padding: 22, borderRadius: 'var(--radius-panel)', background: 'var(--color-panel-glass)', border: '1px solid var(--color-line-strong)' }}>
            <DailyCareer />
          </section>
        </div>
        <RinkBackground orient="h" />
      </header>
      <main className="sm-legal mx-auto w-full max-w-[880px] flex-1 px-5 py-12 md:px-10">
        {yesterday && <YesterdayCareer career={yesterday} dateKey={yesterdayKey} />}
        <DailyCareerAbout />
      </main>
      <footer className="flex flex-wrap items-center justify-between gap-4 px-5 py-6 md:px-10" style={{ borderTop: '1px solid var(--color-line)', fontSize: 14, color: 'var(--color-text-muted)' }}>
        <span>Stats Master · Amalies Utviklingsfabrikk · not affiliated with any league</span>
        <nav aria-label="Legal and Playam" className="flex gap-5">
          <a href="/privacy">Privacy</a>
          <a href="/terms">Terms</a>
          <a href="https://playam.app">A game from Playam</a>
        </nav>
      </footer>
    </div>
  )
}
