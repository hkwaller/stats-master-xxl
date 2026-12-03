import type { ReactNode } from 'react'
import { ChevronLeft } from 'lucide-react'
import { RinkBackground } from '@/components/ice/RinkBackground'

/**
 * Privacy and terms: the arena band with the title on the red line, then the text
 * on ice in a readable column. The pages pass plain markup (<p>, <section>, <h2>);
 * `.sm-legal` in app/center-ice.css styles it.
 */
export function PublicLegal({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col" data-theme="ice">
      <header data-theme="arena" className="sm-has-rink sm-redline overflow-hidden">
        <div className="mx-auto flex w-full max-w-[880px] flex-col gap-10 px-5 pt-6 pb-12 md:px-10">
          <nav className="flex items-center justify-between gap-4" aria-label="Site">
            <a href="/" className="sm-display no-underline" style={{ fontSize: 28, color: 'var(--color-text)' }}>
              Stats Master
            </a>
            <a href="/" className="flex min-h-11 items-center gap-1.5 no-underline" style={{ fontSize: 16, fontWeight: 600, color: 'var(--color-text-2)' }}>
              <ChevronLeft size={20} strokeWidth={2.2} aria-hidden />
              Back to the game
            </a>
          </nav>
          <div className="flex flex-col gap-3">
            <span className="sm-label" style={{ color: 'var(--color-lamp-text)' }}>
              Stats Master · Playam
            </span>
            <h1 className="sm-display m-0" style={{ fontSize: 'clamp(48px, 8vw, 88px)', lineHeight: 0.9 }}>
              {title}
            </h1>
          </div>
        </div>
        <RinkBackground orient="h" />
      </header>
      <main className="sm-legal mx-auto w-full max-w-[880px] flex-1 px-5 py-12 md:px-10">{children}</main>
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

export function WebAdvertisingPrivacy() {
  return <section><h2>Web advertising and the Playam platform</h2><p>This website does not currently serve advertising. Selected Playam games may introduce web advertising in the future. Before that happens, this policy will be updated with the actual providers, information used and consent choices. The web version and native apps may use different services; any native app advertising is described separately in the game's privacy policy.</p><p>See the <a href="https://playam.app/privacy">Playam platform privacy policy</a>. Contact Amalies Utviklingsfabrikk / Playam at <a href="mailto:info@amaliesutviklingsfabrikk.no">info@amaliesutviklingsfabrikk.no</a>.</p></section>
}
