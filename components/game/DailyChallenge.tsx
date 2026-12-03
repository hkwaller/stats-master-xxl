'use client'

import { nativeFeedback } from '@/lib/native'
import { useEffect, useState } from 'react'
import { SignInButton, useUser } from '@clerk/nextjs'
import { Check, X } from 'lucide-react'
import { AnswerButton, StatLine, StatStrip } from '@/components/ice/game'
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
import type { Question } from '@/types/game'

type StoredAnswer = { result: 'correct' | 'incorrect'; questionId: string }

type Phase =
  | { name: 'loading' }
  | { name: 'error' }
  | { name: 'playing'; question: Question }
  | { name: 'answered'; result: 'correct' | 'incorrect'; question: Question }
  | { name: 'already_answered'; result: 'correct' | 'incorrect'; question: Question }

/** UTC date string, e.g. "2026-04-06". Computed locally - no server round-trip needed. */
function getTodayDateString(): string {
  return new Date().toISOString().slice(0, 10)
}

function getLocalAnswer(today: string): StoredAnswer | null {
  try {
    const raw = localStorage.getItem(`daily-challenge-${today}`)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function setLocalAnswer(today: string, answer: StoredAnswer) {
  try {
    localStorage.setItem(`daily-challenge-${today}`, JSON.stringify(answer))
  } catch {
    // ignore
  }
}

/**
 * `compact` is the phone layout (solo page). `card` is the landing page's side card:
 * the strip and the answers two by two. `hero` is the season at shared-screen size,
 * answers two by two, and the result beside the numbers.
 */
export function DailyChallenge({ size = 'compact' }: { size?: 'compact' | 'card' | 'hero' }) {
  const hero = size === 'hero'
  const card = size === 'card'
  const { isLoaded, isSignedIn } = useUser()
  const [phase, setPhase] = useState<Phase>({ name: 'loading' })
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    if (!isLoaded) return

    async function load() {
      const today = getTodayDateString()
      const local = getLocalAnswer(today)

      try {
        // The question is identical for everyone all day (and cached server-side),
        // so fetch it once. When signed in and not already answered locally, fetch
        // the saved score in parallel rather than in a second round-trip.
        const [q, record] = await Promise.all([
          getDailyChallenge(),
          !local && isSignedIn ? getMyDailyChallengeScore() : Promise.resolve(null),
        ])
        if (!q) throw new Error('Daily challenge unavailable')

        if (local) {
          setPhase({ name: 'already_answered', result: local.result, question: q })
          return
        }

        if (record) {
          const result = record.is_correct ? 'correct' : 'incorrect'
          setLocalAnswer(today, { result, questionId: record.question_id })
          setPhase({ name: 'already_answered', result, question: q })
          return
        }

        setPhase({ name: 'playing', question: q })
      } catch (err) {
        console.error(err)
        setPhase({ name: 'error' })
      }
    }

    load()
  }, [isLoaded, isSignedIn, retryCount])

  // Re-check Supabase when user signs in mid-session
  useEffect(() => {
    if (!isLoaded || !isSignedIn) return
    if (phase.name !== 'playing') return

    async function checkAfterSignIn() {
      const today = getTodayDateString()
      const record = await getMyDailyChallengeScore()
      if (record && phase.name === 'playing') {
        const result = record.is_correct ? 'correct' : 'incorrect'
        setLocalAnswer(today, { result, questionId: record.question_id })
        setPhase({
          name: 'already_answered',
          result,
          question: (phase as { name: 'playing'; question: Question }).question,
        })
      }
    }

    checkAfterSignIn()
  }, [isSignedIn]) // eslint-disable-line react-hooks/exhaustive-deps

  async function handleGuess(choice: string) {
    if (phase.name !== 'playing') return
    const { question } = phase
    const today = getTodayDateString()

    const isCorrect =
      choice.toLowerCase() === `${question.firstName} ${question.lastName}`.toLowerCase()
    const result = isCorrect ? 'correct' : 'incorrect'

    setLocalAnswer(today, { result, questionId: String(question.id) })

    if (isSignedIn) {
      saveDailyChallengeScore({
        questionId: String(question.id),
        isCorrect,
      }).catch(console.error)
    }

    void nativeFeedback(isCorrect ? 'correct' : 'wrong')
    setPhase({ name: 'answered', result, question })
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
        <span className="sm-dots-wait" aria-hidden="true"><i /><i /><i /></span>
        Loading today’s skater
      </div>
    )
  }

  if (phase.name === 'already_answered' || phase.name === 'answered') {
    return (
      <Done
        result={phase.result}
        question={phase.question}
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
 * Done for today. GOAL is the lamp card with a tick; SAVED an outline with a
 * cross. The answer is always spelled out, so nothing depends on colour.
 */
function Done({
  result,
  question,
  again,
  isSignedIn,
  isLoaded,
  hero = false,
}: {
  result: 'correct' | 'incorrect'
  question: Question
  again: boolean
  isSignedIn: boolean
  isLoaded: boolean
  hero?: boolean
}) {
  const goal = result === 'correct'
  const [board, setBoard] = useState(false)
  return (
    <div className={hero ? 'grid items-start gap-5 md:grid-cols-[1fr_1fr]' : 'flex flex-col gap-4'}>
      <section
        className="flex flex-col gap-2 sm-slide-in"
        aria-label="Your result"
        role="status"
        style={{
          padding: 22,
          borderRadius: 20,
          background: goal ? 'var(--color-lamp)' : 'transparent',
          color: goal ? 'var(--color-on-lamp)' : 'var(--color-text)',
          border: goal ? '2px solid var(--color-lamp)' : '2px solid var(--color-text-faint)',
        }}
      >
        <span className="flex items-center gap-2.5">
          {goal ? <Check size={hero ? 64 : 44} strokeWidth={3} aria-hidden /> : <X size={44} strokeWidth={3} aria-hidden style={{ color: 'var(--color-text-2)' }} />}
          <span className="sm-display" style={{ fontSize: hero ? 104 : 56, lineHeight: 0.9 }}>
            {goal ? 'GOAL' : 'SAVED'}
          </span>
        </span>
        <span className={hero ? 'sm-display' : ''} style={hero ? { fontSize: 48, lineHeight: 0.95, marginTop: 8 } : { fontSize: 18, fontWeight: 700 }}>
          {question.firstName} {question.lastName}
          {hero ? '' : ` · ${question.season.replace('-', '–')}`}
        </span>
        <span style={{ fontSize: 15 }}>
          {question.season.replace('-', '–')} · {question.teamNames}
          {again ? ' · you played today' : ''}
        </span>
      </section>

      <div className="flex flex-col gap-4">
      <StatStrip stats={question} size={hero ? 'lg' : 'md'} />
      <NextPuck />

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
