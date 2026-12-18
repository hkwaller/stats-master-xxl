import type { Metadata } from 'next'
import Link from 'next/link'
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
    <div className="sm-dc-page flex min-h-dvh flex-col" data-theme="ice" data-scheme="auto">
      <header data-theme="arena" className="sm-has-rink sm-redline overflow-hidden">
        <div className="mx-auto flex w-full max-w-[1168px] flex-col gap-5 px-4 pt-4 pb-8 md:px-10">
          <nav className="flex items-center justify-between gap-3" aria-label="Site">
            <Link href="/" className="sm-display whitespace-nowrap no-underline" style={{ fontSize: 28, color: 'var(--color-text)' }}>
              Stats Master
            </Link>
            <div className="flex" style={{ padding: 4, borderRadius: 12, background: 'var(--color-panel)' }}>
              <Link href="/daily" className="flex min-h-11 items-center no-underline" style={{ padding: '0 12px', borderRadius: 9, whiteSpace: 'nowrap', fontSize: 14, fontWeight: 700, color: 'var(--color-text-2)' }}>
                <span className="sr-only sm:not-sr-only">Daily&nbsp;</span>
                <span className="capitalize sm:normal-case">season</span>
              </Link>
              <span aria-current="page" className="flex min-h-11 items-center" style={{ padding: '0 12px', borderRadius: 9, whiteSpace: 'nowrap', fontSize: 14, fontWeight: 700, background: 'var(--color-inverse)', color: 'var(--color-on-inverse)' }}>
                <span className="sr-only sm:not-sr-only">Daily&nbsp;</span>
                <span className="capitalize sm:normal-case">career</span>
              </span>
            </div>
          </nav>
          <div className="sm-dc-title flex flex-col gap-1.5">
            <span className="flex items-center gap-2.5">
              <span className="sm-label" style={{ color: 'var(--color-lamp-text)' }}>
                Daily career
              </span>
              <TodayLabel />
            </span>
            <h1 className="sm-display m-0" style={{ fontSize: 'clamp(40px, 5vw, 56px)', lineHeight: 0.9 }}>
              Whose career is this?
            </h1>
            <p className="sm-dc-intro m-0" style={{ fontSize: 16, lineHeight: 1.5, color: 'var(--color-text-2)' }}>
              Same career for everyone. A season every 3 seconds. A new one at midnight UTC.
            </p>
          </div>
          <section aria-label="Today’s career" className="sm-dc-game" style={{ borderRadius: 'var(--radius-panel)', background: 'var(--color-panel-glass)', border: '1px solid var(--color-line-strong)' }}>
            <DailyCareer />
          </section>
        </div>
        <RinkBackground orient="h" />
      </header>
      <main className="sm-legal mx-auto w-full max-w-[1168px] flex-1 px-4 py-10 md:px-10">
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
