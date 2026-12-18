'use client'

import { useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Play } from 'lucide-react'
import { SignInButton, useAuth, UserButton } from '@clerk/nextjs'
import { DailyChallenge } from '@/components/game/DailyChallenge'
import { Wordmark } from '@/components/ice/game'
import { Jersey } from '@/components/game/Jersey'
import { PhonePreview, TvPreview } from '@/components/ice/preview'
import { RinkBackground } from '@/components/ice/RinkBackground'
import { TodayLabel } from '@/components/ice/solo'
import { PlayamAppBanner, PlayamAppStrip } from '@/lib/playam-app-promo'
import { webHostGate, type WebHostGate } from '@/lib/playam-web-gate'
import { cleanRoomCodeInput, parseRoomCode } from '@/lib/playam-room-code'
import { getOrCreateGuest } from '@/lib/guest'
import {
  CAREER_SCORE_TIERS,
  H2H_SCORE_CORRECT,
  H2H_SCORE_SPEED_MAX,
  HL_SCORE_CORRECT,
  HL_SCORE_SPEED_MAX,
  SCORE_BASE_BY_TIER,
  SCORE_SPEED_MAX,
} from '@/types/game'

// The four modes as a line-up: what you see, what you do, what it pays.
const MODES = [
  {
    name: 'Classic',
    glyph: 'M6 26h6v12H6zM15 18h6v20h-6zM24 22h6v16h-6zM33 8h6v30h-6z',
    see: 'One season’s stat line',
    play: 'Name the player, from four names or typed',
    pays: `${SCORE_BASE_BY_TIER.easy}–${SCORE_BASE_BY_TIER.expert} + up to ${SCORE_SPEED_MAX} for speed`,
  },
  {
    name: 'Career',
    glyph: 'M6 7h32v5H6zM6 15h32v5H6zM6 23h32v5H6zM6 31h20v5H6z',
    see: 'A career, one season every three seconds',
    play: 'Buzz first. A wrong buzz puts you in the box',
    pays: `${CAREER_SCORE_TIERS.tier1} early, down to ${CAREER_SCORE_TIERS.tier4} late`,
  },
  {
    name: 'Head-to-Head',
    glyph: 'M4 8h15v28H4zM25 8h15v28H25z',
    see: 'Two stat lines and one name',
    play: 'Pick the side that belongs to him',
    pays: `${H2H_SCORE_CORRECT} + up to ${H2H_SCORE_SPEED_MAX} for speed`,
  },
  {
    name: 'Higher / Lower',
    glyph: 'M12 4l10 12H2zM32 40L22 28h20zM4 20h16v4H4zM24 20h16v4H24z',
    see: 'A season with its number, and one hidden',
    play: 'Call higher or lower',
    pays: `${HL_SCORE_CORRECT} + up to ${HL_SCORE_SPEED_MAX} for speed`,
  },
]

// Sample sweaters for the hero, not real players.
const BENCH = [
  { pattern: 'hoops', body: '#E8333A', trim: '#FFFFFF', number: 9 },
  { pattern: 'yoke', body: '#2F6FE4', trim: '#F2C14E', number: 19 },
  { pattern: 'sleeves', body: '#F28C28', trim: '#0A1622', number: 87 },
  { pattern: 'sash', body: '#FFFFFF', trim: '#0A1622', number: 14 },
  { pattern: 'chevron', body: '#1E7F6E', trim: '#FFFFFF', number: 31 },
] as const

const noSubscribe = () => () => {}

export default function LandingPage() {
  const router = useRouter()
  const [joinCode, setJoinCode] = useState('')
  const [error, setError] = useState('')
  const { isSignedIn, isLoaded } = useAuth()
  // Playam web gate: on iPhone and iPad, hosting happens in the Playam app.
  const gate = useSyncExternalStore<WebHostGate>(noSubscribe, webHostGate, () => 'pending')

  const [busy, setBusy] = useState<'create' | 'join' | null>(null)

  // The site claims a free four-letter code from the room server, so two hosts never share a room.
  async function handleCreate() {
    setBusy('create')
    setError('')
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ guestId: getOrCreateGuest().id }),
      })
      if (!res.ok) throw new Error(String(res.status))
      router.push(((await res.json()) as { path: string }).path)
    } catch {
      setError('Could not open a room. Try again in a moment.')
      setBusy(null)
    }
  }

  async function handleJoin() {
    const code = parseRoomCode(joinCode)
    if (!code) {
      setError('Room codes are four letters')
      return
    }
    setBusy('join')
    setError('')
    const res = await fetch(`/api/rooms/${code}`).catch(() => null)
    if (res?.status === 404) {
      setError(`No room with the code ${code}`)
      setBusy(null)
      return
    }
    router.push(`/${code}/lobby`)
  }

  const joinForm = (id: string) => (
    <form
      className="flex items-stretch gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        handleJoin()
      }}
    >
      <label htmlFor={id} className="sr-only">
        Room code
      </label>
      <div className="sm-field" style={{ height: 52, width: 150 }}>
        <input
          id={id}
          value={joinCode}
          onChange={(e) => {
            setJoinCode(cleanRoomCodeInput(e.target.value))
            setError('')
          }}
          placeholder="Room code"
          maxLength={4}
          autoComplete="off"
          autoCapitalize="characters"
          className="sm-tnum"
          style={{ fontSize: 17, letterSpacing: '0.08em' }}
        />
      </div>
      <button type="submit" className="sm-btn sm-btn--secondary" disabled={busy === 'join'}>
        Join
      </button>
    </form>
  )

  return (
    <main className="flex min-h-dvh flex-col">
      <div data-theme="arena" className="sm-has-rink">
        <nav
          className="sm-redline flex h-[76px] items-center justify-between gap-4 px-5 md:px-10"
          aria-label="Main"
        >
          <Wordmark size={30} />
          <div className="flex items-center gap-3">
            <div className="hidden md:block">{joinForm('nav-code')}</div>
            {isLoaded &&
              (isSignedIn ? (
                <UserButton />
              ) : (
                <SignInButton mode="modal">
                  <button type="button" className="sm-btn sm-btn--secondary">
                    Sign in
                  </button>
                </SignInButton>
              ))}
          </div>
        </nav>
        {error && (
          <p
            className="m-0 px-5 pt-3 text-right md:px-10"
            role="alert"
            style={{ color: 'var(--color-lamp-text)', fontSize: 15, fontWeight: 600 }}
          >
            {error}
          </p>
        )}

        <section
          className="mx-auto grid w-full max-w-[1180px] items-start gap-10 px-5 pt-10 pb-12 md:px-10 md:pt-14 lg:grid-cols-[1fr_480px]"
          aria-labelledby="game-title"
        >
          <div className="flex min-w-0 flex-col gap-6">
            <span className="sm-label" style={{ color: 'var(--color-lamp-text)' }}>
              NHL trivia for the living room
            </span>
            <h1
              id="game-title"
              className="sm-display m-0"
              style={{ fontSize: 'clamp(44px, 6vw, 76px)', lineHeight: 0.92 }}
            >
              Name the player from his numbers
            </h1>
            <p
              className="m-0 max-w-[540px]"
              style={{ fontSize: 18, lineHeight: 1.5, color: 'var(--color-text-2)' }}
            >
              The stat line goes up on the TV, everyone answers on their phone. Real seasons from
              1917 to today, four modes, two to eight players. No account needed.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              {gate === 'gated' ? (
                <PlayamAppStrip className="min-w-0 grow basis-[260px]" />
              ) : (
                <button
                  type="button"
                  className="sm-btn sm-btn--primary"
                  onClick={handleCreate}
                  disabled={gate === 'pending' || busy === 'create'}
                  style={{ padding: '0 28px' }}
                >
                  <Play size={22} fill="currentColor" strokeWidth={0} aria-hidden /> Host a game
                </button>
              )}
              {joinForm('room-code')}
            </div>
            <ul className="m-0 flex list-none flex-wrap gap-2 p-0" aria-label="Modes">
              {MODES.map((m) => (
                <li
                  key={m.name}
                  style={{
                    padding: '8px 14px',
                    borderRadius: 999,
                    background: 'var(--color-panel)',
                    fontSize: 15,
                    fontWeight: 600,
                  }}
                >
                  {m.name}
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-end gap-1" aria-hidden="true">
              {BENCH.map((j) => (
                <Jersey key={j.number} jersey={j} size={52} decorative />
              ))}
              <span
                className="ml-3 pb-2"
                style={{ fontSize: 14, color: 'var(--color-text-muted)' }}
              >
                Everyone picks a sweater
              </span>
            </div>
          </div>

          <section
            className="flex min-w-0 flex-col gap-4"
            aria-labelledby="daily-title"
            style={{
              padding: 22,
              borderRadius: 'var(--radius-panel)',
              background: 'var(--color-panel-glass)',
              border: '1px solid var(--color-line-strong)',
            }}
          >
            <div className="flex flex-col gap-1">
              <span className="flex items-center gap-2.5">
                <span className="sm-label" style={{ color: 'var(--color-lamp-text)' }}>
                  Daily challenge
                </span>
                <TodayLabel />
              </span>
              <h2 id="daily-title" className="sm-display m-0" style={{ fontSize: 36 }}>
                Whose season is this?
              </h2>
            </div>
            <DailyChallenge size="card" />
            <Link href="/daily" style={{ fontSize: 14, fontWeight: 600 }}>
              How it works and yesterday’s answer
            </Link>
            <Link href="/daily/career" style={{ fontSize: 14, fontWeight: 600 }}>
              Daily career: name him as his seasons appear
            </Link>
          </section>
        </section>
        <div className="mx-auto w-full max-w-[1180px] px-5 pb-4 md:px-10">
          <PlayamAppBanner />
        </div>

        <section
          className="mx-auto w-full max-w-[1180px] px-5 pt-14 pb-16 md:px-10"
          aria-labelledby="screens-title"
        >
          <div className="mb-7 flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
            <h2
              id="screens-title"
              className="sm-display m-0"
              style={{ fontSize: 'clamp(36px, 4.5vw, 52px)' }}
            >
              On the TV, on your phone
            </h2>
            <p
              className="m-0 max-w-[460px]"
              style={{ fontSize: 16, lineHeight: 1.5, color: 'var(--color-text-2)' }}
            >
              The shared screen shows the season, the clock and who has locked in. Each phone holds
              your answers, hints and powerups.
            </p>
          </div>
          <div className="grid items-end gap-6 md:grid-cols-[1fr_230px]">
            <figure className="m-0 flex flex-col gap-3">
              <div
                style={{
                  padding: 10,
                  borderRadius: 22,
                  background: '#05101a',
                  border: '1px solid var(--color-line-strong)',
                }}
              >
                <TvPreview />
              </div>
              <figcaption style={{ fontSize: 14, color: 'var(--color-text-muted)' }}>
                Classic, round 4 · the Era hint is open, PTS comes last
              </figcaption>
            </figure>
            <figure className="m-0 mx-auto flex w-full max-w-[230px] flex-col gap-3">
              <div
                style={{
                  padding: 8,
                  borderRadius: 36,
                  background: '#05101a',
                  border: '1px solid var(--color-line-strong)',
                }}
              >
                <PhonePreview />
              </div>
              <figcaption style={{ fontSize: 14, color: 'var(--color-text-muted)' }}>
                Jonas has locked in
              </figcaption>
            </figure>
          </div>
        </section>
        <RinkBackground orient="h" />
      </div>

      <div data-theme="ice" data-scheme="auto" className="flex flex-col">
        <section
          className="mx-auto w-full max-w-[1180px] px-5 pt-16 pb-20 md:px-10"
          aria-labelledby="modes-title"
        >
          <h2
            id="modes-title"
            className="sm-display m-0 mb-6"
            style={{ fontSize: 'clamp(36px, 4.5vw, 52px)' }}
          >
            Four modes
          </h2>
          <div
            role="table"
            aria-label="Game modes"
            className="flex flex-col"
            style={{ borderTop: '2px solid var(--color-text)' }}
          >
            <div
              role="row"
              className="hidden gap-6 py-3 md:grid md:grid-cols-[280px_1fr_1fr_220px]"
              style={{ borderBottom: '1px solid var(--color-line-strong)' }}
            >
              {['Mode', 'On the screen', 'On your phone', 'Points'].map((h) => (
                <span key={h} role="columnheader" className="sm-label">
                  {h}
                </span>
              ))}
            </div>
            {MODES.map((m) => (
              <div
                key={m.name}
                role="row"
                className="grid gap-x-6 gap-y-1 py-5 md:grid-cols-[280px_1fr_1fr_220px] md:items-baseline"
                style={{ borderBottom: '1px solid var(--color-line-strong)' }}
              >
                <span
                  role="rowheader"
                  className="sm-display flex items-center gap-3"
                  style={{ fontSize: 32 }}
                >
                  <span
                    className="flex size-11 shrink-0 items-center justify-center"
                    style={{
                      borderRadius: 10,
                      background: 'var(--color-inverse)',
                      color: 'var(--color-on-inverse)',
                    }}
                  >
                    <svg
                      width="26"
                      height="26"
                      viewBox="0 0 44 44"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d={m.glyph} />
                    </svg>
                  </span>
                  {m.name}
                </span>
                <span role="cell" style={{ fontSize: 16, color: 'var(--color-text)' }}>
                  {m.see}
                </span>
                <span role="cell" style={{ fontSize: 16, color: 'var(--color-text-2)' }}>
                  {m.play}
                </span>
                <span
                  role="cell"
                  className="sm-tnum"
                  style={{ fontSize: 15, fontWeight: 600, color: 'var(--color-text-muted)' }}
                >
                  {m.pays}
                </span>
              </div>
            ))}
          </div>
          <p className="m-0 mt-6" style={{ fontSize: 15, color: 'var(--color-text-muted)' }}>
            Pick the decades and difficulty when you set up the room.
          </p>
        </section>

        <section
          aria-label="The data"
          style={{ background: 'var(--color-lamp)', color: 'var(--color-on-lamp)' }}
        >
          <dl className="mx-auto m-0 grid w-full max-w-[1180px] grid-cols-2 gap-6 px-5 py-12 md:grid-cols-4 md:px-10">
            {[
              ['46,704', 'player seasons'],
              ['7,745', 'skaters'],
              ['1917–18', 'first season'],
              ['2025–26', 'latest season'],
            ].map(([v, l]) => (
              <div key={l} className="flex flex-col-reverse gap-1">
                <dt style={{ fontSize: 16, fontWeight: 600 }}>{l}</dt>
                <dd
                  className="sm-display sm-tnum m-0"
                  style={{ fontSize: 'clamp(44px, 5vw, 64px)', lineHeight: 0.95 }}
                >
                  {v}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <footer
          className="flex flex-wrap items-center justify-between gap-4 px-5 py-6 md:px-10"
          style={{
            borderTop: '1px solid var(--color-line)',
            fontSize: 14,
            color: 'var(--color-text-muted)',
          }}
        >
          <span>Stats Master · Amalies Utviklingsfabrikk · not affiliated with any league</span>
          <nav aria-label="Legal and Playam">
            <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a> ·{' '}
            <a href="https://playam.app">A game from Playam</a>
          </nav>
        </footer>
      </div>
    </main>
  )
}
