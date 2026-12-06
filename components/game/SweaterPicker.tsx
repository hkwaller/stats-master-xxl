'use client'

import { Minus, Plus } from 'lucide-react'
import { useId, useState } from 'react'
import type { Jersey as JerseyData } from '@/types/game'
import { JERSEY_COLOURS, JERSEY_NUMBER_MAX, JERSEY_NUMBER_MIN, JERSEY_PATTERNS, nextFreeNumber, toCurrentPalette } from '@/lib/jersey'
import { Jersey } from './Jersey'

/**
 * Center Ice "SweaterPicker": six pattern tiles in the current colours, nine body
 * swatches, nine trim swatches (the body colour disabled) and a number stepper.
 * Numbers other players wear are skipped; the trim never matches the body.
 * Used on the phone (data-theme="ice"). The big preview lives on the page.
 */
export function SweaterPicker({
  jersey: raw,
  onChange,
  taken,
  takenBy,
}: {
  jersey: JerseyData
  onChange: (next: JerseyData) => void
  taken: ReadonlySet<number>
  /** "4 Sara · 9 Mia": shown under the number so players know what's gone. */
  takenBy?: string
}) {
  const jersey = toCurrentPalette(raw)
  const numberId = useId()
  const [numberDraft, setNumberDraft] = useState<string | null>(null)
  const set = (patch: Partial<JerseyData>) => onChange({ ...jersey, ...patch })

  function pickBody(hex: string) {
    // Keep the pattern visible: a body that matches the trim swaps the trim out.
    if (hex === jersey.trim) set({ body: hex, trim: hex === '#FFFFFF' ? '#0A1622' : '#FFFFFF' })
    else set({ body: hex })
  }

  function step(direction: 1 | -1) {
    setNumberDraft(null)
    const start = jersey.number + direction
    const wrapped = start > JERSEY_NUMBER_MAX ? JERSEY_NUMBER_MIN : start < JERSEY_NUMBER_MIN ? JERSEY_NUMBER_MAX : start
    set({ number: nextFreeNumber(wrapped, taken, direction) })
  }

  function numberError(value: string) {
    if (!value) return null
    const number = Number(value)
    if (!/^\d{1,2}$/.test(value) || number < JERSEY_NUMBER_MIN || number > JERSEY_NUMBER_MAX) {
      return `Enter a number from ${JERSEY_NUMBER_MIN} to ${JERSEY_NUMBER_MAX}.`
    }
    return taken.has(number) ? `${number} is taken in this room.` : null
  }

  const error = numberDraft === null ? null : numberError(numberDraft)
  const patternLabel = JERSEY_PATTERNS.find((p) => p.id === jersey.pattern)?.label ?? ''
  const bodyLabel = JERSEY_COLOURS.find((c) => c.hex === jersey.body)?.label ?? ''
  const trimLabel = JERSEY_COLOURS.find((c) => c.hex === jersey.trim)?.label ?? ''
  const labelStyle = { fontSize: 14, fontWeight: 700, color: 'var(--color-text-2)' } as const

  return (
    <div className="flex flex-col gap-5">
      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="mb-2 p-0" style={labelStyle}>
          Pattern · {patternLabel}
        </legend>
        <div className="flex justify-between gap-1">
          {JERSEY_PATTERNS.map((p) => {
            const selected = p.id === jersey.pattern
            return (
              <button
                key={p.id}
                type="button"
                aria-label={p.label}
                aria-pressed={selected}
                onClick={() => set({ pattern: p.id })}
                className="flex items-center justify-center"
                style={{
                  width: 52,
                  height: 52,
                  padding: 2,
                  borderRadius: 12,
                  border: `2px solid ${selected ? 'var(--color-text)' : 'var(--color-line)'}`,
                  background: 'var(--color-panel)',
                  cursor: 'pointer',
                }}
              >
                <Jersey jersey={{ ...jersey, pattern: p.id }} size={42} decorative />
              </button>
            )
          })}
        </div>
      </fieldset>

      <Swatches label={`Body · ${bodyLabel}`} value={jersey.body} onPick={pickBody} />
      <Swatches label={`Trim · ${trimLabel} · not the body colour`} value={jersey.trim} block={jersey.body} onPick={(hex) => set({ trim: hex })} />

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <label htmlFor={numberId} style={labelStyle}>
              Number
            </label>
            <span style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
              {error ?? `${jersey.number} is free in this room`}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button type="button" aria-label="Lower number" onClick={() => step(-1)} className="flex items-center justify-center" style={stepBtn}>
              <Minus size={22} strokeWidth={2.6} aria-hidden />
            </button>
            <input
              id={numberId}
              type="text"
              inputMode="numeric"
              value={numberDraft ?? jersey.number}
              onChange={(event) => {
                const value = event.currentTarget.value
                setNumberDraft(value)
                if (value && !numberError(value)) set({ number: Number(value) })
              }}
              onBlur={() => setNumberDraft(null)}
              aria-invalid={Boolean(error)}
              className="sm-display sm-tnum text-center"
              style={{
                width: 64,
                height: 48,
                fontSize: 36,
                background: 'transparent',
                border: error ? '2px solid var(--color-lamp)' : '2px solid transparent',
                borderRadius: 10,
                color: 'var(--color-text)',
              }}
            />
            <button type="button" aria-label="Higher number" onClick={() => step(1)} className="flex items-center justify-center" style={stepBtn}>
              <Plus size={22} strokeWidth={2.6} aria-hidden />
            </button>
          </div>
        </div>
        {takenBy && <span style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>Taken in this room: {takenBy}</span>}
      </div>
    </div>
  )
}

const stepBtn = {
  width: 48,
  height: 48,
  borderRadius: 12,
  border: '1px solid var(--color-line-strong)',
  background: 'var(--color-panel)',
  color: 'var(--color-text)',
  cursor: 'pointer',
} as const

function Swatches({ label, value, block, onPick }: { label: string; value: string; block?: string; onPick: (hex: string) => void }) {
  return (
    <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
      <legend className="mb-2 p-0" style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text-2)' }}>
        {label}
      </legend>
      <div className="grid grid-cols-9 justify-items-center gap-0.5" role="radiogroup">
        {JERSEY_COLOURS.map((c) => {
          const selected = c.hex === value
          const blocked = c.hex === block
          return (
            <button
              key={c.hex}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={blocked ? `${c.label}, same as body` : c.label}
              disabled={blocked}
              onClick={() => onPick(c.hex)}
              style={{
                width: '100%',
                maxWidth: 40,
                aspectRatio: '1',
                padding: 0,
                borderRadius: '50%',
                background: c.hex,
                border: '2px solid var(--color-line-strong)',
                boxShadow: selected ? 'inset 0 0 0 3px var(--color-ground), 0 0 0 3px var(--color-text)' : 'none',
                opacity: blocked ? 0.25 : 1,
                cursor: blocked ? 'not-allowed' : 'pointer',
              }}
            />
          )
        })}
      </div>
    </fieldset>
  )
}
