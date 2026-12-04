'use client'

import { useEffect, useState } from 'react'
import { SignInButton, useUser } from '@clerk/nextjs'
import { Check, X } from 'lucide-react'
import { AnswerButton, PuckLoader, ResultBadge, StatLine, StatStrip } from '@/components/ice/game'
import { ChoiceList } from '@/components/ice/phone'
import { TIER_INFO } from '@/components/ice/controls'
import { NextPuck, Tabs } from '@/components/ice/solo'
import { getDailyChallenge } from '@/app/actions/game-actions'
import {
  getMyDailyChallengeScore,
  saveDailyChallengeScore,
  getDailyLeaderboard,
  type LeaderboardEntry,
  type LeaderboardPeriod,
} from '@/app/actions/daily-challenge-actions'
import { answerFor, answerFromRecord, readDailyAnswer, writeDailyAnswer, type StoredAnswer } from '@/lib/daily-answer'
import type { Question } from '@/types/game'

type Phase =
  | { name: 'loading' }
  | { name: 'error' }
  | { name: 'playing'; question: Question }
  | { name: 'answered'; result: 'correct' | 'incorrect'; question: Question; said?: string }
  | { name: 'already_answered'; result: 'correct' | 'incorrect'; question: Question; said?: string }

/** UTC date string, e.g. "2026-04-06". Computed locally - no server round-trip needed. */
function getTodayDateString(): string {
  return new Date().toISOString().slice(0, 10)
}

/**
 * `compact` is the phone layout (solo page). `card` is the landing page's side card:
 * the strip and the answers two by two. `hero` is the season at shared-screen size,
 * answers two by two, and the result beside the numbers.
 */
export function DailyChallenge({ size = 'compact' }: { size?: 'compact' | 'card' | 'hero' }) {
  const hero = size === 'hero'
  const card = size === 'card'
  const { isLoaded, isSignedIn, user } = useUser()
  const userId = isSignedIn ? user?.id : undefined
  const [phase, setPhase] = useState<Phase>({ name: 'loading' })
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    if (!isLoaded) return
    // A newer load (sign-in, sign-out, retry) replaces this one.
    let current = true

    async function load() {
      const today = getTodayDateString()
      const local = answerFor(readDailyAnswer(localStorage, today), userId)

      let q: Question | null
      let record: Awaited<ReturnType<typeof getMyDailyChallengeScore>> = null
      try {
        // The question is identical for everyone all day (and cached server-side),
        // so fetch it once. When signed in and not already answered locally, fetch
        // the saved score in parallel rather than in a second round-trip.
        ;[q, record] = await Promise.all([
          getDailyChallenge(),
          !local && userId ? getMyDailyChallengeScore() : Promise.resolve(null),
        ])
        if (!q) throw new Error('Daily challenge unavailable')
      } catch (err) {
        console.error(err)
        if (current) setPhase({ name: 'error' })
        return
      }
      if (!current) return
      const question = q

      if (local) {
        setPhase({ name: 'already_answered', result: local.result, question, said: local.said })
        // Answered as a guest and then signed in (or an earlier save failed): put this
        // device's answer on the account so it counts on the leaderboard. If the account
        // already has an answer for today, that one comes back and wins.
        if (userId && !local.synced && local.questionId === String(question.id)) {
          try {
            const saved = await saveDailyChallengeScore({
              questionId: local.questionId,
              isCorrect: local.result === 'correct',
            })
            if (!saved.ok || !current) return
            const answer = answerFromRecord(saved.record, userId, local)
            writeDailyAnswer(localStorage, today, answer)
            setPhase({ name: 'already_answered', result: answer.result, question, said: answer.said })
          } catch (err) {
            // Still on the device; tried again next visit.
            console.error(err)
          }
        }
        return
      }

      if (record && userId) {
        const answer = answerFromRecord(record, userId)
        writeDailyAnswer(localStorage, today, answer)
        setPhase({ name: 'already_answered', result: answer.result, question })
        return
      }

      // Don't put the question back if it was answered while this was loading.
      setPhase((p) => (p.name === 'loading' || p.name === 'playing' ? { name: 'playing', question } : p))
    }

    load()
    return () => {
      current = false
    }
  }, [isLoaded, userId, retryCount])

  async function handleGuess(choice: string) {
    if (phase.name !== 'playing') return
    const { question } = phase
    const today = getTodayDateString()

    const isCorrect =
      choice.toLowerCase() === `${question.firstName} ${question.lastName}`.toLowerCase()
    const result = isCorrect ? 'correct' : 'incorrect'

    const answer: StoredAnswer = {
      result,
      questionId: String(question.id),
      said: isCorrect ? undefined : choice,
      owner: userId,
    }
    writeDailyAnswer(localStorage, today, answer)

    // Guests keep the answer on this device; it is saved when they sign in.
    if (userId) {
      saveDailyChallengeScore({ questionId: answer.questionId, isCorrect })
        .then((saved) => {
          if (saved.ok) writeDailyAnswer(localStorage, today, answerFromRecord(saved.record, userId, answer))
        })
        .catch(console.error)
    }

    setPhase({ name: 'answered', result, question, said: answer.said })
  }

  if (phase.name === 'error') {
    return (
      <div className="flex flex-col items-start gap-4" style={{ padding: 20, borderRadius: 16, background: 'var(--color-panel)' }}>
        <p role="status" className="m-0" style={{ fontSize: 16, lineHeight: 1.5 }}>
          The daily challenge is unavailable. Check your connection and try again.
        </p>
        <button type="button" className="sm-btn sm-btn--primary" onClick={() => { setPhase({ name: 'loading' }); setRetryCount((value) => value + 1) }}>
          Try again
        </button>
      </div>
    )
  }

  if (phase.name === 'loading') {
    return (
      <div className={`flex ${hero ? 'min-h-[420px]' : card ? 'min-h-[260px]' : 'min-h-[320px]'} items-center justify-center gap-3`} role="status" style={{ fontSize: 16, color: 'var(--color-text-muted)' }}>
        <PuckLoader size={64} />
        Loading today’s skater
      </div>
    )
  }

  if (phase.name === 'already_answered' || phase.name === 'answered') {
    return (
      <Done
        result={phase.result}
        question={phase.question}
        said={phase.said}
        again={phase.name === 'already_answered'}
        isSignedIn={!!isSignedIn}
        isLoaded={isLoaded}
        hero={hero}
      />
    )
  }

  const { question } = phase
  if (card) {
    const letters = ['A', 'B', 'C', 'D']
    return (
      <div className="flex flex-col gap-3.5">
        <ChallengeLine question={question} />
        <StatStrip stats={question} />
        <div className="grid gap-2.5 sm:grid-cols-2" role="group" aria-label="Answers">
          {(question.choices ?? []).map((c, i) => (
            <AnswerButton key={c} letter={letters[i] ?? '?'} name={c} onClick={() => handleGuess(c)} />
          ))}
        </div>
        <p className="m-0" style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
          One shot. No changes after you pick.
        </p>
      </div>
    )
  }
  if (hero) {
    const letters = ['A', 'B', 'C', 'D']
    return (
      <div className="flex flex-col gap-5">
        <ChallengeLine question={question} />
        <div className="hidden md:block">
          <StatLine stats={question} compact />
        </div>
        <div className="md:hidden">
          <StatStrip stats={question} />
        </div>
        <div className="grid gap-3 md:grid-cols-2" role="group" aria-label="Answers">
          {(question.choices ?? []).map((c, i) => (
            <AnswerButton key={c} letter={letters[i] ?? '?'} name={c} onClick={() => handleGuess(c)} />
          ))}
        </div>
        <p className="m-0" style={{ fontSize: 14, color: 'var(--color-text-muted)' }}>
          One shot. No changes after you pick.
        </p>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-4">
      <ChallengeLine question={question} />
      <StatStrip stats={question} />
      <span className="phone-title uppercase">Who is it?</span>
      <ChoiceList choices={question.choices ?? []} onPick={handleGuess} />
      <p className="m-0 text-center" style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
        One shot. No changes after you pick.
      </p>
    </div>
  )
}

// ─── Sub-components ───────────────────────────────────────────────────────────

/** Season and tier of today's card. */
function ChallengeLine({ question }: { question: Question }) {
  const tier = TIER_INFO[question.difficulty]
  return (
    <div className="flex items-center justify-between gap-3" style={{ fontSize: 15, color: 'var(--color-text-2)' }}>
      <span>
        {question.season.replace('-', '–')} · Regular season
      </span>
      <span style={{ padding: '4px 10px', borderRadius: 999, background: 'var(--color-panel)', fontSize: 13, fontWeight: 700 }}>
        {tier?.name ?? question.difficulty}
      </span>
    </div>
  )
}

/**
 * Done for today. GOAL is the lamp badge with a tick; MISSED an outline with a
 * cross. The answer is always spelled out, so nothing depends on colour.
 */
function Done({
  result,
  question,
  said,
  again,
  isSignedIn,
  isLoaded,
  hero = false,
}: {
  result: 'correct' | 'incorrect'
  question: Question
  /** Your wrong answer, when this phone remembers it. */
  said?: string
  again: boolean
  isSignedIn: boolean
  isLoaded: boolean
  hero?: boolean
}) {
  const goal = result === 'correct'
  const [board, setBoard] = useState(false)
  return (
    <div className={hero ? 'grid items-start gap-6 md:grid-cols-[1fr_1fr]' : 'flex flex-col gap-4'}>
      {/* One weight per level: a small result chip, the answer as a light nameplate with the
          season's numbers attached, then quieter lines for the guess and the countdown. */}
      <section className="flex flex-col gap-3.5 sm-slide-in" aria-label="Your result" role="status">
        {goal ? (
          // GOAL lights the lamp: a full red band that flashes, white tick and word.
          <div className="sm-goal-band flex items-center gap-3.5" style={{ padding: hero ? '18px 22px' : '14px 18px' }}>
            <span className="sm-stamp flex shrink-0 items-center justify-center rounded-full" style={{ width: hero ? 64 : 52, height: hero ? 64 : 52, background: 'var(--color-on-lamp)', color: 'var(--color-lamp)' }}>
              <Check size={hero ? 38 : 30} strokeWidth={3.4} aria-hidden />
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="sm-stamp sm-display" style={{ fontSize: hero ? 72 : 56, lineHeight: 0.85 }}>GOAL</span>
              <span style={{ fontSize: 15, fontWeight: 600 }}>Top shelf. Same time tomorrow.</span>
            </span>
          </div>
        ) : (
          // MISSED stays quiet: an outline badge and a plain line, nothing lit.
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5">
            <span className="sm-post inline-flex">
              <ResultBadge result="missed" size="lg" />
            </span>
            <span style={{ fontSize: 15, lineHeight: 1.3, color: 'var(--color-text-muted)' }}>
              {said ? 'Wide of the net.' : 'Not today.'} New skater tomorrow.
            </span>
          </div>
        )}

        <div className="sm-nameplate">
          <div className="flex flex-col gap-1" style={{ padding: hero ? '22px 24px 16px' : '16px 18px 12px' }}>
            <span className="sm-label" style={{ color: 'var(--color-on-inverse-2)' }}>{goal ? 'You got it' : 'It was'}</span>
            <span className="sm-display sm-name-in" style={{ fontSize: hero ? 64 : 'clamp(34px, 9vw, 44px)', lineHeight: 0.92 }}>
              {question.firstName} {question.lastName}
            </span>
            <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--color-on-inverse-2)' }}>
              {question.season.replace('-', '–')} · {question.teamNames}
            </span>
          </div>
          {!hero && <StatStrip stats={question} />}
        </div>

        {(said || again) && (
          <span className="flex items-center gap-1.5" style={{ fontSize: 14, color: 'var(--color-text-muted)' }}>
            {said && <X size={14} strokeWidth={3} aria-hidden />}
            {[said ? `You said ${said}` : '', again ? 'played on this phone today' : ''].filter(Boolean).join(' · ')}
          </span>
        )}
      </section>

      <div className="flex flex-col gap-4">
      {hero && <StatStrip stats={question} size="lg" />}
      <NextPuck inline={!hero} />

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
  const [entries, setEntries] = useState<LeaderboardEntry[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    setEntries([])
    getDailyLeaderboard(period)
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
              style={{
                height: 50,
                padding: '0 12px',
                borderBottom: '1px solid var(--color-line)',
                background: i === 0 ? 'var(--color-panel)' : 'transparent',
                borderRadius: i === 0 ? 10 : undefined,
              }}
            >
              <span className="sm-tnum shrink-0" style={{ width: 32, fontWeight: 800, color: i === 0 ? 'var(--color-lamp-text)' : 'var(--color-text-muted)' }}>
                {i + 1}
              </span>
              <span className="min-w-0 flex-1 truncate" style={{ fontSize: 16, fontWeight: 600 }}>
                {entry.displayName}
              </span>
              <span className="sm-tnum shrink-0" style={{ fontSize: 16, fontWeight: 800 }}>
                {period === 'today' && entry.answeredAt
                  ? new Date(entry.answeredAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', timeZone: 'UTC', timeZoneName: 'short' })
                  : `${entry.correctCount} correct`}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
