'use client'

import { useEffect, useRef, useState } from 'react'
import { SignInButton, useUser } from '@clerk/nextjs'
import { Check, Lock, Minus, Share2, X } from 'lucide-react'
import { PuckLoader, ResultBadge } from '@/components/ice/game'
import { CareerTable, WorthBands } from '@/components/ice/career'
import { NextPuck, Tabs } from '@/components/ice/solo'
import { PlayerNameInput } from '@/components/game/PlayerNameInput'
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

const POSITION: Record<string, string> = { C: 'Centre', L: 'Left wing', R: 'Right wing', D: 'Defence' }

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
    return <Done game={game} result={game.result} isSignedIn={!!isSignedIn} isLoaded={isLoaded} />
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

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-end justify-between gap-4">
        <div className="flex flex-col">
          <span style={{ fontSize: 14, color: 'var(--color-text-muted)' }}>A right answer now is worth</span>
          <span className="sm-display sm-tnum" style={{ fontSize: 64, lineHeight: 0.95 }} role="status" aria-label={`${worth} points`}>
            {worth}
          </span>
        </div>
        <div className="flex flex-col items-end gap-1" style={{ fontSize: 14, color: 'var(--color-text-2)' }}>
          <span className="sm-tnum">
            Season {shown} of {total}
          </span>
          <span>
            {left} {left === 1 ? 'guess' : 'guesses'} left
          </span>
        </div>
      </div>
      <WorthBands shown={shown} total={total} size="phone" />

      <CareerTable seasons={game.seasons} shown={shown} showYears showTeam={false} size="phone" fold={10} seasonCol={SEASON_COL} />

      {shown >= total && (
        <p className="m-0" style={{ fontSize: 14, color: 'var(--color-text-muted)' }}>
          That’s the whole career. The right name still pays {CAREER_SCORE_TIERS.tier4}.
        </p>
      )}

      {boxMs > 0 ? (
        <div className="flex items-center gap-3" role="status" style={{ padding: 16, borderRadius: 14, background: 'var(--color-panel)' }}>
          <Lock size={22} strokeWidth={2.6} aria-hidden />
          <span className="flex flex-col" style={{ fontSize: 15, lineHeight: 1.4 }}>
            <span style={{ fontWeight: 700 }}>
              In the box · <span className="sm-tnum">0:{String(boxSeconds).padStart(2, '0')}</span>
            </span>
            <span style={{ color: 'var(--color-text-muted)' }}>
              {lastSaid ? `${lastSaid} wasn’t it. ` : ''}{shown < total ? 'The seasons keep coming.' : 'Back on the ice in a moment.'}
            </span>
          </span>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <span className="phone-title uppercase">Who is it?</span>
          <PlayerNameInput value={name} setValue={setName} onSubmit={guess} disabled={pending} submitLabel={pending ? 'Checking' : 'Lock in'} />
        </div>
      )}
      {note && (
        <p role="alert" className="m-0" style={{ fontSize: 14, color: 'var(--color-text-2)' }}>
          {note}
        </p>
      )}
      <Hints said={game.said} hints={game.hints} />
    </div>
  )
}

// ─── What the wrong guesses told you ──────────────────────────────────────────

const POSITION_SHORT: Record<string, string> = { C: 'centre', L: 'left wing', R: 'right wing', D: 'defence' }

/** One row per wrong name: position, clubs in common, teammates. Icon and words, never colour alone. */
function Hints({ said, hints }: { said: string[]; hints: CareerHint[] }) {
  if (!said.length) return null
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label="Your wrong guesses">
      {said.map((name, i) => {
        const hint = hints.find((h) => h.name === name)
        return (
          <li key={`${name}-${i}`} className="flex flex-col gap-1.5" style={{ padding: '10px 12px', borderRadius: 12, background: 'var(--color-panel)' }}>
            <span className="flex items-center gap-1.5" style={{ fontSize: 15, fontWeight: 700 }}>
              <X size={14} strokeWidth={3} aria-hidden />
              Not {name}
            </span>
            {hint && (
              <span className="flex flex-wrap gap-x-4 gap-y-1" style={{ fontSize: 14, color: 'var(--color-text-2)' }}>
                <Clue mark={hint.position === 'same' ? 'yes' : hint.position === 'close' ? 'close' : 'no'}>
                  {hint.position === 'same'
                    ? `Also a ${POSITION_SHORT[hint.positionCode] ?? 'skater at that position'}`
                    : hint.position === 'close'
                      ? 'A forward too, another position'
                      : hint.positionCode === 'D'
                        ? 'Not a defenceman'
                        : 'Not a forward'}
                </Clue>
                <Clue mark={hint.teams.length ? 'yes' : 'no'}>
                  {hint.teams.length ? `Both played for ${hint.teams.join(', ')}` : 'No team in common'}
                </Clue>
                <Clue mark={hint.teammates ? 'yes' : 'no'}>{hint.teammates ? 'They were teammates' : 'Never teammates'}</Clue>
              </span>
            )}
          </li>
        )
      })}
    </ul>
  )
}

function Clue({ mark, children }: { mark: 'yes' | 'close' | 'no'; children: React.ReactNode }) {
  const Icon = mark === 'yes' ? Check : mark === 'close' ? Minus : X
  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon size={14} strokeWidth={3} aria-hidden style={{ color: mark === 'yes' ? 'var(--color-lamp-text)' : 'var(--color-text-muted)' }} />
      {children}
    </span>
  )
}

// ─── Done for today ───────────────────────────────────────────────────────────

function Done({ game, result, isSignedIn, isLoaded }: { game: Game; result: DailyCareerResult; isSignedIn: boolean; isLoaded: boolean }) {
  const [board, setBoard] = useState(false)
  const [copied, setCopied] = useState(false)
  const total = game.seasons.length
  const { answer } = result
  const totals = careerTotals(game.seasons as Question[])
  const wrong = game.said.filter((n) => n)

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
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-3.5 sm-slide-in" aria-label="Your result" role="status">
        {result.correct ? (
          <div className="sm-goal-band flex items-center gap-3.5" style={{ padding: '14px 18px' }}>
            <span className="sm-stamp flex shrink-0 items-center justify-center rounded-full" style={{ width: 52, height: 52, background: 'var(--color-on-lamp)', color: 'var(--color-lamp)' }}>
              <Check size={30} strokeWidth={3.4} aria-hidden />
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="sm-stamp sm-display" style={{ fontSize: 'clamp(36px, 10.5vw, 56px)', lineHeight: 0.85, whiteSpace: 'nowrap' }}>
                GOAL · {result.points}
              </span>
              <span style={{ fontSize: 15, fontWeight: 600 }}>
                {result.guesses === 1 ? 'First guess' : `Guess ${result.guesses} of ${DAILY_CAREER_MAX_GUESSES}`}
                {game.shownAtEnd ? ` · ${game.shownAtEnd} of ${total} seasons showing` : ''}
              </span>
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5">
            <span className="sm-post inline-flex">
              <ResultBadge result="missed" size="lg" />
            </span>
            <span style={{ fontSize: 15, lineHeight: 1.3, color: 'var(--color-text-muted)' }}>
              Out of guesses. New career tomorrow.
            </span>
          </div>
        )}

        <div className="sm-nameplate">
          <div className="flex flex-col gap-1" style={{ padding: '16px 18px 12px' }}>
            <span className="sm-label" style={{ color: 'var(--color-on-inverse-2)' }}>{result.correct ? 'You got it' : 'It was'}</span>
            <span className="sm-display sm-name-in" style={{ fontSize: 'clamp(34px, 9vw, 44px)', lineHeight: 0.92 }}>
              {answer.firstName} {answer.lastName}
            </span>
            <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--color-on-inverse-2)' }}>
              {[POSITION[answer.position] ?? answer.position, answer.teams.join(', ')].filter(Boolean).join(' · ')}
            </span>
          </div>
        </div>

        {game.again && (
          <span style={{ fontSize: 14, color: 'var(--color-text-muted)' }}>Played on this phone today</span>
        )}
      </section>

      <Hints said={wrong} hints={game.hints} />

      <CareerTable
        seasons={game.seasons}
        shown={total}
        showYears
        showTeam={false}
        size="phone"
        fold={40}
        seasonCol={SEASON_COL}
        footer={
          <div className="grid items-center sm-tnum" style={{ gridTemplateColumns: `${SEASON_COL} 1fr 1fr 1fr 1fr 1.2fr`, padding: '0 12px', height: 40, fontSize: 16, fontWeight: 800 }}>
            <span>Career</span>
            <span style={{ textAlign: 'right' }}>{totals.gamesPlayed}</span>
            <span style={{ textAlign: 'right' }}>{totals.goals}</span>
            <span style={{ textAlign: 'right' }}>{totals.assists}</span>
            <span style={{ textAlign: 'right', color: 'var(--color-lamp-text)' }}>{totals.points}</span>
            <span style={{ textAlign: 'right' }}>{totals.penaltyMinutes}</span>
          </div>
        }
      />

      <button type="button" className="sm-btn sm-btn--secondary" style={{ alignSelf: 'flex-start', height: 44 }} onClick={share}>
        <Share2 size={18} strokeWidth={2.4} aria-hidden />
        <span aria-live="polite">{copied ? 'Copied' : 'Share result'}</span>
      </button>

      <NextPuck inline />

      {isLoaded && !isSignedIn && (
        <div className="flex flex-col gap-2" style={{ padding: 14, borderRadius: 14, background: 'var(--color-panel)', fontSize: 14, lineHeight: 1.45, color: 'var(--color-text-2)' }}>
          <span>Playing as a guest? Your result still counts on this phone. Sign in to get a rank on the leaderboard.</span>
          <SignInButton mode="modal">
            <button type="button" className="sm-btn sm-btn--secondary" style={{ alignSelf: 'flex-start', height: 44 }}>
              Sign in
            </button>
          </SignInButton>
        </div>
      )}

      {board ? (
        <LeaderboardPanel />
      ) : (
        <button type="button" className="sm-textbtn" style={{ minHeight: 44, fontSize: 16 }} onClick={() => setBoard(true)}>
          See today’s leaderboard
        </button>
      )}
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
