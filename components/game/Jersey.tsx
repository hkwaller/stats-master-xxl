import { useId } from 'react'
import type { Jersey as JerseyData, JerseyPattern } from '@/types/game'
import { toCurrentPalette } from '@/lib/jersey'

// Center Ice sweater (design system "Sweater"): a long-sleeved hockey sweater in a
// 100 × 100 box, pattern clipped to the body, trim cuffs and collar, the number on
// the chest in trim with a body-coloured outline so it reads on any pattern.
const BODY = 'M34 8 L44 5 Q50 11 56 5 L66 8 Q83 13 97 60 L84 66 L74 36 L74 96 L26 96 L26 36 L16 66 L3 60 Q17 13 34 8 Z'

function Pattern({ pattern, trim }: { pattern: JerseyPattern; trim: string }) {
  switch (pattern) {
    case 'hoops':
      return (
        <>
          <rect x="0" y="64" width="100" height="7" />
          <rect x="0" y="76" width="100" height="4" />
          <rect x="0" y="85" width="100" height="7" />
          <rect x="0" y="30" width="100" height="5" />
          <path d="M74 52 L97 40 M26 52 L3 40" fill="none" stroke={trim} strokeWidth="4" />
        </>
      )
    case 'yoke':
      return <path d="M0 0 H100 V26 Q50 34 0 26 Z" />
    case 'sleeves':
      return <path d="M75 59 L98 47 M72 52 L95 40 M25 59 L2 47 M28 52 L5 40" fill="none" stroke={trim} strokeWidth="5" />
    case 'sash':
      return <path d="M22 10 L34 4 L90 100 L76 100 Z" />
    case 'chevron':
      return <path d="M18 58 L50 76 L82 58 L82 66 L50 84 L18 66 Z" />
    default:
      return null
  }
}

/**
 * The player's sweater, shown wherever a player appears. Pass `decorative` when the
 * name is printed beside it so screen readers don't hear it twice. The sweater
 * never carries the captain's C, a photo or a logo.
 */
export function Jersey({
  jersey,
  name,
  size = 64,
  decorative = false,
}: {
  jersey: JerseyData
  /** Used only for the accessible label. */
  name?: string
  size?: number
  decorative?: boolean
  /** @deprecated Center Ice sweaters never print the name. */
  showName?: boolean
}) {
  const clipId = useId()
  const { body, trim, number, pattern } = toCurrentPalette(jersey)
  const label = `${name ? `${name}, ` : ''}sweater number ${number}, ${pattern}`

  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      style={{ flexShrink: 0, display: 'block' }}
      {...(decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label })}
    >
      <defs>
        <clipPath id={clipId}>
          <path d={BODY} />
        </clipPath>
      </defs>
      <path d={BODY} fill={body} />
      <g clipPath={`url(#${clipId})`} fill={trim}>
        <Pattern pattern={pattern} trim={trim} />
      </g>
      <path d="M97 60 L84 66 M3 60 L16 66" stroke={trim} strokeWidth="6" />
      <path d="M44 5 Q50 11 56 5" fill="none" stroke={trim} strokeWidth="3.5" strokeLinecap="round" />
      <path d={BODY} fill="none" stroke="rgba(120,138,156,0.55)" strokeWidth="1.5" strokeLinejoin="round" />
      <text
        x="50"
        y="57"
        textAnchor="middle"
        fontFamily="var(--font-display), 'Barlow Condensed', sans-serif"
        fontWeight="800"
        fontSize="30"
        fill={trim}
        stroke={body}
        strokeWidth="3"
        paintOrder="stroke"
      >
        {number}
      </text>
    </svg>
  )
}

export { Jersey as Sweater }
