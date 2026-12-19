'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { SignInButton, useUser } from '@clerk/nextjs'
import { Check, Lock, Minus, Share2, X } from 'lucide-react'
import { PuckLoader, ResultBadge } from '@/components/ice/game'
import { BANDS, CareerTable, careerCols } from '@/components/ice/career'
import { NextPuck, Tabs } from '@/components/ice/solo'
import { PlayerNameInput } from '@/components/game/PlayerNameInput'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { POSITIONS } from '@/lib/room-view'
import {
  getDailyCareerLeaderboard,
  guessDailyCareer,
  loadDailyCareer,
  saveDailyCareerResult,
  startDailyCareer,
  type CareerLeaderboardEntry,
  type DailyCareerResult,
} from '@/app/actions/daily-career-actions'
import type { LeaderboardPeriod } from '@/app/actions/daily-challenge-actions'
import { deviceCareerFor, readDeviceCareer, shareText, writeDeviceCareer, type DeviceCareer } from '@/lib/daily-career-state'
import { careerTotals } from '@/lib/game/career-totals'
import {
  DAILY_CAREER_MAX_GUESSES,
  dailyCareerWorth,
  penaltyLeftMs,
  seasonsShown,
  type CareerHint,
  type CareerSeasonLine,
} from '@/lib/game/daily-career'
import { CAREER_PENALTY_MS, CAREER_SCORE_TIERS, type Question } from '@/types/game'

type Game = {
  dateKey: string
  seasons: CareerSeasonLine[]
  /** Device clock (ms) the first season appeared; undefined until the player starts. */
  startedAt?: number
  guesses: number
  said: string[]
  hints: CareerHint[]
  lastWrongAt?: number
  result?: DailyCareerResult
  shownAtEnd?: number
  /** True when this visit found the day already played. */
  again?: boolean
}

function toDevice(game: Game, synced: boolean, owner: string | undefined): DeviceCareer {
  const { startedAt, said, hints, lastWrongAt, result, shownAtEnd } = game
  return { startedAt, said, hints, lastWrongAt, result, shownAtEnd, synced, owner }
}

/** Season column of the career table on this page: wide enough for "1984–85" on a small phone. */
const SEASON_COL = 'minmax(68px, 1.4fr)'



/** Below this the board is one column; keep in step with the 960px rules for .sm-dc-board in center-ice.css. */
const NARROW = '(max-width: 959px)'

const MAX_FOLD = 10

/**
 * How many table lines fit between the first one and the docked answer bar, measured, so the
 * newest season always lands above the bar on a phone. Also tells the page how tall the bar
 * is (--sm-dc-bar-h) so its last line can scroll clear. Off when `active` is false.
 */
function useLinesAboveBar(active: boolean) {
  const boardRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const [lines, setLines] = useState(MAX_FOLD)
  useLayoutEffect(() => {
    const board = boardRef.current
    const bar = barRef.current
    if (!active || !board || !bar) return
    const root = document.documentElement
    const measure = () => {
      const barHeight = bar.getBoundingClientRect().height
      root.style.setProperty('--sm-dc-bar-h', `${Math.ceil(barHeight)}px`)
      const line = board.querySelector('[data-career-line]')?.getBoundingClientRect()
      if (!line?.height) return
      const room = window.innerHeight - barHeight - 12 - (line.top + window.scrollY)
      setLines(Math.max(2, Math.min(MAX_FOLD, Math.floor(room / line.height))))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(board)
    observer.observe(bar)
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
      root.style.removeProperty('--sm-dc-bar-h')
    }
  }, [active])
  return { boardRef, barRef, lines }
}

/**
 * The daily Career challenge: the party game's Career round, alone. Seasons appear on a
 * clock, a right name pays more the earlier it comes, and the whole career still pays the
 * lowest band. Rules and numbers live in lib/game/daily-career.ts.
 */
export function DailyCareer() {
  const { isLoaded, isSignedIn, user } = useUser()
  const userId = isSignedIn ? user?.id : undefined
  const [game, setGame] = useState<Game | null>(null)
  const [failed, setFailed] = useState(false)
  const [retry, setRetry] = useState(0)
  const [now, setNow] = useState(() => Date.now())
  const [name, setName] = useState('')
  const [pending, setPending] = useState(false)
  const [note, setNote] = useState('')
  const narrow = useMediaQuery(NARROW) ?? false
  // The latest game, for callbacks that outlive a render.
  const latest = useRef<Game | null>(null)
  latest.current = game

  function remember(next: Game, synced = false) {
    writeDeviceCareer(localStorage, next.dateKey, toDevice(next, synced, userId))
    setGame(next)
  }

  useEffect(() => {
    if (!isLoaded) return
    // A newer load (sign-in, sign-out, retry) replaces this one.
    let current = true

    async function load() {
      let state: Awaited<ReturnType<typeof loadDailyCareer>>
      try {
        state = await loadDailyCareer()
        if (!state) throw new Error('Daily career unavailable')
      } catch (err) {
        console.error(err)
        if (current) setFailed(true)
        return
      }
      if (!current) return
      const { dateKey, seasons, account } = state
      const local = deviceCareerFor(readDeviceCareer(localStorage, dateKey), userId)
      const at = Date.now()

      if (account) {
        // The account's clock and guess count win over whatever this device remembers.
        const next: Game = {
          dateKey,
          seasons,
          startedAt: at - account.elapsedMs,
          guesses: account.guesses,
          said: local?.said ?? [],
          hints: local?.hints ?? [],
          lastWrongAt: account.penaltyLeftMs > 0 ? at - (CAREER_PENALTY_MS - account.penaltyLeftMs) : undefined,
          result: account.result ?? undefined,
          shownAtEnd: local?.shownAtEnd,
          again: !!account.result,
        }
        writeDeviceCareer(localStorage, dateKey, toDevice(next, !!account.result, userId))
        setGame(next)
        return
      }

      const next: Game = {
        dateKey,
        seasons,
        startedAt: local?.startedAt,
        guesses: local?.said.length ?? 0,
        said: local?.said ?? [],
        hints: local?.hints ?? [],
        lastWrongAt: local?.lastWrongAt,
        result: local?.result,
        shownAtEnd: local?.shownAtEnd,
        again: !!local?.result,
      }
      setGame(next)

      // Finished as a guest and then signed in: put the result on the account so it counts
      // on the leaderboard. If the account already played today, that result comes back.
      if (userId && local?.result && !local.synced) {
        try {
          const saved = await saveDailyCareerResult(local.result)
          if (!saved || !current) return
          const synced = { ...next, result: saved, guesses: saved.guesses }
          writeDeviceCareer(localStorage, dateKey, { ...local, result: saved, synced: true, owner: userId })
          setGame(synced)
        } catch (err) {
          // Still on the device; tried again next visit.
          console.error(err)
        }
      }
    }

    load()
    return () => {
      current = false
    }
  }, [isLoaded, userId, retry])

  const playing = !!game?.startedAt && !game.result
  useEffect(() => {
    if (!playing) return
    setNow(Date.now())
    const id = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(id)
  }, [playing])

  function start() {
    if (!game || game.startedAt) return
    const at = Date.now()
    setNow(at)
    remember({ ...game, startedAt: at })
    if (!userId) return
    // An account that started in another tab or on another phone keeps that clock.
    startDailyCareer()
      .then(({ elapsedMs }) => {
        const g = latest.current
        if (g && !g.result && elapsedMs > 1500) remember({ ...g, startedAt: Date.now() - elapsedMs })
      })
      .catch(console.error)
  }

  async function guess(raw: string) {
    const said = raw.trim()
    if (!game?.startedAt || game.result || pending || !said) return
    setPending(true)
    setNote('')
    try {
      const at = Date.now()
      const res = await guessDailyCareer({ guess: said, device: { elapsedMs: at - game.startedAt, guesses: game.guesses } })
      const g = latest.current ?? game
      if (res.status === 'unavailable') {
        setNote('That didn’t go through. Try again.')
      } else if (res.status === 'unknown') {
        setNote(`We don’t have a skater called ${said}. That didn’t use a guess.`)
      } else if (res.status === 'boxed') {
        remember({ ...g, lastWrongAt: Date.now() - (CAREER_PENALTY_MS - res.penaltyLeftMs) })
      } else if (res.status === 'wrong') {
        setName('')
        remember({ ...g, guesses: res.guesses, said: [...g.said, res.hint.name || said], hints: [...g.hints, res.hint], lastWrongAt: Date.now() })
      } else {
        const { status: _status, hint, ...result } = res
        const done: Game = {
          ...g,
          guesses: result.guesses,
          said: result.correct ? g.said : [...g.said, hint?.name || said],
          hints: hint ? [...g.hints, hint] : g.hints,
          result,
          shownAtEnd: seasonsShown(at - (g.startedAt ?? at), g.seasons.length),
        }
        remember(done)
        if (userId) {
          // Signed in part-way through a guest game: the account has no row yet, so save it now.
          saveDailyCareerResult(result)
            .then((saved) => {
              if (saved) remember({ ...done, result: saved, guesses: saved.guesses }, true)
            })
            .catch(console.error)
        }
      }
    } catch (err) {
      console.error(err)
      setNote('That didn’t go through. Check your connection and try again.')
    } finally {
      setPending(false)
    }
  }

  const { boardRef, barRef, lines } = useLinesAboveBar(playing)

  if (failed) {
    return (
      <div className="flex flex-col items-start gap-4" style={{ padding: 20, borderRadius: 16, background: 'var(--color-panel)' }}>
        <p role="status" className="m-0" style={{ fontSize: 16, lineHeight: 1.5 }}>
          The daily career is unavailable. Check your connection and try again.
        </p>
        <button type="button" className="sm-btn sm-btn--primary" onClick={() => { setFailed(false); setRetry((n) => n + 1) }}>
          Try again
        </button>
      </div>
    )
  }

  if (!game) {
    return (
      <div className="flex min-h-[320px] items-center justify-center gap-3" role="status" style={{ fontSize: 16, color: 'var(--color-text-muted)' }}>
        <PuckLoader size={64} />
        Loading today’s career
      </div>
    )
  }

  const total = game.seasons.length

  if (game.result) {
    return <Done game={game} result={game.result} isSignedIn={!!isSignedIn} isLoaded={isLoaded} narrow={narrow} />
  }

  if (!game.startedAt) {
    return (
      <div className="flex flex-col gap-4">
        <ul className="m-0 flex list-none flex-col gap-2 p-0" style={{ fontSize: 16, lineHeight: 1.45, color: 'var(--color-text-2)' }}>
          <li>One skater’s career, a season every 3 seconds.</li>
          <li>
            Name him early for {CAREER_SCORE_TIERS.tier1}. It drops to {CAREER_SCORE_TIERS.tier2}, {CAREER_SCORE_TIERS.tier3} and{' '}
            {CAREER_SCORE_TIERS.tier4} as the career fills in.
          </li>
          <li>
            {DAILY_CAREER_MAX_GUESSES} guesses. A wrong one sits you out for {CAREER_PENALTY_MS / 1000} seconds.
          </li>
        </ul>
        <button type="button" className="sm-btn sm-btn--primary sm-btn--block" onClick={start}>
          Drop the puck
        </button>
        <p className="m-0" style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
          The clock starts when you do, and it doesn’t stop.
        </p>
      </div>
    )
  }

  const elapsed = now - game.startedAt
  const shown = seasonsShown(elapsed, total)
  const worth = dailyCareerWorth(elapsed, total)
  const boxMs = penaltyLeftMs(game.lastWrongAt, now)
  const boxSeconds = Math.ceil(boxMs / 1000)
  const left = DAILY_CAREER_MAX_GUESSES - game.guesses
  const lastSaid = game.said[game.said.length - 1]
  const band = BANDS.indexOf(worth)
  const dropsAfter = Math.floor(total * (band + 1) * 0.25)
  // On a phone the newest season has to land above the docked bar: fold earlier ones to fit.
  const fold = narrow ? lines : MAX_FOLD

  return (
    <>
      <div className="sm-dc-board" ref={boardRef}>
        <div data-area="worth" className="flex flex-col gap-3">
          <div className="flex items-end justify-between gap-4">
            <div className="flex flex-col gap-0.5">
              <span style={{ fontSize: 14, color: 'var(--color-text-muted)' }}>A right answer now pays</span>
              <span className="sm-display sm-tnum" style={{ fontSize: 'clamp(60px, 9vw, 76px)', lineHeight: 0.85 }} role="status" aria-label={`${worth} points`}>
                {worth} <span style={{ fontSize: '0.4em', color: 'var(--color-lamp-text)' }}>PTS</span>
              </span>
            </div>
            <span className="sm-tnum" style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.4, textAlign: 'right', color: 'var(--color-text-2)' }}>
              {band >= 0 && band < BANDS.length - 1 && shown < total ? (
                <>
                  Drops to {BANDS[band + 1]}
                  <br />
                  after season {dropsAfter}
                </>
              ) : (
                <>
                  Lowest band
                  <br />
                  stays at {CAREER_SCORE_TIERS.tier4}
                </>
              )}
            </span>
          </div>
          <Bands shown={shown} total={total} />
        </div>

        <div data-area="table" className="flex min-w-0 flex-col gap-2.5">
          <div className="flex items-baseline justify-between gap-4">
            <span className="sm-display sm-tnum" style={{ fontSize: 30, lineHeight: 1 }}>
              Season {shown} of {total}
            </span>
            <span className="sm-tnum" style={{ fontSize: 14, color: 'var(--color-text-muted)' }}>
              {shown < total ? `${total - shown} still to come` : 'The whole career'}
            </span>
          </div>
          <CareerTable seasons={game.seasons} shown={shown} showYears showTeam={false} size="phone" fold={fold} seasonCol={SEASON_COL} />
          {shown >= total && (
            <p className="m-0" style={{ fontSize: 14, color: 'var(--color-text-muted)' }}>
              That’s the whole career. The right name still pays {CAREER_SCORE_TIERS.tier4}.
            </p>
          )}
        </div>

        <div data-area="clues">
          <Hints said={game.said} hints={game.hints} slots={DAILY_CAREER_MAX_GUESSES} compact={narrow} />
        </div>
      </div>

      {/* Docked to the bottom of the window so the answer is always in reach; the list opens upwards. */}
      <div className="sm-dc-bar" data-theme="ice" ref={barRef}>
        <div className="sm-dc-bar__in">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-0.5">
            <span className="sm-display sm-dc-bar__title">Who is it?</span>
            {note ? (
              <span role="alert" style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-text-2)' }}>
                {note}
              </span>
            ) : (
              <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-text-2)' }}>
                {left === 1
                  ? 'Last guess · a wrong one ends today’s career'
                  : `${left} guesses left · a wrong one costs ${CAREER_PENALTY_MS / 1000} seconds`}
              </span>
            )}
          </div>
          {boxMs > 0 ? (
            <div className="flex items-center gap-3" role="status" style={{ minHeight: 60, padding: '0 16px', borderRadius: 14, border: '2px dashed var(--color-line-strong)' }}>
              <Lock size={22} strokeWidth={2.6} aria-hidden />
              <span className="flex flex-col" style={{ fontSize: 15, lineHeight: 1.35 }}>
                <span style={{ fontWeight: 700 }}>
                  In the box · <span className="sm-tnum">0:{String(boxSeconds).padStart(2, '0')}</span>
                </span>
                <span style={{ color: 'var(--color-text-muted)' }}>
                  {lastSaid ? `${lastSaid} wasn’t it. ` : ''}{shown < total ? 'The seasons keep coming.' : 'Back on the ice in a moment.'}
                </span>
              </span>
            </div>
          ) : (
            <PlayerNameInput value={name} setValue={setName} onSubmit={guess} disabled={pending} submitLabel={pending ? 'Checking' : 'Lock in'} layout="inline" openUp />
          )}
        </div>
      </div>
    </>
  )
}

/** The four bands (150, 100, 75, 50): passed ones struck through, the live one filling in lamp. */
function Bands({ shown, total }: { shown: number; total: number }) {
  const f = total > 0 ? shown / total : 0
  return (
    <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
      {BANDS.map((pts, i) => {
        const start = i * 0.25
        const last = i === BANDS.length - 1
        const current = (f > start && f <= start + 0.25) || (last && f > 1)
        const passed = f > start + 0.25 && !last
        const fill = Math.max(0, Math.min(1, (f - start) / 0.25))
        const box = { height: 34, borderRadius: 8, fontSize: 15, fontWeight: 700 }
        if (current)
          return (
            <div key={pts} className="relative overflow-hidden" style={{ ...box, background: 'var(--color-track)' }}>
              <div className="absolute inset-y-0 left-0" style={{ width: `${fill * 100}%`, background: 'var(--color-lamp)' }} />
              <div className="absolute inset-0 flex items-center justify-center sm-tnum" style={{ fontSize: 19, fontWeight: 800, color: 'var(--color-on-lamp)' }}>
                {pts}
              </div>
            </div>
          )
        return (
          <div
            key={pts}
            className="flex items-center justify-center sm-tnum"
            style={{
              ...box,
              color: 'var(--color-text-muted)',
              background: passed ? 'var(--color-track)' : 'transparent',
              border: passed ? undefined : '2px dashed var(--color-line-strong)',
              textDecoration: passed ? 'line-through' : undefined,
            }}
          >
            {pts}
          </div>
        )
      })}
    </div>
  )
}

// ─── What the wrong guesses told you ──────────────────────────────────────────

/** One card per wrong name, newest first: position, shared clubs, teammates. Icon and words, never colour alone. */
function Hints({ said, hints, slots, compact = false }: { said: string[]; hints: CareerHint[]; slots?: number; compact?: boolean }) {
  const open = slots && !compact ? Math.max(0, slots - said.length) : 0
  if (!said.length && !open) return null
  const cards = said.map((name, i) => ({ name, n: i + 1, hint: hints.find((h) => h.name === name) })).reverse()
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <span className="sm-label">{said.length && !compact ? 'What your guesses told you' : 'Your guesses'}</span>
        {slots ? (
          <span className="sm-tnum" style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text-muted)' }}>
            {said.length} of {slots} used
          </span>
        ) : null}
      </div>
      <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label="Your wrong guesses">
        {cards.map(({ name, n, hint }) =>
          compact ? (
            <li key={`${name}-${n}`} className="sm-slide-in flex flex-col gap-1.5" style={{ padding: '9px 12px', borderRadius: 12, border: '1px solid var(--color-line-strong)' }}>
              <span className="flex items-center gap-2">
                <X size={16} strokeWidth={3} aria-hidden style={{ flex: 'none', color: 'var(--color-text-muted)' }} />
                <span className="sm-display min-w-0 flex-1 truncate" style={{ fontSize: 20, lineHeight: 1 }}>
                  Not {name}
                </span>
              </span>
              {hint && (
                <span className="flex flex-wrap gap-x-3 gap-y-1">
                  {cluesOf(hint).map((c) => (
                    <Mark key={c.label} mark={c.mark}>
                      {c.short}
                    </Mark>
                  ))}
                </span>
              )}
            </li>
          ) : (
          <li key={`${name}-${n}`} className="sm-slide-in flex flex-col gap-2" style={{ padding: 12, borderRadius: 16, border: '1px solid var(--color-line-strong)' }}>
            <span className="flex items-center gap-2">
              <X size={18} strokeWidth={3} aria-hidden style={{ flex: 'none', color: 'var(--color-text-muted)' }} />
              <span className="sm-display min-w-0 flex-1" style={{ fontSize: 24, lineHeight: 1 }}>
                Not {name}
              </span>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-muted)' }}>Guess {n}</span>
            </span>
            {hint && (
              <span className="grid grid-cols-3 gap-1.5">
                {cluesOf(hint).map((c) => (
                  <Clue key={c.label} label={c.label} mark={c.mark}>
                    {c.text}
                  </Clue>
                ))}
              </span>
            )}
          </li>
          ),
        )}
        {Array.from({ length: open }, (_, i) => (
          <li
            key={`open-${i}`}
            className="flex items-center"
            style={{ minHeight: 48, padding: '0 14px', borderRadius: 16, border: '2px dashed var(--color-line-strong)', fontSize: 15, fontWeight: 600, color: 'var(--color-text-muted)' }}
          >
            Guess {said.length + i + 1} · not used yet
          </li>
        ))}
      </ul>
    </div>
  )
}

type ClueMark = 'yes' | 'close' | 'no'
const MARK_ICON = { yes: Check, close: Minus, no: X }

/** The three things a wrong name tells you. `text` sits under its label on the full card; `short` stands alone on the phone's. */
function cluesOf(hint: CareerHint): { label: string; mark: ClueMark; text: string; short: string }[] {
  const position =
    hint.position === 'same'
      ? `${POSITIONS[hint.positionCode] ?? 'Same position'} too`
      : hint.position === 'close'
        ? 'Other forward'
        : hint.positionCode === 'D'
          ? 'Not a defenceman'
          : 'Not a forward'
  const teams = hint.teams.join(' · ')
  return [
    { label: 'Position', mark: hint.position === 'same' ? 'yes' : hint.position === 'close' ? 'close' : 'no', text: position, short: position },
    { label: 'Teams', mark: teams ? 'yes' : 'no', text: teams || 'None shared', short: teams || 'No shared team' },
    { label: 'Teammates', mark: hint.teammates ? 'yes' : 'no', text: hint.teammates ? 'Yes' : 'Never', short: hint.teammates ? 'Teammates' : 'Never teammates' },
  ]
}

/** One clue on the phone's one-line guess card: icon and words carry it, weight backs it up. */
function Mark({ mark, children }: { mark: ClueMark; children: React.ReactNode }) {
  const Icon = MARK_ICON[mark]
  return (
    <span className="inline-flex items-center gap-1" style={{ fontSize: 13, lineHeight: 1.3, fontWeight: mark === 'no' ? 600 : 800, color: mark === 'no' ? 'var(--color-text-muted)' : 'var(--color-text)' }}>
      <Icon size={14} strokeWidth={3} aria-hidden style={{ flex: 'none' }} />
      {children}
    </span>
  )
}

/** One fixed cell of a guess card. A match is the flipped surface with a tick; a miss stays sunk with a cross. */
function Clue({ label, mark, children }: { label: string; mark: ClueMark; children: React.ReactNode }) {
  const Icon = MARK_ICON[mark]
  const yes = mark === 'yes'
  return (
    <span
      className="flex min-w-0 flex-col gap-1"
      style={{
        padding: '8px 10px',
        borderRadius: 10,
        background: yes ? 'var(--color-inverse)' : 'var(--color-track)',
        color: yes ? 'var(--color-on-inverse)' : mark === 'close' ? 'var(--color-text)' : 'var(--color-text-muted)',
      }}
    >
      <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: 0.5, textTransform: 'uppercase', color: yes ? 'var(--color-on-inverse-2)' : 'var(--color-text-muted)' }}>{label}</span>
      <span className="flex items-center gap-1.5" style={{ fontSize: 14, fontWeight: mark === 'no' ? 600 : 700, lineHeight: 1.2 }}>
        <Icon size={15} strokeWidth={3} aria-hidden style={{ flex: 'none' }} />
        <span className="min-w-0 break-words">{children}</span>
      </span>
    </span>
  )
}

// ─── Done for today ───────────────────────────────────────────────────────────

function Done({ game, result, isSignedIn, isLoaded, narrow }: { game: Game; result: DailyCareerResult; isSignedIn: boolean; isLoaded: boolean; narrow: boolean }) {
  const [board, setBoard] = useState(false)
  const [copied, setCopied] = useState(false)
  const total = game.seasons.length
  const { answer } = result
  const totals = careerTotals(game.seasons as Question[])
  const wrong = game.said.filter((n) => n)

  // The last guess is typed at the bottom of the window, and the page gets shorter when the answer
  // bar goes: bring the result to the top so today's answer is what you see. Not on a return visit.
  const top = useRef<HTMLDivElement>(null)
  const finishedNow = !game.again
  useEffect(() => {
    if (finishedNow) top.current?.scrollIntoView({ block: 'start' })
  }, [finishedNow])

  async function share() {
    const text = shareText(result, game.shownAtEnd ?? total, total, game.dateKey, `${window.location.origin}/daily/career`)
    try {
      if (navigator.share && /Mobi|Android/i.test(navigator.userAgent)) {
        await navigator.share({ text })
        return
      }
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2500)
    } catch {
      // Share sheet dismissed, or no clipboard access: nothing to do.
    }
  }

  return (
    <div className="flex flex-col gap-5" ref={top} style={{ scrollMarginTop: 16 }}>
      <section className="sm-dc-result sm-slide-in" aria-label="Your result" role="status">
        {result.correct ? (
          <div className="sm-goal-band flex flex-col justify-between gap-4" style={{ padding: 20 }}>
            <span className="flex items-center gap-3.5">
              <span className="sm-stamp flex shrink-0 items-center justify-center rounded-full" style={{ width: 52, height: 52, background: 'var(--color-on-lamp)', color: 'var(--color-lamp)' }}>
                <Check size={30} strokeWidth={3.4} aria-hidden />
              </span>
              <span className="sm-stamp sm-display" style={{ fontSize: 'clamp(56px, 12vw, 80px)', lineHeight: 0.85, letterSpacing: '0.02em' }}>
                GOAL
              </span>
            </span>
            <span className="flex flex-col gap-1.5">
              <span className="sm-display sm-tnum" style={{ fontSize: 'clamp(40px, 9vw, 56px)', lineHeight: 0.85 }}>
                {result.points} PTS
              </span>
              <span style={{ fontSize: 19, fontWeight: 700, lineHeight: 1.3 }}>
                {result.guesses === 1 ? 'First guess' : `Guess ${result.guesses} of ${DAILY_CAREER_MAX_GUESSES}`}
                {game.shownAtEnd ? ` · ${game.shownAtEnd} of ${total} seasons showing` : ''}
              </span>
            </span>
          </div>
        ) : (
          <div className="flex flex-col justify-center gap-3" style={{ padding: 20, borderRadius: 18, border: '2px solid var(--color-line-strong)' }}>
            <span className="sm-post inline-flex">
              <ResultBadge result="missed" size="lg" />
            </span>
            <span style={{ fontSize: 16, lineHeight: 1.4, color: 'var(--color-text-2)' }}>
              Out of guesses. New career tomorrow.
            </span>
          </div>
        )}

        <div className="sm-nameplate flex flex-col justify-center gap-1.5" style={{ padding: '20px 24px' }}>
          <span className="sm-label" style={{ color: 'var(--color-on-inverse-2)' }}>{result.correct ? 'You got it' : 'It was'}</span>
          <span className="sm-display sm-name-in" style={{ fontSize: 'clamp(48px, 11vw, 112px)', lineHeight: 0.85 }}>
            {answer.firstName} {answer.lastName}
          </span>
          <span style={{ fontSize: 17, fontWeight: 600, lineHeight: 1.4, color: 'var(--color-on-inverse-2)' }}>
            {[POSITIONS[answer.position] ?? answer.position, answer.teams.join(', ')].filter(Boolean).join(' · ')}
          </span>
        </div>
      </section>

      <div className="sm-dc-done">
        <div data-area="side" className="flex min-w-0 flex-col gap-4">
          <Hints said={wrong} hints={game.hints} compact={narrow} />

          <button type="button" className="sm-btn sm-btn--inverse sm-btn--block" onClick={share}>
            <Share2 size={22} strokeWidth={2.4} aria-hidden />
            <span aria-live="polite">{copied ? 'Copied' : 'Share result'}</span>
          </button>

          <NextPuck />

          {board ? (
            <LeaderboardPanel />
          ) : (
            <button type="button" className="sm-btn sm-btn--secondary sm-btn--block" onClick={() => setBoard(true)}>
              See today’s leaderboard
            </button>
          )}

          {isLoaded && !isSignedIn && (
            <div className="flex flex-wrap items-center justify-between gap-3" style={{ padding: '14px 16px', borderRadius: 14, border: '1px dashed var(--color-line-strong)', fontSize: 14, lineHeight: 1.45, color: 'var(--color-text-2)' }}>
              <span style={{ flex: '1 1 200px' }}>Playing as a guest. Your result is kept on this device. Sign in to get a rank.</span>
              <SignInButton mode="modal">
                <button type="button" className="sm-btn sm-btn--secondary" style={{ height: 44 }}>
                  Sign in
                </button>
              </SignInButton>
            </div>
          )}

          {game.again && (
            <span style={{ fontSize: 14, color: 'var(--color-text-muted)' }}>Played on this device today</span>
          )}
        </div>

        <div data-area="table" className="min-w-0">
          <CareerTable
            seasons={game.seasons}
            shown={total}
            showYears
            showTeam={false}
            size="phone"
            fold={total + 1}
            seasonCol={SEASON_COL}
            footer={
              <div className="grid items-center sm-tnum" style={{ gridTemplateColumns: careerCols(SEASON_COL, false), padding: '0 12px', height: 40, fontSize: 16, fontWeight: 800 }}>
                <span>Career</span>
                <span style={{ textAlign: 'right' }}>{totals.gamesPlayed}</span>
                <span style={{ textAlign: 'right' }}>{totals.goals}</span>
                <span style={{ textAlign: 'right' }}>{totals.assists}</span>
                <span style={{ textAlign: 'right', color: 'var(--color-lamp-text)' }}>{totals.points}</span>
                <span style={{ textAlign: 'right' }}>{totals.penaltyMinutes}</span>
              </div>
            }
          />
        </div>
      </div>
    </div>
  )
}

// ─── Leaderboard ──────────────────────────────────────────────────────────────

const PERIODS: { id: LeaderboardPeriod; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
  { id: 'ytd', label: 'YTD' },
  { id: 'all', label: 'All' },
]

function LeaderboardPanel() {
  const [period, setPeriod] = useState<LeaderboardPeriod>('today')
  const [entries, setEntries] = useState<CareerLeaderboardEntry[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    setEntries([])
    getDailyCareerLeaderboard(period)
      .then(setEntries)
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [period])

  return (
    <section className="flex flex-col gap-3" aria-label="Leaderboard">
      <h2 className="phone-title m-0 uppercase">Leaderboard</h2>
      <Tabs tabs={PERIODS} value={period} onChange={setPeriod} label="Leaderboard period" />
      {loading ? (
        <span role="status" style={{ fontSize: 15, color: 'var(--color-text-muted)' }}>Loading</span>
      ) : entries.length === 0 ? (
        <span style={{ fontSize: 15, color: 'var(--color-text-muted)' }}>No entries yet</span>
      ) : (
        <ol className="m-0 flex list-none flex-col p-0" role="tabpanel">
          {entries.map((entry, i) => (
            <li
              key={entry.userId}
              className="flex items-center gap-3"
              style={{ height: 50, padding: '0 12px', borderBottom: '1px solid var(--color-line)', background: i === 0 ? 'var(--color-panel)' : 'transparent', borderRadius: i === 0 ? 10 : undefined }}
            >
              <span className="sm-tnum shrink-0" style={{ width: 32, fontWeight: 800, color: i === 0 ? 'var(--color-lamp-text)' : 'var(--color-text-muted)' }}>
                {i + 1}
              </span>
              <span className="min-w-0 flex-1 truncate" style={{ fontSize: 16, fontWeight: 600 }}>
                {entry.displayName}
              </span>
              <span className="sm-tnum shrink-0" style={{ fontSize: 16, fontWeight: 800 }}>
                {entry.points} pts
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
