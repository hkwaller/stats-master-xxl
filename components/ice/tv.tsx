'use client'

import type { ReactNode } from 'react'
import { Flame, Pause, RotateCcw, Settings } from 'lucide-react'
import type { Player, QuestionResult } from '@/types/game'
import { Jersey } from '@/components/game/Jersey'
import { jerseyFor } from '@/lib/jersey'
import { longestStreak, playerSummary, streakLeader } from '@/lib/streaks'
import { FaceoffClock, ResultRow, Standings } from './game'
import { ranked, type RoundRow } from '@/lib/room-view'

export { roundRows, type RoundRow } from '@/lib/room-view'

// Shared-screen building blocks (1920 × 1080 stage, arena theme).

/** The 480px right column: the faceoff clock, who has locked in, compact standings. */
export function TvSideColumn({
  seconds,
  total,
  players,
  answeredIds,
  captainId,
  clock,
}: {
  seconds: number
  total: number
  players: Player[]
  answeredIds: string[]
  captainId?: string
  /** Replace the clock (Career shows its own). */
  clock?: ReactNode
}) {
  const locked = new Set(answeredIds)
  const lockedCount = players.filter((p) => locked.has(p.id)).length
  const many = players.length > 12
  return (
    <aside className="flex w-[480px] shrink-0 flex-col gap-7">
      {clock ?? (
        <div className="flex items-center gap-7">
          <FaceoffClock seconds={seconds} total={total} />
          <div className="flex flex-col gap-1.5" role="status" aria-live="polite">
            <span className="sm-display sm-tnum" style={{ fontSize: 64, lineHeight: 1 }}>
              {lockedCount}
              <span style={{ color: 'var(--color-text-muted)' }}>/{players.length}</span>
            </span>
            <span style={{ fontSize: 20, color: 'var(--color-text-muted)' }}>locked in</span>
          </div>
        </div>
      )}
      <ul className="m-0 grid list-none gap-2.5 p-0" style={{ gridTemplateColumns: `repeat(${many ? 6 : 4}, minmax(0, 1fr))` }} aria-label="Who has locked in">
        {players.map((p) => {
          const done = locked.has(p.id)
          return (
            <li
              key={p.id}
              className="flex flex-col items-center gap-0.5 py-2"
              style={{ borderRadius: 12, background: done ? 'var(--color-panel)' : 'transparent', opacity: done ? 1 : 0.55 }}
              aria-label={`${p.name}: ${done ? 'locked in' : 'thinking'}`}
            >
              <Jersey jersey={jerseyFor(p)} size={many ? 40 : 56} decorative />
              <span className="max-w-full truncate px-1" style={{ fontSize: 14, fontWeight: 600, color: done ? 'var(--color-text)' : 'var(--color-text-muted)' }}>
                {done ? 'In' : p.name}
              </span>
            </li>
          )
        })}
      </ul>
      <Standings rows={ranked(players).slice(0, many ? 8 : 10).map((p) => ({ id: p.id, name: p.name, score: p.score, captain: p.id === captainId }))} />
    </aside>
  )
}

/** 3, 2, 1 before the puck drops. */
export function TvCountdown({ count, line }: { count: number; line: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6" role="status" aria-live="assertive">
      <span className="sm-label" style={{ fontSize: 20 }}>
        {line}
      </span>
      <span className="sm-display sm-tnum" style={{ fontSize: 360, lineHeight: 0.8, color: 'var(--color-lamp)' }}>
        {count || '·'}
      </span>
    </div>
  )
}

/** Timeout covers the stage: the clock is frozen and inputs are off everywhere. */
export function TvTimeout({ action }: { action?: ReactNode }) {
  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-8" style={{ background: 'var(--color-scrim)' }} role="status" aria-live="assertive">
      <span className="flex size-[120px] items-center justify-center rounded-full" style={{ background: 'var(--color-inverse)', color: 'var(--color-on-inverse)' }}>
        <Pause size={56} fill="currentColor" strokeWidth={0} aria-hidden />
      </span>
      <span className="tv-mega uppercase">Timeout</span>
      <span style={{ fontSize: 26, color: 'var(--color-text-2)' }}>The clock is stopped for everyone.</span>
      {action}
    </div>
  )
}


/** The reveal's results column: header row, ResultRows, folded past ten players. */
export function TvResults({ rows, captainId, footer }: { rows: RoundRow[]; captainId?: string; footer?: ReactNode }) {
  const shown = rows.length > 10 ? rows.slice(0, 8) : rows
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2.5">
      <div className="flex gap-4 px-4 pb-1.5 sm-label" style={{ fontSize: 14 }} aria-hidden="true">
        <span style={{ width: 76 }}>Rank</span>
        <span style={{ width: 56 }} />
        <span className="flex-1">Player · answer</span>
        <span style={{ width: 170 }}>Result</span>
        <span style={{ width: 90, textAlign: 'right' }}>Round</span>
        <span style={{ width: 100, textAlign: 'right' }}>Total</span>
      </div>
      {shown.map((r) => (
        <ResultRow
          key={r.player.id}
          rank={r.rank}
          move={r.move}
          name={r.player.name}
          jersey={jerseyFor(r.player)}
          captain={r.player.id === captainId}
          answer={r.answer}
          correct={r.correct}
          points={r.points}
          total={r.player.score}
          extra={r.extra}
          lead={r.rank === 1}
        />
      ))}
      {rows.length > shown.length && (
        <div className="px-4" style={{ fontSize: 20, color: 'var(--color-text-muted)' }}>
          +{rows.length - shown.length} more
        </div>
      )}
      {footer && <div className="mt-auto flex justify-end gap-4 pt-3">{footer}</div>}
    </div>
  )
}

/** "Ola is on a 4 in a row streak" under the reveal. */
export function StreakLine({ history, players }: { history: QuestionResult[]; players: Player[] }) {
  const lead = streakLeader(history, players)
  if (!lead || lead.streak < 2) return null
  return (
    <div className="flex items-center gap-3" style={{ fontSize: 20, color: 'var(--color-text-2)' }}>
      <Flame size={26} strokeWidth={2} aria-hidden style={{ color: 'var(--color-lamp-text)' }} />
      <span>
        <b style={{ color: 'var(--color-text)' }}>{lead.player.name}</b> is on a {lead.streak} in a row streak
      </span>
    </div>
  )
}

/** Full time: the winner on the lamp, the table on the arena. */
export function TvFinal({
  players,
  history,
  modeLine,
  onRematch,
  onSettings,
  captainName,
}: {
  players: Player[]
  history: QuestionResult[]
  modeLine: string
  onRematch?: () => void
  onSettings?: () => void
  captainName?: string
}) {
  const rows = ranked(players)
  const winner = rows[0]
  const tied = rows.length > 1 && rows[1].score === winner?.score
  const stats = (p: Player) => ({ ...playerSummary(history, p.id), streak: longestStreak(history, p.id) })
  const w = winner ? stats(winner) : null
  return (
    <div className="flex min-h-0 flex-1">
      <section
        className="relative flex w-[820px] shrink-0 flex-col gap-6 overflow-hidden px-16 py-[72px]"
        style={{ background: 'var(--color-lamp)', color: 'var(--color-on-lamp)' }}
        aria-label="Winner"
      >
        <svg width="640" height="640" viewBox="0 0 200 200" aria-hidden="true" style={{ position: 'absolute', right: -220, bottom: -200, opacity: 0.18 }}>
          <circle cx="100" cy="100" r="90" fill="none" stroke="#fff" strokeWidth="6" />
          <circle cx="100" cy="100" r="6" fill="#fff" />
          <path d="M4 86v-16M4 114v16M196 86v-16M196 114v16" stroke="#fff" strokeWidth="6" />
        </svg>
        <span style={{ fontSize: 20, fontWeight: 800, letterSpacing: 4, textTransform: 'uppercase' }}>Full time · {modeLine}</span>
        {winner && (
          <>
            <Jersey jersey={jerseyFor(winner)} name={winner.name} size={340} />
            <h1 className="sm-display m-0 sm-name-in" style={{ fontSize: winner.name.length > 10 ? 120 : 168, lineHeight: 0.82, overflowWrap: 'anywhere' }}>
              {tied ? 'A tie at the top' : `${winner.name} wins`}
            </h1>
            {w && (
              <div className="mt-2 flex gap-10">
                {[
                  [winner.score.toLocaleString('en-US'), 'points'],
                  [`${w.correct}/${history.length}`, 'goals'],
                  [String(w.streak), 'best streak'],
                ].map(([v, l]) => (
                  <div key={l} className="flex flex-col">
                    <span className="sm-display sm-tnum" style={{ fontSize: 64, lineHeight: 1 }}>
                      {v}
                    </span>
                    <span style={{ fontSize: 18, fontWeight: 600 }}>{l}</span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </section>
      <section className="flex min-w-0 flex-1 flex-col gap-3 p-16" aria-label="Final standings">
        <div className="flex gap-4 px-5 pb-2 sm-label" style={{ fontSize: 14 }} aria-hidden="true">
          <span style={{ width: 40 }}>#</span>
          <span style={{ width: 60 }} />
          <span className="flex-1">Player</span>
          <span style={{ width: 110, textAlign: 'right' }}>Goals</span>
          <span style={{ width: 110, textAlign: 'right' }}>Missed</span>
          <span style={{ width: 130, textAlign: 'right' }}>Best streak</span>
          <span style={{ width: 130, textAlign: 'right' }}>Points</span>
        </div>
        {rows.slice(0, 10).map((p, i) => {
          const s = stats(p)
          return (
            <div
              key={p.id}
              className="flex items-center gap-4 px-5"
              style={{ height: rows.length > 8 ? 68 : 84, borderRadius: 16, background: i === 0 ? 'var(--color-panel)' : i < 3 ? 'color-mix(in srgb, var(--color-panel) 60%, transparent)' : 'transparent' }}
            >
              <span className="sm-display sm-tnum" style={{ width: 40, fontSize: 40, color: i === 0 ? 'var(--color-lamp-text)' : 'var(--color-text-muted)' }}>
                {i + 1}
              </span>
              <Jersey jersey={jerseyFor(p)} size={60} decorative />
              <span className="flex-1 truncate" style={{ fontSize: 26, fontWeight: 700 }}>
                {p.name}
              </span>
              <span className="sm-tnum" style={{ width: 110, textAlign: 'right', fontSize: 24 }}>
                {s.correct}
              </span>
              <span className="sm-tnum" style={{ width: 110, textAlign: 'right', fontSize: 24, color: 'var(--color-text-muted)' }}>
                {s.wrong}
              </span>
              <span className="sm-tnum" style={{ width: 130, textAlign: 'right', fontSize: 24 }}>
                {s.streak}
              </span>
              <span className="sm-tnum" style={{ width: 130, textAlign: 'right', fontSize: 28, fontWeight: 800 }}>
                {p.score.toLocaleString('en-US')}
              </span>
            </div>
          )
        })}
        {rows.length > 10 && <div className="px-5" style={{ fontSize: 20, color: 'var(--color-text-muted)' }}>+{rows.length - 10} more</div>}
        <div className="mt-auto flex items-center justify-end gap-4 pt-4">
          {onSettings || onRematch ? (
            <>
              {onSettings && (
                <button type="button" className="sm-btn sm-btn--secondary" style={{ height: 68, fontSize: 20, padding: '0 28px' }} onClick={onSettings}>
                  <Settings size={22} strokeWidth={2} aria-hidden /> Edit settings
                </button>
              )}
              {onRematch && (
                <button type="button" className="sm-btn sm-btn--inverse" style={{ height: 68, fontSize: 30, padding: '0 32px' }} onClick={onRematch}>
                  <RotateCcw size={24} strokeWidth={2.5} aria-hidden /> Rematch
                </button>
              )}
            </>
          ) : (
            <span style={{ fontSize: 20, color: 'var(--color-text-muted)' }}>{captainName ? `${captainName} can start a rematch` : 'Waiting for a rematch'}</span>
          )}
        </div>
      </section>
    </div>
  )
}
