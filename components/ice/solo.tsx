'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { Check, X } from 'lucide-react'
import { RinkBackground } from './RinkBackground'

// Solo play (daily challenge and practice): ice theme, phone first.

/** Page root for solo screens: ice ground, the rink standing up, a phone column. */
export function SoloShell({ children }: { children: ReactNode }) {
  return (
    <main data-theme="ice" className="sm-has-rink min-h-dvh">
      <div className="sm-phone" style={{ gap: 18 }}>
        {children}
      </div>
      <RinkBackground fixed />
    </main>
  )
}

export type ShotState = 'goal' | 'miss' | 'current' | 'open'

/**
 * Ten slots, one per shot. A goal is a filled lamp slot with a tick, a miss an
 * outlined slot with a cross, the current shot a dark outline: never colour alone.
 */
export function ShotTracker({ shots, total = 10 }: { shots: ShotState[]; total?: number }) {
  const label = shots
    .slice(0, total)
    .map((s, i) => `shot ${i + 1} ${s === 'goal' ? 'goal' : s === 'miss' ? 'saved' : s === 'current' ? 'on now' : 'to come'}`)
    .join(', ')
  return (
    <ol className="m-0 flex list-none gap-1.5 p-0" aria-label={`Shots: ${label}`}>
      {Array.from({ length: total }, (_, i) => {
        const s = shots[i] ?? 'open'
        return (
          <li
            key={i}
            aria-hidden="true"
            className="flex flex-1 items-center justify-center"
            style={{
              height: 30,
              borderRadius: 8,
              background: s === 'goal' ? 'var(--color-lamp)' : 'transparent',
              color: s === 'goal' ? 'var(--color-on-lamp)' : 'var(--color-text-2)',
              border: `2px ${s === 'open' ? 'dashed' : 'solid'} ${
                s === 'goal' ? 'var(--color-lamp)' : s === 'current' ? 'var(--color-text)' : s === 'miss' ? 'var(--color-text-faint)' : 'var(--color-line-strong)'
              }`,
            }}
          >
            {s === 'goal' && <Check size={16} strokeWidth={3} />}
            {s === 'miss' && <X size={16} strokeWidth={3} />}
          </li>
        )
      })}
    </ol>
  )
}

/** A dark pill with a streak call-out: "2 in a row · one more for a hat trick". */
export function StreakPill({ children }: { children: ReactNode }) {
  return (
    <span className="self-start" role="status" style={{ padding: '6px 12px', borderRadius: 999, background: 'var(--color-inverse)', color: 'var(--color-on-inverse)', fontSize: 14, fontWeight: 700 }}>
      {children}
    </span>
  )
}

/** Speed bonus label and an 8px lamp bar that drains. */
export function SpeedBar({ bonus, fraction }: { bonus: number; fraction: number }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-between" style={{ fontSize: 14, fontWeight: 600 }}>
        <span style={{ color: 'var(--color-text-muted)' }}>Speed bonus</span>
        <span className="sm-tnum">+{bonus}</span>
      </div>
      <div style={{ height: 8, borderRadius: 999, background: 'var(--color-line)', overflow: 'hidden' }} aria-hidden="true">
        <div style={{ width: `${Math.max(0, Math.min(1, fraction)) * 100}%`, height: '100%', borderRadius: 999, background: 'var(--color-lamp)' }} />
      </div>
    </div>
  )
}

function untilMidnightUtc(now: number) {
  const d = new Date(now)
  const next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1)
  const s = Math.max(0, Math.floor((next - now) / 1000))
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`
}

/** "Next puck drops in 14:22:05": the next daily challenge, at midnight UTC. */
export function NextPuck() {
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => {
    setNow(Date.now())
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])
  return (
    <div className="flex flex-col gap-1" style={{ padding: 16, borderRadius: 16, background: 'var(--color-panel)' }}>
      <span style={{ fontSize: 14, color: 'var(--color-text-muted)' }}>Next puck drops in</span>
      <span className="sm-display sm-tnum" style={{ fontSize: 48, lineHeight: 1 }} aria-live="off">
        {now === null ? '··:··:··' : untilMidnightUtc(now)}
      </span>
      <span style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>One shot a day. Same player for everyone.</span>
    </div>
  )
}

/** Period tabs on a track, the selected tab flipped to inverse. */
export function Tabs<T extends string>({ tabs, value, onChange, label }: { tabs: { id: T; label: string }[]; value: T; onChange: (id: T) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex" style={{ padding: 4, borderRadius: 12, background: 'var(--color-track)' }}>
      {tabs.map((t) => {
        const sel = t.id === value
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={sel}
            onClick={() => onChange(t.id)}
            className="flex-1"
            style={{
              minHeight: 44,
              borderRadius: 9,
              border: 0,
              background: sel ? 'var(--color-inverse)' : 'transparent',
              color: sel ? 'var(--color-on-inverse)' : 'var(--color-text-2)',
              font: '700 14px var(--font-body)',
              cursor: 'pointer',
            }}
          >
            {t.label}
          </button>
        )
      })}
    </div>
  )
}

/** Today's UTC date, "Thu 3 Dec". Rendered on the client so a static page stays current. */
export function TodayLabel() {
  const [label, setLabel] = useState('')
  useEffect(() => {
    setLabel(new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(',', ''))
  }, [])
  return <span style={{ fontSize: 14, color: 'var(--color-text-muted)' }}>{label}</span>
}
