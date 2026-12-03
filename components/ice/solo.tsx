'use client'

import { useEffect, useState } from 'react'

// Daily challenge helpers: the countdown to the next puck, the leaderboard tabs and
// today's date.

function untilMidnightUtc(now: number) {
  const d = new Date(now)
  const next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1)
  const s = Math.max(0, Math.floor((next - now) / 1000))
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`
}

/** "Next puck drops in 14:22:05": the next daily challenge, at midnight UTC. */
export function NextPuck({ inline = false }: { inline?: boolean }) {
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => {
    setNow(Date.now())
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])
  const time = now === null ? '··:··:··' : untilMidnightUtc(now)
  if (inline)
    return (
      <div className="flex items-baseline justify-between gap-3" style={{ paddingTop: 12, borderTop: '1px solid var(--color-line)' }}>
        <span style={{ fontSize: 14, color: 'var(--color-text-muted)' }}>Next puck drops in</span>
        <span className="sm-display sm-tnum" style={{ fontSize: 28, lineHeight: 1, color: 'var(--color-text-2)' }} aria-live="off">
          {time}
        </span>
      </div>
    )
  return (
    <div className="flex flex-col gap-1" style={{ padding: 16, borderRadius: 16, background: 'var(--color-panel)' }}>
      <span style={{ fontSize: 14, color: 'var(--color-text-muted)' }}>Next puck drops in</span>
      <span className="sm-display sm-tnum" style={{ fontSize: 48, lineHeight: 1 }} aria-live="off">
        {time}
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
