import { ImageResponse } from 'next/og'

export const alt = 'Stats Master - Multiplayer NHL Stats Trivia'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

// Center Ice arena colours (app/center-ice.css).
const ARENA = '#0a1622'
const PANEL = '#13263a'
const TEXT = '#f2f6f9'
const MUTED = '#9fb2c4'
const LAMP = '#e8333a'
const RINK_RED = 'rgba(232,51,58,0.2)'
const RINK_BLUE = 'rgba(47,111,228,0.26)'
const BOARDS = 'rgba(242,246,249,0.1)'

// The Center Ice sweater (components/game/Jersey.tsx).
const BODY = 'M34 8 L44 5 Q50 11 56 5 L66 8 Q83 13 97 60 L84 66 L74 36 L74 96 L26 96 L26 36 L16 66 L3 60 Q17 13 34 8 Z'

function Sweater({ body, trim, number }: { body: string; trim: string; number: number }) {
  return (
    <div style={{ display: 'flex', position: 'relative', width: 170, height: 170 }}>
      <svg width="170" height="170" viewBox="0 0 100 100">
        <path d={BODY} fill={body} />
        <path d="M97 60 L84 66 M3 60 L16 66" stroke={trim} strokeWidth={6} />
        <path d="M44 5 Q50 11 56 5" fill="none" stroke={trim} strokeWidth={3.5} />
      </svg>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 58, display: 'flex', justifyContent: 'center', fontSize: 50, fontWeight: 800, color: trim }}>{number}</div>
    </div>
  )
}

/**
 * The share card: the dark arena with a faint rink, the wordmark, the promise and
 * three sweaters. Satori has no access to next/font here, so it leans on weight.
 */
export default function OpengraphImage() {
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', background: ARENA, color: TEXT, padding: '64px 72px' }}>
      <svg width="1200" height="630" viewBox="-60 -100 2120 1050" style={{ position: 'absolute', left: 0, top: 0 }}>
        <rect x="0" y="0" width="2000" height="850" rx="280" fill="none" stroke={BOARDS} strokeWidth="8" />
        <path d="M750 0 V850 M1250 0 V850" stroke={RINK_BLUE} strokeWidth="16" />
        <path d="M1000 0 V850" stroke={RINK_RED} strokeWidth="16" />
        <circle cx="1000" cy="425" r="150" fill="none" stroke={RINK_BLUE} strokeWidth="6" />
        <circle cx="310" cy="205" r="150" fill="none" stroke={RINK_RED} strokeWidth="6" />
        <circle cx="310" cy="645" r="150" fill="none" stroke={RINK_RED} strokeWidth="6" />
        <circle cx="1690" cy="205" r="150" fill="none" stroke={RINK_RED} strokeWidth="6" />
        <circle cx="1690" cy="645" r="150" fill="none" stroke={RINK_RED} strokeWidth="6" />
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', flex: 1 }}>
        <div style={{ display: 'flex', fontSize: 40, fontWeight: 800, letterSpacing: '0.02em' }}>STATS MASTER</div>
        <div style={{ display: 'flex', flexDirection: 'column', fontSize: 92, lineHeight: 0.92, fontWeight: 800 }}>
          <span>KNOW HOCKEY.</span>
          <span>PICK YOUR SWEATER.</span>
          <span style={{ color: LAMP }}>NAME THE PLAYER.</span>
        </div>
        <div style={{ display: 'flex', alignSelf: 'flex-start', background: PANEL, color: MUTED, borderRadius: 999, padding: '12px 24px', fontSize: 26 }}>
          Real NHL stat lines · 1917–2025 · Free
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 4 }}>
        <Sweater body="#E8333A" trim="#FFFFFF" number={9} />
        <Sweater body="#2F6FE4" trim="#F2C14E" number={19} />
        <Sweater body="#F28C28" trim="#0A1622" number={87} />
      </div>
    </div>,
    { ...size },
  )
}
