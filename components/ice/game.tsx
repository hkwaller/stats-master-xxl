'use client'

import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { Check, FastForward, Pause, Scissors, Snowflake, Triangle, WifiOff, X } from 'lucide-react'
import type { Jersey as JerseyData, PowerupType, Question } from '@/types/game'
import { Jersey } from '@/components/game/Jersey'
import { RinkBackground } from './RinkBackground'

// ─── Wordmark ─────────────────────────────────────────────────────────────────

export function Wordmark({ size = 30 }: { size?: number }) {
  return (
    <span className="sm-display" style={{ fontSize: size, lineHeight: 1, letterSpacing: '0.02em' }}>
      Stats Master
    </span>
  )
}

// ─── CaptainBadge ─────────────────────────────────────────────────────────────

export function CaptainBadge({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  return (
    <span className={`sm-captain ${size !== 'md' ? `sm-captain--${size}` : ''}`} role="img" aria-label="Captain">
      C
    </span>
  )
}

// ─── ResultBadge ──────────────────────────────────────────────────────────────

export function ResultBadge({ result, size = 'md' }: { result: 'goal' | 'missed'; size?: 'sm' | 'md' | 'lg' }) {
  const goal = result === 'goal'
  return (
    <span className={`sm-result sm-result--${goal ? 'goal' : 'missed'} ${size !== 'md' ? `sm-result--${size}` : ''}`}>
      {goal ? <Check className="sm-icon" strokeWidth={3} aria-hidden /> : <X className="sm-icon" strokeWidth={3} aria-hidden />}
      {goal ? 'GOAL' : 'MISSED'}
    </span>
  )
}

// ─── Stats ────────────────────────────────────────────────────────────────────

/**
 * Display order: GP, G, A, PTS, PIM. `reveal` is the order of the column-by-column
 * reveal, which keeps PTS, the key stat, hidden until last.
 */
export const STAT_COLUMNS: { key: 'gamesPlayed' | 'goals' | 'assists' | 'penaltyMinutes' | 'points'; abbr: string; long: string; reveal: number }[] = [
  { key: 'gamesPlayed', abbr: 'GP', long: 'Games', reveal: 0 },
  { key: 'goals', abbr: 'G', long: 'Goals', reveal: 1 },
  { key: 'assists', abbr: 'A', long: 'Assists', reveal: 2 },
  { key: 'points', abbr: 'PTS', long: 'Points', reveal: 4 },
  { key: 'penaltyMinutes', abbr: 'PIM', long: 'Penalty min', reveal: 3 },
]

type StatSource = Pick<Question, 'gamesPlayed' | 'goals' | 'assists' | 'penaltyMinutes' | 'points'>

/** Five big tiles on the shared screen. Hidden tiles are dashed with a `?` and a reason. */
export function StatLine({
  stats,
  revealed = 5,
  hiddenNote,
  compact = false,
}: {
  stats: StatSource
  revealed?: number
  /** Why the remaining tiles are hidden: "Next in 0:06", "Frozen". */
  hiddenNote?: string
  compact?: boolean
}) {
  // One fixed size for every number, set so three digits fit the tile. 80 and 120 sit
  // at the same height, rows don't jump between rounds, and the size never hints at
  // how many digits a hidden stat has. PTS is larger in its wider tile.
  const rowStyle = {
    '--stat-k': 60,
    '--stat-k-key': 60,
    '--stat-max': `${compact ? 112 : 140}px`,
    '--stat-max-key': `${compact ? 136 : 168}px`,
  } as CSSProperties
  return (
    <dl className="sm-statline m-0" style={rowStyle}>
      {STAT_COLUMNS.map((c) => {
        const i = c.reveal
        const shown = i < revealed
        const key = c.key === 'points'
        const firstHidden = !shown && i === revealed
        const note = shown ? '' : key ? `Key stat${hiddenNote ? ` · ${hiddenNote.toLowerCase()}` : ''}` : firstHidden ? (hiddenNote ?? '') : ''
        return (
          <div
            key={c.key}
            className={`sm-stat ${key ? 'sm-stat--key' : ''} ${shown ? 'sm-stat--in' : 'sm-stat--hidden'}`}
            style={{ animationDelay: shown ? `${i * 60}ms` : undefined, minHeight: compact ? 180 : 240 }}
          >
            <div className="sm-stat__head">
              <dt className="sm-stat__label">{c.abbr}</dt>
              {!compact && <span className="sm-stat__long">{c.long}</span>}
            </div>
            <dd className="sm-stat__value m-0">{shown ? stats[c.key] : '?'}</dd>
            <span className="sm-stat__note">{note}</span>
          </div>
        )
      })}
    </dl>
  )
}

/** The 5-cell strip for phones, reveals and solo. */
export function StatStrip({ stats, revealed = 5, size = 'md' }: { stats: StatSource; revealed?: number; size?: 'md' | 'lg' }) {
  return (
    <dl className={`sm-strip m-0 ${size === 'lg' ? 'sm-strip--lg' : ''}`}>
      {STAT_COLUMNS.map((c) => {
        const shown = c.reveal < revealed
        const key = c.key === 'points'
        return (
          <div key={c.key} className={`${key && shown ? 'sm-strip__key' : ''} ${shown ? '' : 'sm-strip__off'}`}>
            <dt>
              <span aria-hidden="true">{c.abbr}</span>
              <span className="sr-only">{c.long}</span>
            </dt>
            <dd>{shown ? stats[c.key] : '?'}</dd>
          </div>
        )
      })}
    </dl>
  )
}

// ─── Hints ────────────────────────────────────────────────────────────────────

/** A hint on the shared screen: opened shows the value, unused is a dashed "Hint". */
export function HintSlot({ label, value, note, grow = 1 }: { label: string; value: string | null; note?: string; grow?: number }) {
  const open = value != null
  return (
    <div className={`sm-hint ${open ? '' : 'sm-hint--locked'}`} style={{ flex: grow }}>
      <div className="sm-hint__head">
        <span>{label}</span>
        <span className="sm-hint__by">{note ?? (open ? 'hint' : 'not used')}</span>
      </div>
      <div className="sm-hint__value" title={value ?? undefined}>
        {open ? value : 'Hint'}
      </div>
    </div>
  )
}

// ─── Clock ────────────────────────────────────────────────────────────────────

const CIRC = 2 * Math.PI * 86

/** The faceoff circle that empties with the seconds. */
export function FaceoffClock({
  seconds,
  total,
  size = 220,
  label,
  tone = 'lamp',
}: {
  seconds: number
  total: number
  size?: number
  label?: string
  tone?: 'lamp' | 'text'
}) {
  seconds = Math.max(0, Math.ceil(seconds))
  const frac = total > 0 ? Math.max(0, Math.min(1, seconds / total)) : 0
  const stroke = tone === 'lamp' ? undefined : 'var(--color-text)'
  return (
    <svg width={size} height={size} viewBox="0 0 200 200" role="img" aria-label={label ?? `${seconds} seconds left`}>
      <circle className="sm-clock__track" cx="100" cy="100" r="86" strokeWidth="12" />
      <circle
        className="sm-clock__fill"
        cx="100"
        cy="100"
        r="86"
        strokeWidth="12"
        strokeDasharray={CIRC}
        strokeDashoffset={CIRC * (1 - frac)}
        transform="rotate(-90 100 100)"
        style={stroke ? { stroke } : undefined}
      />
      <path className="sm-clock__hash" d="M8 88v-14M8 112v14M192 88v-14M192 112v14" strokeWidth="5" style={stroke ? { stroke } : undefined} />
      <text className="sm-clock__num sm-tnum" x="100" y="124" textAnchor="middle" fontSize="76">
        {seconds}
      </text>
    </svg>
  )
}

export function TimerBar({ seconds: raw, total, label }: { seconds: number; total: number; label?: string }) {
  const seconds = Math.max(0, Math.ceil(raw))
  const frac = total > 0 ? Math.max(0, Math.min(1, seconds / total)) : 0
  const m = Math.floor(seconds / 60)
  const s = String(seconds % 60).padStart(2, '0')
  return (
    <div className="sm-timer">
      <div className="sm-timer__meta">
        <span>{label}</span>
        <span aria-label={`${seconds} seconds left`}>
          {m}:{s}
        </span>
      </div>
      <div className="sm-timerbar" aria-hidden="true">
        <span style={{ width: `${frac * 100}%` }} />
      </div>
    </div>
  )
}

// ─── AnswerButton ─────────────────────────────────────────────────────────────

export type AnswerState = 'default' | 'locked' | 'dim' | 'cut' | 'right' | 'wrong'

export function AnswerButton({
  letter,
  name,
  state = 'default',
  onClick,
  disabled,
}: {
  letter: string
  name: string
  state?: AnswerState
  onClick?: () => void
  disabled?: boolean
}) {
  const meta =
    state === 'locked' ? (
      <>
        <Check size={15} strokeWidth={3} aria-hidden /> Locked in
      </>
    ) : state === 'cut' ? (
      <>
        <Scissors size={14} strokeWidth={2.6} aria-hidden /> Cut
      </>
    ) : state === 'right' ? (
      <>
        <Check size={15} strokeWidth={3} aria-hidden /> Answer
      </>
    ) : null
  return (
    <button
      type="button"
      className={`sm-answer ${state !== 'default' ? `sm-answer--${state}` : ''}`}
      onClick={onClick}
      disabled={disabled || state === 'cut'}
      aria-pressed={state === 'locked' ? true : undefined}
    >
      <span className="sm-answer__key" aria-hidden="true">
        {letter}
      </span>
      <span className="sm-answer__name">{name}</span>
      {meta && <span className="sm-answer__meta">{meta}</span>}
    </button>
  )
}

// ─── PowerupTile ──────────────────────────────────────────────────────────────

export const POWERUP_VIEW: Record<PowerupType, { name: string; icon: ReactNode }> = {
  eliminate: { name: 'Cut', icon: <Scissors size={22} strokeWidth={2.4} aria-hidden /> },
  doubledown: { name: 'Double down', icon: <span aria-hidden="true">×2</span> },
  freeze: { name: 'Freeze', icon: <Snowflake size={22} strokeWidth={2.4} aria-hidden /> },
  extrahint: { name: 'Rush', icon: <FastForward size={22} strokeWidth={2.4} aria-hidden /> },
}

export function PowerupTile({
  kind,
  state,
  note,
  onUse,
}: {
  kind: PowerupType
  state: 'ready' | 'armed' | 'used' | 'blocked'
  note: string
  onUse?: () => void
}) {
  const v = POWERUP_VIEW[kind]
  const usable = state === 'ready'
  return (
    <button
      type="button"
      className={`sm-powerup ${state !== 'ready' ? `sm-powerup--${state}` : ''}`}
      onClick={usable ? onUse : undefined}
      aria-disabled={!usable}
      aria-label={`${v.name}: ${note}`}
    >
      <span className="sm-powerup__icon">{v.icon}</span>
      <span className="sm-powerup__name">{v.name}</span>
      <span className="sm-powerup__state">{note}</span>
    </button>
  )
}

// ─── Ticker ───────────────────────────────────────────────────────────────────

export function Ticker({ icon, children, trailing }: { icon?: ReactNode; children: ReactNode; trailing?: ReactNode }) {
  return (
    <div className="sm-ticker sm-slide-in" role="status">
      {icon}
      <div className="sm-ticker__body">{children}</div>
      {trailing}
    </div>
  )
}

// ─── Rank movement, ResultRow, Standings ──────────────────────────────────────

export function RankMove({ move }: { move: number }) {
  if (move === 0)
    return (
      <span className="sm-move sm-move--same" aria-label="No change">
        –
      </span>
    )
  const up = move > 0
  return (
    <span className={`sm-move ${up ? 'sm-move--up' : 'sm-move--down'}`} aria-label={`${up ? 'Up' : 'Down'} ${Math.abs(move)}`}>
      <Triangle aria-hidden style={up ? undefined : { transform: 'rotate(180deg)' }} />
      {Math.abs(move)}
    </span>
  )
}

export function ResultRow({
  rank,
  move,
  name,
  jersey,
  captain,
  answer,
  correct,
  points,
  total,
  extra,
  lead,
}: {
  rank: number
  move: number
  name: string
  jersey: JerseyData
  captain?: boolean
  answer: string
  correct: boolean
  points: number
  total: number
  extra?: string
  lead?: boolean
}) {
  return (
    <div className={`sm-row ${lead ? 'sm-row--lead' : ''} sm-slide-in`}>
      <div className="flex items-center gap-2" style={{ width: 76 }}>
        <span className="sm-row__rank">{rank}</span>
        <RankMove move={move} />
      </div>
      <Jersey jersey={jersey} size={56} decorative />
      <div className="sm-row__who">
        <span className="sm-row__name flex items-center gap-2">
          <span className="truncate">{name}</span>
          {captain && <CaptainBadge size="sm" />}
        </span>
        <span className="sm-row__answer">{answer || 'No answer'}</span>
      </div>
      <div className="sm-row__result">
        <ResultBadge result={correct ? 'goal' : 'missed'} size="sm" />
        {extra && <div className="sm-row__extra">{extra}</div>}
      </div>
      <span className="sm-row__pts" style={{ color: points > 0 ? 'var(--color-text)' : 'var(--color-text-muted)' }}>
        {points > 0 ? `+${points}` : points}
      </span>
      <span className="sm-row__pts" style={{ width: 100 }}>
        {total.toLocaleString('en-US')}
      </span>
    </div>
  )
}

export function Standings({ rows }: { rows: { id: string; name: string; score: number; captain?: boolean }[] }) {
  return (
    <div className="sm-standings">
      {rows.map((r, i) => (
        <div key={r.id} className={i === 0 ? 'sm-standings__lead' : ''}>
          <b>{i + 1}</b>
          <span>
            <span className="truncate">{r.name}</span>
            {r.captain && <CaptainBadge size="sm" />}
          </span>
          <em>{r.score.toLocaleString('en-US')}</em>
        </div>
      ))}
    </div>
  )
}

// ─── PlayerChip ───────────────────────────────────────────────────────────────

export function PlayerChip({
  name,
  jersey,
  online,
  captain,
  compact = false,
  trailing,
}: {
  name: string
  jersey: JerseyData
  online: boolean
  captain?: boolean
  compact?: boolean
  trailing?: ReactNode
}) {
  return (
    <div className={`sm-player ${online ? '' : 'sm-player--offline'} ${compact ? 'sm-player--compact' : ''}`}>
      <Jersey jersey={jersey} size={compact ? 48 : 64} decorative />
      <div className="sm-player__who">
        <div className="sm-player__name">
          <span title={name}>{name}</span>
          {captain && <CaptainBadge size="sm" />}
        </div>
        <div className="sm-player__status">
          {online ? <Check strokeWidth={2.6} aria-hidden /> : <WifiOff strokeWidth={2.4} aria-hidden />}
          {online ? 'Ready' : 'Offline · seat saved'}
        </div>
      </div>
      {trailing}
    </div>
  )
}

// ─── RoomCode ─────────────────────────────────────────────────────────────────

export function RoomCode({ code, size = 'tv' }: { code: string; size?: 'tv' | 'sm' }) {
  const chars = code.toUpperCase().split('')
  return (
    <div className={`sm-code ${size === 'sm' ? 'sm-code--sm' : ''}`} role="img" aria-label={`Room code ${chars.join(' ')}`}>
      {chars.map((c, i) => (
        <span key={i} aria-hidden="true">
          {c}
        </span>
      ))}
    </div>
  )
}

// ─── PuckLoader ───────────────────────────────────────────────────────────────

/**
 * Waiting for the room: a puck rides the faceoff circle with a blue trail while the
 * dot pulses. Still under prefers-reduced-motion. Decorative; pair it with words.
 */
export function PuckLoader({ size = 168 }: { size?: number }) {
  const hash = 'M18 72h-10M18 88h-10M142 72h10M142 88h10'
  return (
    <svg className="sm-puck-loader" width={size} height={size} viewBox="0 0 160 160" aria-hidden="true">
      <circle cx="80" cy="80" r="62" fill="none" stroke="var(--color-rink-red-strong)" strokeWidth="5" />
      <path d={hash} stroke="var(--color-rink-red-strong)" strokeWidth="5" strokeLinecap="round" />
      <circle className="sm-puck-loader__dot" cx="80" cy="80" r="9" fill="var(--color-lamp)" />
      <g className="sm-puck-loader__orbit">
        <circle cx="80" cy="80" r="62" fill="none" stroke="var(--color-blue)" strokeWidth="7" strokeLinecap="round" strokeDasharray="0 58 150 182" opacity="0.35" />
        <circle cx="80" cy="80" r="62" fill="none" stroke="var(--color-blue)" strokeWidth="7" strokeLinecap="round" strokeDasharray="0 150 58 182" />
        <g transform="translate(80 18)">
          <ellipse cx="0" cy="3" rx="16" ry="9" fill="var(--color-text)" opacity="0.18" />
          <ellipse cx="0" cy="0" rx="16" ry="10" fill="var(--color-ground)" stroke="var(--color-text)" strokeWidth="3" />
          <path d="M-9 -2h18" stroke="var(--color-text)" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
        </g>
      </g>
    </svg>
  )
}

// ─── TvTopBar ─────────────────────────────────────────────────────────────────

export function RoundDots({ round, rounds }: { round: number; rounds: number }) {
  if (rounds > 20)
    return (
      <div className="sm-progress" aria-hidden="true">
        <span style={{ width: `${(round / rounds) * 100}%` }} />
      </div>
    )
  return (
    <div className="sm-dots" aria-hidden="true">
      {Array.from({ length: rounds }, (_, i) => (
        <i key={i} className={i + 1 < round ? 'done' : i + 1 === round ? 'now' : ''} />
      ))}
    </div>
  )
}

export function TvTopBar({
  mode,
  subtitle,
  round,
  rounds,
  centre,
  captainName,
  controls,
}: {
  mode: string
  subtitle?: string
  round: number
  rounds: number
  /** Replaces the round in the centre (the reveal shows "The answer"). */
  centre?: ReactNode
  captainName?: string
  controls?: ReactNode
}) {
  return (
    <header className="sm-topbar">
      <div className="sm-topbar__mode">
        <b>{mode}</b>
        {subtitle && <span>{subtitle}</span>}
      </div>
      <div className="sm-topbar__round">
        {centre ?? (
          <>
            <span className="sm-tnum">
              Round {round} <em>/ {rounds}</em>
            </span>
            <RoundDots round={round} rounds={rounds} />
          </>
        )}
      </div>
      <div className="sm-topbar__ctl">
        {captainName && (
          <span className="sm-topbar__who">
            <CaptainBadge />
            <span className="truncate" style={{ maxWidth: 180 }}>
              {captainName}
            </span>
          </span>
        )}
        {controls}
      </div>
    </header>
  )
}

export function PauseIcon() {
  return <Pause size={22} fill="currentColor" strokeWidth={0} aria-hidden />
}

// ─── TvStage ──────────────────────────────────────────────────────────────────

/**
 * The shared screen is designed at 1920 × 1080 and scaled to the window, so it
 * reads the same on a TV, a laptop or a tablet. Sets the arena theme.
 */
export function TvStage({ children, rink = true }: { children: ReactNode; rink?: boolean }) {
  const [fit, setFit] = useState<{ s: number; x: number; y: number } | null>(null)

  useEffect(() => {
    const measure = () => {
      const w = window.innerWidth
      const h = window.innerHeight
      const s = Math.min(w / 1920, h / 1080)
      setFit({ s, x: (w - 1920 * s) / 2, y: (h - 1080 * s) / 2 })
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])

  return (
    <div className="sm-stage-outer" data-theme="arena">
      <div
        className="sm-stage sm-has-rink"
        style={{
          transform: fit ? `translate(${fit.x}px, ${fit.y}px) scale(${fit.s})` : undefined,
          visibility: fit ? 'visible' : 'hidden',
        }}
      >
        {children}
        {rink && <RinkBackground orient="h" width={1920} height={1080} />}
      </div>
    </div>
  )
}
