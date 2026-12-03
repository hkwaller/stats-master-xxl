'use client'

import { useState, type ReactNode } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, Lock, Pause, Play, RotateCcw, Settings, Triangle, X } from 'lucide-react'
import type { AnswerMode, HintType, Jersey as JerseyData, Player, PowerupType, Question, QuestionResult, RevealMode } from '@/types/game'

type StatSource = Pick<Question, 'gamesPlayed' | 'goals' | 'assists' | 'penaltyMinutes' | 'points'>
import { jerseyFor } from '@/lib/jersey'
import { longestStreak, playerSummary } from '@/lib/streaks'
import { Jersey } from '@/components/game/Jersey'
import { POWERUP_DETAILS } from '@/lib/game/powerups'
import { AnswerButton, CaptainBadge, POWERUP_VIEW, PowerupTile, PuckLoader, Standings, StatStrip, type AnswerState } from './game'
import { IceModal } from './Modal'
import { ordinal, ranked } from '@/lib/room-view'

// The phone is the stick in your hand: ice theme, 390 wide, one-handed.

export function PhoneHeader({
  name,
  jersey,
  score,
  rank,
  of,
  captain,
}: {
  name: string
  jersey: JerseyData
  score: number
  rank: number
  of: number
  captain?: boolean
}) {
  return (
    <header className="flex items-center gap-2.5">
      <Jersey jersey={jersey} size={48} decorative />
      <span className="min-w-0 truncate" style={{ fontSize: 18, fontWeight: 700 }}>
        {name}
      </span>
      {captain && <CaptainBadge size="sm" />}
      <span className="ml-auto text-right" style={{ lineHeight: 1.15 }}>
        <span className="phone-score sm-tnum block">{score.toLocaleString('en-US')}</span>
        <span className="block" style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
          {ordinal(rank)} of {of}
        </span>
      </span>
    </header>
  )
}

// ─── Hints ────────────────────────────────────────────────────────────────────

export function PhoneHints({
  hints,
  used,
  onUse,
  disabled,
}: {
  hints: { type: HintType; label: string; value: string; cost?: string }[]
  used: HintType[]
  onUse: (type: HintType) => void
  disabled?: boolean
}) {
  return (
    <div className="flex gap-2">
      {hints.map((h) =>
        used.includes(h.type) ? (
          <div key={h.type} className="sm-hint-open sm-slide-in">
            <small>{h.label.toUpperCase()}</small>
            <b title={h.value}>{h.value}</b>
          </div>
        ) : (
          <button key={h.type} type="button" className="sm-hint-btn" disabled={disabled} onClick={() => onUse(h.type)} aria-label={`Open the ${h.label.toLowerCase()} hint for everyone`}>
            {h.label} hint
            {h.cost && <small>{h.cost}</small>}
          </button>
        ),
      )}
    </div>
  )
}

// ─── Multiple choice ──────────────────────────────────────────────────────────

const LETTERS = ['A', 'B', 'C', 'D']

export function ChoiceList({
  choices,
  cut = [],
  selected,
  correct,
  onPick,
  disabled,
}: {
  choices: string[]
  cut?: string[]
  selected?: string
  /** Set on the reveal: the right name. */
  correct?: string
  onPick?: (name: string) => void
  disabled?: boolean
}) {
  const norm = (s?: string) => (s ?? '').trim().toLowerCase()
  return (
    <div className="flex flex-col gap-2.5" role="group" aria-label="Answers">
      {choices.map((c, i) => {
        let state: AnswerState = 'default'
        if (correct != null) state = norm(c) === norm(correct) ? 'right' : norm(c) === norm(selected) ? 'wrong' : 'dim'
        else if (cut.includes(c)) state = 'cut'
        else if (selected === c) state = 'locked'
        else if (selected) state = 'dim'
        return (
          <AnswerButton
            key={`${c}-${i}`}
            letter={LETTERS[i] ?? '?'}
            name={c}
            state={state}
            disabled={disabled || Boolean(selected) || correct != null}
            onClick={() => onPick?.(c)}
          />
        )
      })}
    </div>
  )
}

// ─── Powerups ─────────────────────────────────────────────────────────────────

const ORDER: PowerupType[] = ['eliminate', 'doubledown', 'freeze', 'extrahint']

export function PowerupTray({
  charges,
  answerMode,
  revealMode,
  frozen,
  activeType,
  answered,
  onActivate,
}: {
  charges: Record<PowerupType, number>
  answerMode: AnswerMode
  revealMode: RevealMode
  frozen: boolean
  /** The powerup this player used this round, if any. */
  activeType: PowerupType | null
  answered: boolean
  onActivate: (type: PowerupType) => void
}) {
  const [confirming, setConfirming] = useState<PowerupType | null>(null)
  const state = (k: PowerupType): { state: 'ready' | 'armed' | 'used' | 'blocked'; note: string } => {
    if (activeType === k) return k === 'doubledown' ? { state: 'armed', note: 'On: ×2 or −50' } : { state: 'armed', note: 'On' }
    if ((charges[k] ?? 0) <= 0) return { state: 'used', note: 'Used' }
    if (k === 'eliminate' && answerMode !== 'multiplechoice') return { state: 'blocked', note: 'Multiple choice only' }
    if ((k === 'freeze' || k === 'extrahint') && revealMode !== 'timed') return { state: 'blocked', note: 'Column reveal only' }
    if (k === 'freeze' && frozen) return { state: 'blocked', note: 'Already frozen' }
    if (k === 'extrahint' && frozen) return { state: 'blocked', note: 'Not while frozen' }
    if (answered && k === 'eliminate') return { state: 'blocked', note: 'Already locked in' }
    return { state: 'ready', note: `${charges[k]} left` }
  }
  const c = confirming ? POWERUP_VIEW[confirming] : null
  return (
    <>
      <div className="sm-powerups" role="group" aria-label="Powerups">
        {ORDER.map((k) => {
          const s = state(k)
          return <PowerupTile key={k} kind={k} state={s.state} note={s.note} onUse={() => setConfirming(k)} />
        })}
      </div>
      <IceModal open={confirming !== null} onClose={() => setConfirming(null)} label={c ? `Use ${c.name}` : 'Use powerup'} width={420}>
        {confirming && c && (
          <>
            <div className="flex items-center gap-3">
              <span className="flex size-12 items-center justify-center rounded-xl" style={{ background: 'var(--color-blue-tint)', color: 'var(--color-on-tint)' }}>
                {c.icon}
              </span>
              <h2 className="phone-title m-0 uppercase">{c.name}</h2>
            </div>
            <p className="m-0" style={{ fontSize: 16, lineHeight: 1.5, color: 'var(--color-text-2)' }}>
              {POWERUP_DETAILS[confirming].description} One per game.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button type="button" className="sm-btn sm-btn--secondary" onClick={() => setConfirming(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="sm-btn sm-btn--primary"
                onClick={() => {
                  onActivate(confirming)
                  setConfirming(null)
                }}
              >
                Use it
              </button>
            </div>
          </>
        )}
      </IceModal>
    </>
  )
}

// ─── Captain bar ──────────────────────────────────────────────────────────────

export function CaptainBar({
  paused,
  onPause,
  onSkip,
  onReveal,
  onNext,
  nextLabel = 'Next round',
}: {
  paused: boolean
  onPause?: () => void
  onSkip?: () => void
  onReveal?: () => void
  onNext?: () => void
  nextLabel?: string
}) {
  return (
    <div className="sm-captainbar" role="toolbar" aria-label="Captain controls">
      <span className="sm-captainbar__text">You run the game</span>
      {onPause && (
        <button type="button" aria-label={paused ? 'Resume' : 'Pause'} onClick={onPause} style={{ width: 44, padding: 0, justifyContent: 'center' }}>
          {paused ? <Play size={18} fill="currentColor" strokeWidth={0} aria-hidden /> : <Pause size={18} fill="currentColor" strokeWidth={0} aria-hidden />}
        </button>
      )}
      {onSkip && (
        <button type="button" onClick={onSkip} disabled={paused}>
          Skip
        </button>
      )}
      {onReveal && (
        <button type="button" onClick={onReveal} disabled={paused}>
          Reveal
        </button>
      )}
      {onNext && (
        <button type="button" onClick={onNext} style={{ background: 'var(--color-lamp)', borderColor: 'var(--color-lamp)', color: 'var(--color-on-lamp)', fontWeight: 700 }}>
          {nextLabel} <ArrowRight size={16} strokeWidth={2.5} aria-hidden />
        </button>
      )}
    </div>
  )
}

// ─── Centre states ────────────────────────────────────────────────────────────

export function CentreState({ children }: { children: ReactNode }) {
  return <div className="flex flex-1 flex-col items-center justify-center gap-4 py-6 text-center">{children}</div>
}

export function LockedIn({ answer, note, thinking }: { answer?: string; note?: string; thinking: number }) {
  return (
    <CentreState>
      <span className="flex size-[120px] items-center justify-center rounded-full" style={{ background: 'var(--color-blue)', color: 'var(--color-on-blue)' }}>
        <Check size={60} strokeWidth={3} aria-hidden />
      </span>
      <span className="sm-display" style={{ fontSize: 52 }}>
        Locked in
      </span>
      {answer && <span style={{ fontSize: 20, fontWeight: 700 }}>{answer}</span>}
      {note && (
        <span style={{ padding: '6px 12px', borderRadius: 999, background: 'var(--color-blue-tint)', color: 'var(--color-on-tint)', fontSize: 14, fontWeight: 700 }}>{note}</span>
      )}
      <span style={{ fontSize: 15, color: 'var(--color-text-muted)' }} role="status">
        {thinking > 0 ? `Watch the screen. ${thinking} ${thinking === 1 ? 'player' : 'players'} still thinking.` : 'Everyone is in. Watch the screen.'}
      </span>
    </CentreState>
  )
}

/** Timeout is dark on every phone, so it reads as a different moment. */
export function Timeout({ by, clock }: { by?: string; clock?: string }) {
  return (
    <div data-theme="arena" className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-4 px-8 text-center" role="status" aria-live="assertive">
      <span className="flex size-[120px] items-center justify-center" style={{ borderRadius: 28, border: '4px solid var(--color-text)' }}>
        <Pause size={56} fill="currentColor" strokeWidth={0} aria-hidden />
      </span>
      <span className="sm-display" style={{ fontSize: 56 }}>
        Timeout
      </span>
      <span style={{ fontSize: 17, lineHeight: 1.45, color: 'var(--color-text-2)', maxWidth: 290 }}>
        {by ? `${by} paused the game.` : 'The game is paused.'} {clock ? `The clock is stopped at ${clock} and ` : 'The clock is stopped and '}nothing counts until play resumes.
      </span>
    </div>
  )
}

/**
 * The phone's in-between state (also reached between rounds), so it stays on the ice
 * with the shell's header. The puck circles while the room catches up.
 */
export function BackOnTheIce({ jersey, room, score }: { jersey?: JerseyData; room: string; score?: number }) {
  return (
    <CentreState>
      <span className="relative flex items-center justify-center">
        <PuckLoader size={jersey ? 200 : 168} />
        {jersey && (
          <span className="absolute">
            <Jersey jersey={jersey} size={84} decorative />
          </span>
        )}
      </span>
      <span className="sm-display" style={{ fontSize: 48, lineHeight: 0.95 }}>
        Back on the ice
      </span>
      <span style={{ fontSize: 17, lineHeight: 1.45, color: 'var(--color-text-muted)', maxWidth: 300 }} role="status">
        Finding room <b className="sm-display" style={{ fontSize: 22, letterSpacing: '0.08em', color: 'var(--color-text)' }}>{room.toUpperCase()}</b>.
        {score != null ? ` Your seat and your ${score.toLocaleString('en-US')} points are kept.` : ' Your seat is kept.'}
      </span>
    </CentreState>
  )
}

/**
 * The round result. GOAL fills the phone with the lamp and flashes it like the goal
 * light; MISSED is an outline whose cross rings off the post. Either way the right
 * answer is the hero, then the stat line, how the room did and your scoreboard.
 */
export function RoundResult({
  correct,
  points,
  answer,
  detail,
  said,
  answered,
  stats,
  room,
  fastest,
  total,
  rank,
  move,
  streak,
  footer,
}: {
  correct: boolean
  points: number
  answer: string
  detail?: string
  /** Your wrong answer, shown with a cross under the right one. */
  said?: string
  /** False when you sent nothing this round. */
  answered?: boolean
  /** The season's stat line, for modes that have one. */
  stats?: StatSource
  /** How many in the room scored this round. */
  room?: { goals: number; players: number }
  fastest?: boolean
  total: number
  rank: number
  move: number
  streak: number
  footer?: ReactNode
}) {
  const goal = correct
  const tile = goal ? 'rgba(10,22,34,0.2)' : 'var(--color-panel)'
  const tagline = goal ? (fastest ? 'Fastest in the room' : streak > 2 ? `${streak} in a row` : 'Top shelf') : answered === false ? 'No shot on goal' : 'Wide of the net'
  return (
    <div
      className={`sm-round-result flex flex-1 flex-col items-stretch justify-center gap-4 text-center sm-slide-in ${goal ? 'sm-round-result--goal' : ''}`}
      style={{
        margin: '0 -16px',
        padding: '22px 18px',
        borderRadius: 'var(--radius-phone)',
        background: goal ? 'var(--color-lamp)' : 'transparent',
        color: goal ? 'var(--color-on-lamp)' : 'var(--color-text)',
        border: goal ? 'none' : '2px dashed var(--color-text-faint)',
      }}
      role="status"
    >
      <div className="flex items-center justify-center gap-3">
        <span
          className={`flex size-[64px] shrink-0 items-center justify-center rounded-full ${goal ? 'sm-stamp' : 'sm-post'}`}
          style={{ background: goal ? 'var(--color-on-lamp)' : 'transparent', color: goal ? 'var(--color-lamp)' : 'var(--color-text-2)', border: goal ? 'none' : '4px solid var(--color-text-faint)' }}
        >
          {goal ? <Check size={36} strokeWidth={3.4} aria-hidden /> : <X size={34} strokeWidth={3.4} aria-hidden />}
        </span>
        <span className="sm-stamp sm-display uppercase" style={{ fontSize: 'clamp(72px, 24vw, 104px)', lineHeight: 0.85 }}>
          {goal ? 'GOAL' : 'MISSED'}
        </span>
      </div>
      <div className="flex items-center justify-center gap-2.5">
        <span className="sm-display sm-tnum sm-pop" style={{ fontSize: 44, lineHeight: 1, padding: '4px 14px', borderRadius: 12, background: goal ? 'var(--color-on-lamp)' : 'var(--color-panel)', color: goal ? 'var(--color-lamp)' : 'var(--color-text)' }}>
          {points > 0 ? `+${points}` : points}
        </span>
        <span style={{ fontSize: 16, fontWeight: 700, opacity: 0.85, textAlign: 'left', lineHeight: 1.2, maxWidth: 150 }}>{tagline}</span>
      </div>

      <div className="flex flex-col items-center gap-1" style={{ padding: '14px 12px', borderRadius: 16, background: tile }}>
        <span className="sm-label" style={{ color: 'inherit', opacity: 0.75 }}>{goal ? 'You got it' : 'It was'}</span>
        <span className="sm-display sm-name-in" style={{ fontSize: 'clamp(30px, 10vw, 40px)', lineHeight: 0.95 }}>
          {answer}
        </span>
        {said && (
          <span className="flex items-center gap-1.5" style={{ fontSize: 15, fontWeight: 600, opacity: 0.8 }}>
            <X size={14} strokeWidth={3} aria-hidden /> You said {said}
          </span>
        )}
        {detail && <span style={{ fontSize: 15, fontWeight: 600, opacity: 0.8 }}>{detail}</span>}
        {stats && (
          <div className="mt-2 w-full">
            <StatStrip stats={stats} />
          </div>
        )}
      </div>

      {room && room.players > 1 && (
        <span className="flex items-center justify-center gap-2" style={{ fontSize: 15, fontWeight: 600 }}>
          <span className="flex gap-1" aria-hidden="true">
            {Array.from({ length: Math.min(room.players, 12) }, (_, i) => (
              <i
                key={i}
                className="block size-2.5 rounded-full"
                style={{ background: i < room.goals ? 'currentColor' : 'transparent', border: '2px solid currentColor', opacity: i < room.goals ? 1 : 0.45 }}
              />
            ))}
          </span>
          {room.goals === 0 ? 'Nobody scored' : room.goals === room.players ? 'Everyone scored' : `${room.goals} of ${room.players} scored`}
        </span>
      )}

      <div className="grid grid-cols-3 gap-2">
        {[
          { label: 'Total', value: total.toLocaleString('en-US') },
          {
            label: move > 0 ? `Up ${move}` : move < 0 ? `Down ${-move}` : 'Place',
            value: ordinal(rank),
            icon: move !== 0 ? <Triangle size={14} fill="currentColor" strokeWidth={0} aria-hidden style={move < 0 ? { transform: 'rotate(180deg)' } : undefined} /> : null,
          },
          { label: 'Streak', value: String(streak) },
        ].map((t) => (
          <span key={t.label} className="flex flex-col items-center gap-0.5" style={{ padding: '10px 6px', borderRadius: 14, background: tile }}>
            <span className="sm-display sm-tnum flex items-center gap-1" style={{ fontSize: 30, lineHeight: 1 }}>
              {t.icon}
              {t.value}
            </span>
            <span style={{ fontSize: 13, fontWeight: 700, opacity: 0.8 }}>{t.label}</span>
          </span>
        ))}
      </div>
      {footer}
    </div>
  )
}

// ─── Two-way picks ────────────────────────────────────────────────────────────

export function BigPick({
  label,
  icon,
  picked,
  dim,
  onClick,
  disabled,
}: {
  label: string
  icon: 'left' | 'right' | 'up' | 'down'
  picked: boolean
  dim: boolean
  onClick: () => void
  disabled?: boolean
}) {
  const Icon = { left: ArrowLeft, right: ArrowRight, up: ArrowUp, down: ArrowDown }[icon]
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={picked}
      className="flex flex-1 flex-col items-center justify-center gap-2"
      style={{
        minHeight: 140,
        borderRadius: 20,
        border: `3px solid ${picked ? 'var(--color-blue)' : 'var(--color-text)'}`,
        background: picked ? 'var(--color-blue)' : 'var(--color-panel)',
        color: picked ? 'var(--color-on-blue)' : 'var(--color-text)',
        opacity: dim ? 0.45 : 1,
        cursor: disabled ? 'default' : 'pointer',
      }}
    >
      <Icon size={48} strokeWidth={2.6} aria-hidden />
      <span className="sm-display" style={{ fontSize: 44 }}>
        {label}
      </span>
      {picked && (
        <span className="flex items-center gap-1" style={{ fontSize: 14, fontWeight: 700 }}>
          <Check size={15} strokeWidth={3} aria-hidden /> Locked in
        </span>
      )}
    </button>
  )
}

// ─── Career buzz ──────────────────────────────────────────────────────────────

export function BuzzButton({ onBuzz, worth, disabled }: { onBuzz: () => void; worth: number; disabled?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-5">
      <div className="text-center">
        <div style={{ fontSize: 16, color: 'var(--color-text-muted)' }}>Know him? A buzz now is worth</div>
        <div className="sm-display sm-tnum" style={{ fontSize: 72, lineHeight: 1 }}>
          {worth}
        </div>
      </div>
      <button
        type="button"
        onClick={onBuzz}
        disabled={disabled}
        className="flex flex-col items-center justify-center gap-1"
        style={{
          width: 280,
          height: 280,
          borderRadius: '50%',
          border: '10px solid var(--color-panel)',
          boxShadow: '0 0 0 6px var(--color-lamp)',
          background: 'var(--color-lamp)',
          color: 'var(--color-on-lamp)',
          cursor: disabled ? 'default' : 'pointer',
          opacity: disabled ? 0.45 : 1,
        }}
      >
        <span className="sm-display" style={{ fontSize: 84, lineHeight: 0.9, letterSpacing: 2 }}>
          BUZZ
        </span>
        <span style={{ fontSize: 15, fontWeight: 600 }}>Pauses the reveal</span>
      </button>
      <span style={{ fontSize: 14, lineHeight: 1.45, color: 'var(--color-text-muted)', maxWidth: 300, textAlign: 'center' }}>
        One answer per buzz. A wrong one sits you out for 10 seconds.
      </span>
    </div>
  )
}

export function InTheBox({ seconds, last }: { seconds: number; last?: string }) {
  const C = 2 * Math.PI * 86
  return (
    <CentreState>
      <svg width="200" height="200" viewBox="0 0 200 200" role="img" aria-label={`${seconds} seconds until you can buzz again`}>
        <circle cx="100" cy="100" r="86" fill="none" stroke="var(--color-line)" strokeWidth="12" />
        <circle cx="100" cy="100" r="86" fill="none" stroke="var(--color-text)" strokeWidth="12" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - seconds / 10)} transform="rotate(-90 100 100)" className="sm-clock__fill" />
        <text x="100" y="122" textAnchor="middle" className="sm-clock__num" fontSize="72">
          0:{String(seconds).padStart(2, '0')}
        </text>
      </svg>
      <span className="sm-display flex items-center gap-2" style={{ fontSize: 40 }}>
        <Lock size={30} strokeWidth={2.6} aria-hidden /> In the box
      </span>
      <span style={{ fontSize: 16, lineHeight: 1.45, color: 'var(--color-text-muted)', maxWidth: 280 }}>
        {last ? `${last} wasn’t it. ` : 'Wrong buzz. '}You can buzz again when the clock runs out.
      </span>
    </CentreState>
  )
}

export function FloorBanner({ name, jersey }: { name: string; jersey: JerseyData }) {
  return (
    <div className="flex items-center gap-2.5" role="status" style={{ padding: '10px 14px', borderRadius: 12, background: 'var(--color-inverse)', color: 'var(--color-on-inverse)', fontSize: 15 }}>
      <Jersey jersey={jersey} size={28} decorative />
      <span>
        <b>{name}</b> has the floor
      </span>
    </div>
  )
}

// ─── Full time ────────────────────────────────────────────────────────────────

/** The phone at full time: your placing, your numbers, the table, and the rematch for the captain. */
export function FinalBoard({
  players,
  history,
  myId,
  modeName,
  captainName,
  onRematch,
  onSettings,
}: {
  players: Player[]
  history: QuestionResult[]
  myId: string
  modeName: string
  captainName?: string
  onRematch?: () => void
  onSettings?: () => void
}) {
  const rows = ranked(players)
  const me = players.find((p) => p.id === myId)
  const place = rows.findIndex((p) => p.id === myId) + 1
  const mine = playerSummary(history, myId)
  const winner = rows[0]
  return (
    <>
      <section className="flex flex-col items-center gap-3 py-4 text-center" aria-label="Your result">
        <span className="sm-label">Full time · {modeName}</span>
        {me && <Jersey jersey={jerseyFor(me)} name={me.name} size={140} />}
        <span className="phone-hero uppercase">{place > 0 ? ordinal(place) : '–'}</span>
        <span style={{ fontSize: 17, color: 'var(--color-text-2)' }}>{winner && winner.id === myId ? 'You win' : winner ? `${winner.name} wins` : ''}</span>
        <div className="mt-1 grid w-full grid-cols-3 gap-2">
          {[
            [me?.score.toLocaleString('en-US') ?? '0', 'points'],
            [`${mine.correct}/${history.length}`, 'goals'],
            [String(longestStreak(history, myId)), 'best streak'],
          ].map(([v, l]) => (
            <div key={l} className="flex flex-col" style={{ padding: '10px 8px', borderRadius: 14, background: 'var(--color-panel)' }}>
              <span className="phone-score sm-tnum">{v}</span>
              <span style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>{l}</span>
            </div>
          ))}
        </div>
      </section>
      <section className="flex flex-col gap-2" aria-label="Final standings">
        <span className="sm-label">Standings</span>
        <div style={{ fontSize: 16 }}>
          <Standings rows={rows.map((p) => ({ id: p.id, name: p.id === myId ? `${p.name} · you` : p.name, score: p.score }))} />
        </div>
      </section>
      <div className="mt-auto flex flex-col gap-2.5">
        {onRematch ? (
          <>
            {onSettings && (
              <button type="button" className="sm-btn sm-btn--secondary sm-btn--block" onClick={onSettings}>
                <Settings size={18} strokeWidth={2} aria-hidden /> Edit settings
              </button>
            )}
            <button type="button" className="sm-btn sm-btn--inverse sm-btn--block" onClick={onRematch}>
              <RotateCcw size={22} strokeWidth={2.5} aria-hidden /> Rematch
            </button>
          </>
        ) : (
          <p className="m-0 text-center" style={{ fontSize: 15, color: 'var(--color-text-muted)' }} role="status">
            {captainName ? `Waiting for ${captainName} to start a rematch` : 'Waiting for a rematch'}
          </p>
        )}
      </div>
    </>
  )
}
