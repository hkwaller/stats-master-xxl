'use client'

import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Check, Minus, Plus } from 'lucide-react'
import type { DifficultyTier } from '@/types/game'
import { DECADES, eraSummary } from '@/lib/room-view'

export { DECADES, eraSummary }

// ─── Button ───────────────────────────────────────────────────────────────────
// Primary is the goal lamp (one per screen, the action that moves the game on).
// Secondary is outlined body text. Inverse is a strong action that is not the lamp.

export interface IceButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'inverse'
  /** md: 60px (phone, setup). lg: 72px (TV). */
  size?: 'md' | 'lg'
  icon?: ReactNode
  /** Icon-only 52px square; pass aria-label. */
  iconOnly?: boolean
  block?: boolean
}

export function IceButton({
  variant = 'primary',
  size = 'md',
  icon,
  iconOnly = false,
  block = false,
  className = '',
  children,
  type = 'button',
  ...rest
}: IceButtonProps) {
  const cls = [
    'sm-btn',
    `sm-btn--${variant}`,
    size === 'lg' && variant !== 'secondary' ? 'sm-btn--lg' : '',
    iconOnly ? 'sm-btn--icon' : '',
    block ? 'sm-btn--block' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <button type={type} className={cls} {...rest}>
      {children}
      {icon}
    </button>
  )
}

// ─── Toggle ───────────────────────────────────────────────────────────────────

export function Toggle({
  title,
  description,
  checked,
  onChange,
  disabled,
}: {
  title: string
  description?: string
  checked: boolean
  onChange: (on: boolean) => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      className="sm-toggle"
      onClick={() => onChange(!checked)}
    >
      <span className="sm-toggle__text">
        <span className="sm-toggle__title">{title}</span>
        {description && <span className="sm-toggle__desc">{description}</span>}
      </span>
      <span className="sm-toggle__word" aria-hidden="true">
        {checked ? 'On' : 'Off'}
      </span>
      <span className="sm-toggle__track" aria-hidden="true">
        <span className="sm-toggle__knob" />
      </span>
    </button>
  )
}

// ─── Stepper ──────────────────────────────────────────────────────────────────

export function Stepper({
  value,
  min,
  max,
  onChange,
  label,
  lessLabel,
  moreLabel,
  quickPicks,
}: {
  value: number
  min: number
  max: number
  onChange: (n: number) => void
  label: string
  lessLabel: string
  moreLabel: string
  quickPicks?: number[]
}) {
  return (
    <div className="flex flex-wrap items-center gap-4" role="group" aria-label={label}>
      <div className="sm-stepper">
        <button type="button" aria-label={lessLabel} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>
          <Minus size={22} strokeWidth={2.6} aria-hidden />
        </button>
        <output className="sm-stepper__value" aria-live="polite">
          {value}
        </output>
        <button type="button" aria-label={moreLabel} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>
          <Plus size={22} strokeWidth={2.6} aria-hidden />
        </button>
      </div>
      {quickPicks && (
        <div className="sm-quick">
          {quickPicks.map((n) => (
            <button key={n} type="button" aria-pressed={value === n} onClick={() => onChange(n)}>
              {n}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// ─── Segmented ────────────────────────────────────────────────────────────────

export interface SegmentedOption<T extends string> {
  id: T
  label: string
  sub?: string
  icon?: ReactNode
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: SegmentedOption<T>[]
  value: T
  onChange: (id: T) => void
  label: string
}) {
  return (
    <div className="sm-seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={value === o.id} onClick={() => onChange(o.id)}>
          {o.icon}
          <span>
            {o.label}
            {o.sub && <small>{o.sub}</small>}
          </span>
        </button>
      ))}
    </div>
  )
}

/** Square option tiles for more than three short choices (Compare stat). */
export function OptionTiles<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { id: T; label: string; sub?: string }[]
  value: T
  onChange: (id: T) => void
  label: string
}) {
  return (
    <div className="sm-tiles" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={value === o.id} onClick={() => onChange(o.id)}>
          {o.label}
          {o.sub && <small>{o.sub}</small>}
        </button>
      ))}
    </div>
  )
}

/** Option cards with a radio dot, for choices that need a picture (stats reveal). */
export function OptionCards<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { id: T; label: string; sub: string; picture?: ReactNode }[]
  value: T
  onChange: (id: T) => void
  label: string
}) {
  return (
    <div className="sm-optcards" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={value === o.id} className="sm-optcard" onClick={() => onChange(o.id)}>
          <span className="sm-optcard__top">
            <span className="sm-optcard__dot" aria-hidden="true" />
            {o.label}
          </span>
          {o.picture}
          <span className="sm-optcard__sub">{o.sub}</span>
        </button>
      ))}
    </div>
  )
}

// ─── TierCard ─────────────────────────────────────────────────────────────────

export const TIER_INFO: Record<DifficultyTier, { name: string; range: string; bars: number }> = {
  easy: { name: 'Easy', range: '140+', bars: 1 },
  medium: { name: 'Medium', range: '120–139', bars: 2 },
  hard: { name: 'Hard', range: '100–119', bars: 3 },
  expert: { name: 'Expert', range: '70–99', bars: 4 },
}

export function TierCard({
  tier,
  base,
  checked,
  onChange,
}: {
  tier: DifficultyTier
  /** Base score for a correct answer in this tier (Classic only). */
  base?: number
  checked: boolean
  onChange: (on: boolean) => void
}) {
  const info = TIER_INFO[tier]
  return (
    <button type="button" role="checkbox" aria-checked={checked} className="sm-tier" onClick={() => onChange(!checked)}>
      <span className="sm-tier__top">
        <span className="sm-tier__bars" aria-hidden="true">
          {[6, 10, 14, 18].map((h, i) => (
            <span key={h} className={i < info.bars ? 'on' : ''} style={{ height: h }} />
          ))}
        </span>
        <span className="sm-tier__box" aria-hidden="true">
          <Check strokeWidth={3.5} />
        </span>
      </span>
      <span className="sm-tier__name">{info.name}</span>
      <span className="sm-tier__meta">
        {info.range} pts
        {base != null && (
          <>
            {' '}
            · <b>{base}</b> base
          </>
        )}
      </span>
    </button>
  )
}

// ─── EraTimeline ──────────────────────────────────────────────────────────────


export function EraTimeline({
  value,
  onToggle,
  onAll,
  onModern,
  label = 'Eras',
}: {
  value: number[]
  onToggle: (decade: number) => void
  onAll: () => void
  onModern: () => void
  label?: string
}) {
  const on = new Set(value)
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="sm-label">
          {label} · <span style={{ textTransform: 'none', letterSpacing: 0 }}>{eraSummary(value)}</span>
        </span>
        <span className="flex gap-1">
          <button type="button" className="sm-textbtn" onClick={onAll}>
            All
          </button>
          <button type="button" className="sm-textbtn" onClick={onModern}>
            1980 onwards
          </button>
        </span>
      </div>
      <div className="sm-eras">
        {DECADES.map((d) => {
          const picked = on.has(d)
          const cls = [
            'sm-era',
            picked && on.has(d - 10) ? 'sm-era--join-l' : '',
            picked && on.has(d + 10) ? 'sm-era--join-r' : '',
          ]
            .filter(Boolean)
            .join(' ')
          return (
            <button key={d} type="button" role="checkbox" aria-checked={picked} aria-label={`${d}s`} className={cls} onClick={() => onToggle(d)}>
              <span className="sm-era__bar" aria-hidden="true" />
              <span aria-hidden="true">’{String(d).slice(2)}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
