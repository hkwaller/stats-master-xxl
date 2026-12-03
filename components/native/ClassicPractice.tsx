'use client'

import { useEffect, useRef, useState } from 'react'
import { ChevronLeft } from 'lucide-react'
import type { HintType, Question } from '@/types/game'
import { SCORE_SPEED_MAX, SCORE_SPEED_WINDOW_MS } from '@/types/game'
import poolData from '@/native/offline/questions.json'
import { generateChoices } from '@/lib/data/choices'
import { calcScore, isCorrectAnswer } from '@/lib/game/classic'
import { useGameCompletion } from '@/hooks/useGameCompletion'
import { nativeFeedback } from '@/lib/native'
import { StatStrip } from '@/components/ice/game'
import { ChoiceList, PhoneHints } from '@/components/ice/phone'
import { TIER_INFO } from '@/components/ice/controls'
import { ShotTracker, SpeedBar, StreakPill, type ShotState } from '@/components/ice/solo'

const pool = poolData as Question[]
const ROUND_COUNT = 10
const LETTERS = ['A', 'B', 'C', 'D']
const BEST_KEY = 'nhl-stats-master:practice-best'
// Each hint type is free once per game; every later use of that type costs 10 more than the last.
// Taken off that shot's points, never below 0.
const HINT_STEP = 10
const POSITIONS: Record<string, string> = { C: 'Center', L: 'Left wing', LW: 'Left wing', R: 'Right wing', RW: 'Right wing', D: 'Defense', G: 'Goalie' }
const HINTS: { type: HintType; label: string; value: (q: Question) => string }[] = [
  { type: 'era', label: 'Era', value: q => q.era },
  { type: 'team', label: 'Team', value: q => q.teamNames },
  { type: 'position', label: 'Position', value: q => POSITIONS[q.positionCode] ?? q.positionCode },
]

type Round = { question: Question; choices: string[]; started: number }
type Shot = { goal: boolean; points: number; hintCost: number }

function newRound(used: Set<string>): Round {
  const available = pool.filter(q => !used.has(q.id))
  const question = available[Math.floor(Math.random() * available.length)]
  used.add(question.id)
  return { question, choices: generateChoices(question, pool), started: Date.now() }
}
type HintUse = { type: HintType; cost: number }
type HintCounts = Record<HintType, number>
const NO_HINTS: HintCounts = { era: 0, team: 0, position: 0 }
function hintTotal(uses: HintUse[]) {
  return uses.reduce((sum, use) => sum + use.cost, 0)
}
function readBest() {
  try { return Number(localStorage.getItem(BEST_KEY)) || 0 } catch { return 0 }
}
function saveBest(score: number) {
  try { localStorage.setItem(BEST_KEY, String(score)) } catch { /* Private mode keeps no record. */ }
}
function reducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
function streakOf(shots: Shot[]) {
  let run = 0
  for (let i = shots.length - 1; i >= 0 && shots[i].goal; i--) run++
  return run
}
function bestStreak(shots: Shot[]) {
  let best = 0, run = 0
  for (const shot of shots) { run = shot.goal ? run + 1 : 0; best = Math.max(best, run) }
  return best
}
// Broadcast calls for consecutive goals. Three in a row is the one that matters.
function goalCall(streak: number) {
  if (streak === 3) return 'Hat trick'
  if (streak > 3) return `${streak} straight`
  return 'Goal'
}

function shotStates(shots: Shot[], current?: number): ShotState[] {
  return Array.from({ length: ROUND_COUNT }, (_, i) => (shots[i] ? (shots[i].goal ? 'goal' : 'miss') : i === current ? 'current' : 'open'))
}

/** The speed bonus drains in real time, so the clock is the thing you are playing against. */
function SpeedBonus({ started, stopped }: { started: number; stopped: number | null }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (stopped !== null) return
    const id = window.setInterval(() => setNow(Date.now()), 200)
    return () => window.clearInterval(id)
  }, [stopped])
  const elapsed = (stopped ?? now) - started
  const fraction = Math.max(0, 1 - elapsed / SCORE_SPEED_WINDOW_MS)
  return <SpeedBar bonus={Math.round(SCORE_SPEED_MAX * fraction)} fraction={fraction} />
}

/** "2 in a row · one more for a hat trick". */
function streakCall(streak: number) {
  if (streak === 2) return '2 in a row · one more for a hat trick'
  if (streak === 3) return 'Hat trick · 3 in a row'
  if (streak > 3) return `${streak} in a row`
  return null
}

/** LED digits roll up to the final score once. Reduced motion lands on the number. */
function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(() => (reducedMotion() ? value : 0))
  useEffect(() => {
    if (reducedMotion()) { setShown(value); return }
    let frame = 0
    const start = performance.now()
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / 900)
      setShown(Math.round(value * (1 - Math.pow(1 - p, 4))))
      if (p < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value])
  return <>{shown}</>
}

export function ClassicPractice({ onExit }: { onExit: () => void }) {
  const used = useRef(new Set<string>())
  const locked = useRef(false)
  const [round, setRound] = useState<Round | null>(null)
  const [index, setIndex] = useState(0)
  const [shots, setShots] = useState<Shot[]>([])
  const [answer, setAnswer] = useState<string | null>(null)
  const [answeredAt, setAnsweredAt] = useState<number | null>(null)
  const [hints, setHints] = useState<HintUse[]>([])
  const [hintCounts, setHintCounts] = useState<HintCounts>(NO_HINTS)
  const [finished, setFinished] = useState(false)
  const [best, setBest] = useState(0)
  const [previousBest, setPreviousBest] = useState(0)
  const [session, setSession] = useState<string>()
  useGameCompletion(session, '/app/practice', 'practice', finished ? 'finished' : round ? 'active' : 'other')
  useEffect(() => { setBest(readBest()) }, [])

  const score = shots.reduce((sum, shot) => sum + shot.points, 0)

  function start() {
    setSession(`practice:${crypto.randomUUID()}`)
    used.current.clear()
    locked.current = false
    setIndex(0); setShots([]); setAnswer(null); setAnsweredAt(null); setHints([]); setHintCounts(NO_HINTS); setFinished(false)
    setPreviousBest(readBest())
    setRound(newRound(used.current))
    void nativeFeedback()
  }
  function guess(choice: string) {
    if (!round || locked.current) return
    locked.current = true
    const at = Date.now()
    const correct = isCorrectAnswer(choice, round.question)
    setAnswer(choice)
    setAnsweredAt(at)
    const cost = hintTotal(hints)
    const earned = calcScore(at - round.started, round.question.difficulty, false, correct)
    setShots(value => [...value, { goal: correct, points: Math.max(0, earned - cost), hintCost: correct ? Math.min(cost, earned) : 0 }])
    void nativeFeedback(correct ? 'correct' : 'wrong')
  }
  function next() {
    void nativeFeedback()
    if (index + 1 === ROUND_COUNT) {
      if (score > readBest()) { saveBest(score); setBest(score) }
      setFinished(true)
      return
    }
    setIndex(value => value + 1)
    setAnswer(null)
    setAnsweredAt(null)
    setHints([])
    locked.current = false
    setRound(newRound(used.current))
  }

  function reveal(type: HintType) {
    if (locked.current || hints.some(use => use.type === type)) return
    setHints(value => [...value, { type, cost: hintCounts[type] * HINT_STEP }])
    setHintCounts(value => ({ ...value, [type]: value[type] + 1 }))
    void nativeFeedback('lock')
  }

  // 1–4 or A–D picks a name, so a keyboard player never leaves the home row.
  useEffect(() => {
    if (!round || finished || answer !== null) return
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const key = event.key.toUpperCase()
      const i = /^[1-4]$/.test(key) ? Number(key) - 1 : LETTERS.indexOf(key)
      if (i >= 0 && round.choices[i]) { event.preventDefault(); guess(round.choices[i]) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const q = round?.question
  const last = shots[shots.length - 1]
  const streak = streakOf(shots)
  const goals = shots.filter(shot => shot.goal).length

  const label = { fontSize: 14, color: 'var(--color-text-muted)' } as const
  const pts = (n: number) => (
    <span className="phone-score sm-tnum" aria-label={`${n} points`}>
      {n}
    </span>
  )

  return (
    <section data-theme="ice" className="flex w-full flex-col gap-[18px]" style={{ background: 'transparent' }}>
      {!round ? (
        <>
          <button type="button" className="sm-textbtn self-start" style={{ minHeight: 44, padding: 0, fontSize: 15 }} onClick={onExit}>
            Back to home
          </button>
          <div className="flex flex-col gap-1.5">
            <h1 className="phone-title m-0 uppercase">Practice</h1>
            <p className="m-0" style={label}>Offline · 10 shots · Scores stay on this phone</p>
          </div>
          <div className="flex flex-col gap-4" style={{ padding: 18, borderRadius: 18, background: 'var(--color-panel)' }}>
            <p className="m-0" style={{ fontSize: 16, lineHeight: 1.5, color: 'var(--color-text-2)' }}>
              Each card is a real NHL season. Four names, one skater. A right pick is a goal, and the speed bonus drains while you think. Era, team and position hints are free once each per game. After that, every reuse costs 10 more than the last.
            </p>
            <ShotTracker shots={shotStates([])} />
            {best > 0 && (
              <p className="m-0 flex items-baseline justify-between" style={label}>
                Personal best {pts(best)}
              </p>
            )}
            <button type="button" className="sm-btn sm-btn--primary sm-btn--block" onClick={start}>
              Drop the puck
            </button>
          </div>
        </>
      ) : finished ? (
        <div className="flex flex-col gap-4" aria-live="polite">
          <section className="flex flex-col gap-2 sm-slide-in" style={{ padding: 22, borderRadius: 20, background: 'var(--color-lamp)', color: 'var(--color-on-lamp)' }} aria-label="Final score">
            <span style={{ fontSize: 14, fontWeight: 800, letterSpacing: 3, textTransform: 'uppercase' }}>Full time · Practice</span>
            <span className="phone-hero sm-tnum">
              <CountUp value={score} />
            </span>
            <span style={{ fontSize: 17, fontWeight: 700 }}>
              {goals} of {ROUND_COUNT} goals
            </span>
            {score > previousBest && previousBest > 0 && (
              <span className="self-start sm-name-in" style={{ padding: '6px 12px', borderRadius: 999, background: 'var(--color-on-lamp)', color: 'var(--color-lamp)', fontSize: 15, fontWeight: 800 }}>
                New personal best
              </span>
            )}
            {previousBest === 0 && score > 0 && (
              <span className="self-start sm-name-in" style={{ padding: '6px 12px', borderRadius: 999, background: 'var(--color-on-lamp)', color: 'var(--color-lamp)', fontSize: 15, fontWeight: 800 }}>
                First mark on the board
              </span>
            )}
          </section>
          <ShotTracker shots={shotStates(shots)} />
          <dl className="m-0 grid grid-cols-3 gap-2">
            {[
              ['Goals', goals],
              ['Best streak', bestStreak(shots)],
              ['Personal best', best],
            ].map(([k, v]) => (
              <div key={k} className="flex flex-col" style={{ padding: '10px 8px', borderRadius: 14, background: 'var(--color-panel)' }}>
                <dd className="phone-score sm-tnum m-0">{v}</dd>
                <dt style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>{k}</dt>
              </div>
            ))}
          </dl>
          <p className="m-0" style={label}>Practice scores stay on this device and out of room and daily leaderboards.</p>
          <button type="button" className="sm-btn sm-btn--primary sm-btn--block" onClick={start} autoFocus>
            Play again
          </button>
          <button type="button" className="sm-btn sm-btn--secondary sm-btn--block" onClick={onExit}>
            Back to home
          </button>
        </div>
      ) : (
        q && (
          <>
            <header className="flex items-center gap-2">
              <button type="button" onClick={onExit} aria-label="Leave practice" className="flex size-11 items-center justify-center" style={{ marginLeft: -10, border: 0, background: 'transparent', color: 'var(--color-text)', cursor: 'pointer' }}>
                <ChevronLeft size={24} strokeWidth={2.4} aria-hidden="true" />
              </button>
              <span className="phone-score uppercase">
                Practice · {index + 1} / {ROUND_COUNT}
              </span>
              <span className="ml-auto flex items-baseline gap-2">
                {answer !== null && last?.goal && (
                  <span key={`delta-${index}`} className="sm-tnum sm-slide-in" style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-lamp-text)' }} aria-hidden="true">
                    +{last.points}
                  </span>
                )}
                <span key={score} className="sm-slide-in">{pts(score)}</span>
              </span>
            </header>
            <ShotTracker shots={shotStates(shots, index)} />
            {streakCall(streak) && <StreakPill>{streakCall(streak)}</StreakPill>}

            <div key={`stage-${q.id}`} className="flex flex-col gap-2">
              <div className="flex items-center justify-between" style={label}>
                <span>{answer !== null ? `${q.season.replace('-', '–')} · ${q.teamAbbrevs} · ${q.positionCode}` : 'Season hidden'}</span>
                <span style={{ padding: '4px 10px', borderRadius: 999, background: 'var(--color-panel)', fontSize: 13, fontWeight: 700, color: 'var(--color-text)' }}>
                  {TIER_INFO[q.difficulty]?.name ?? q.difficulty}
                </span>
              </div>
              <StatStrip stats={q} />
            </div>

            <SpeedBonus key={`bonus-${q.id}`} started={round.started} stopped={answeredAt} />

            <PhoneHints
              hints={HINTS.map((h) => ({
                type: h.type,
                label: h.label,
                value: h.value(q),
                cost: hintCounts[h.type] ? `−${hintCounts[h.type] * HINT_STEP}` : 'Free',
              }))}
              used={answer !== null ? HINTS.map((h) => h.type) : hints.map((h) => h.type)}
              onUse={reveal}
            />
            {hintTotal(hints) > 0 && answer === null && (
              <p className="m-0 -mt-2" style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
                Hints −{hintTotal(hints)} this shot
              </p>
            )}

            <div key={`choices-${q.id}`}>
              <ChoiceList
                choices={round.choices}
                selected={answer ?? undefined}
                correct={answer !== null ? `${q.firstName} ${q.lastName}` : undefined}
                onPick={guess}
              />
            </div>

            <div className="flex flex-col gap-3" role="status">
              {answer === null ? (
                <p className="m-0 text-center" style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
                  Pick a name. Keys 1–4 work too.
                </p>
              ) : last?.goal ? (
                <p className="m-0 sm-name-in" key={`call-${index}`} style={{ fontSize: 17 }}>
                  <b className="sm-display" style={{ fontSize: 30, marginRight: 8 }}>
                    {goalCall(streak) === 'Goal' ? 'GOAL' : goalCall(streak)}
                  </b>
                  +{last.points} for {q.firstName} {q.lastName}
                  {last.hintCost ? ` · hints −${last.hintCost}` : ''}
                </p>
              ) : (
                <p className="m-0 sm-name-in" key={`call-${index}`} style={{ fontSize: 17 }}>
                  <b className="sm-display" style={{ fontSize: 30, marginRight: 8 }}>
                    SAVED
                  </b>
                  It was {q.firstName} {q.lastName}
                  {streakOf(shots.slice(0, -1)) >= 3 ? '. Streak over.' : '.'}
                </p>
              )}
              {answer !== null && (
                <button type="button" className="sm-btn sm-btn--primary sm-btn--block" onClick={next} autoFocus>
                  {index + 1 === ROUND_COUNT ? 'Full time' : 'Next shot'}
                </button>
              )}
            </div>
          </>
        )
      )}
    </section>
  )
}
