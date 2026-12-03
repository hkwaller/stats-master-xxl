import type { Metadata } from 'next'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { DailyChallenge } from '@/components/game/DailyChallenge'
import { SoloShell, TodayLabel } from '@/components/ice/solo'

export const metadata: Metadata = { title: 'Daily challenge', robots: { index: false, follow: false } }

export default function AppDailyPage() {
  return (
    <SoloShell>
      <header className="flex items-center justify-between gap-3">
        <Link href="/app" className="flex min-h-11 items-center gap-1 no-underline" style={{ color: 'var(--color-text-muted)', fontSize: 15, fontWeight: 600 }}>
          <ChevronLeft size={20} strokeWidth={2.2} aria-hidden />
          Play
        </Link>
        <TodayLabel />
      </header>
      <div className="flex flex-col gap-1">
        <h1 className="phone-title m-0 uppercase">Daily</h1>
        <p className="m-0" style={{ fontSize: 15, color: 'var(--color-text-2)' }}>Same skater for everyone. A new one at midnight UTC.</p>
      </div>
      <DailyChallenge />
    </SoloShell>
  )
}
