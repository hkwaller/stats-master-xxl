'use client'

import { Pause } from 'lucide-react'
import type { Question } from '@/types/game'
import { CAREER_SCORE_TIERS } from '@/types/game'
export { careerWorth } from '@/lib/room-view'

// Career's stat sheet: one row per season, earliest first, PTS in lamp text.
// Past `fold` rows the oldest seasons fold into one summary row, so a 25-season
// career never scrolls.

/** The grid the table and any footer row share: season, optional team, then five stat columns. */
export const careerCols = (seasonCol = '1.4fr', showTeam = true) => `${seasonCol}${showTeam ? ' 1fr' : ''} 1fr 1fr 1fr 1fr 1.2fr`

/** What a row needs; the daily challenge sends these numbers without the player's name. */
export type CareerRow = Pick<Question, 'seasonId' | 'season' | 'gamesPlayed' | 'goals' | 'assists' | 'points' | 'penaltyMinutes'> & { teamAbbrevs?: string }

export const BANDS = [CAREER_SCORE_TIERS.tier1, CAREER_SCORE_TIERS.tier2, CAREER_SCORE_TIERS.tier3, CAREER_SCORE_TIERS.tier4]

/** Four bands (150, 100, 75, 50) filling as the career unfolds. */
export function WorthBands({ shown, total, size = 'tv' }: { shown: number; total: number; size?: 'tv' | 'phone' }) {
  const f = total > 0 ? shown / total : 0
  return (
    <div className="flex gap-1.5" style={{ height: size === 'tv' ? 40 : 10 }} aria-hidden="true">
      {BANDS.map((pts, i) => {
        const start = i * 0.25
        const fill = Math.max(0, Math.min(1, (f - start) / 0.25))
        const current = f > start && f <= start + 0.25
        return (
          <div key={pts} className="relative flex-1 overflow-hidden" style={{ borderRadius: size === 'tv' ? 8 : 999, background: size === 'tv' ? 'var(--color-panel)' : 'var(--color-line)' }}>
            <div className="absolute inset-y-0 left-0" style={{ width: `${fill * 100}%`, background: current ? 'var(--color-lamp)' : 'var(--color-text-faint)' }} />
            {size === 'tv' && (
              <div className="absolute inset-0 flex items-center justify-center sm-tnum" style={{ fontSize: 18, fontWeight: 800, color: current ? 'var(--color-on-lamp)' : 'var(--color-text-muted)' }}>
                {pts}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

export function CareerTable({
  seasons,
  shown,
  showYears,
  showTeam,
  size = 'tv',
  fold = 12,
  seasonCol = '1.4fr',
  ptsLast = false,
  footer,
}: {
  seasons: CareerRow[]
  shown: number
  showYears: boolean
  showTeam: boolean
  size?: 'tv' | 'phone'
  fold?: number
  /** Width of the season column; a narrow card passes a floor so the year never wraps. */
  seasonCol?: string
  /** PTS as the last column, as a stat line reads; the party game keeps PIM last. */
  ptsLast?: boolean
  footer?: React.ReactNode
}) {
  const visible = seasons.slice(0, shown)
  const folded = visible.length > fold ? visible.slice(0, visible.length - (fold - 1)) : []
  const rows = folded.length ? visible.slice(folded.length) : visible
  const tv = size === 'tv'
  const cols = careerCols(seasonCol, showTeam)
  // The last two cells, in the order this table reads.
  const tail = (pts: React.ReactNode, pim: React.ReactNode) => (ptsLast ? <>{pim}{pts}</> : <>{pts}{pim}</>)
  const sum = (k: 'gamesPlayed' | 'goals' | 'assists' | 'points' | 'penaltyMinutes') => folded.reduce((n, s) => n + (s[k] ?? 0), 0)
  const label = (s: CareerRow, i: number) => (showYears ? s.season.replace('-', '–') : `Season ${i + 1}`)
  const cell = { textAlign: 'right' as const }
  return (
    <div className="flex flex-col overflow-hidden" style={{ borderRadius: tv ? 20 : 14, background: tv ? 'var(--color-sunk)' : 'var(--color-panel)' }}>
      <div
        className="grid"
        style={{ gridTemplateColumns: cols, padding: tv ? '16px 28px' : '10px 12px', fontSize: tv ? 16 : 12, fontWeight: 700, letterSpacing: tv ? 2 : 1, color: 'var(--color-text-muted)' }}
        role="row"
      >
        <span>SEASON</span>
        {showTeam && <span>TEAM</span>}
        <span style={cell}>GP</span>
        <span style={cell}>G</span>
        <span style={cell}>A</span>
        {tail(<span style={{ ...cell, color: 'var(--color-lamp-text)' }}>PTS</span>, <span style={cell}>PIM</span>)}
      </div>
      {folded.length > 0 && (
        <div
          data-career-line
          className="grid items-center sm-tnum"
          style={{ gridTemplateColumns: cols, padding: tv ? '0 28px' : '0 12px', height: tv ? 60 : 36, fontSize: tv ? 24 : 14, color: 'var(--color-text-muted)', borderBottom: '1px solid var(--color-line)' }}
        >
          <span>{folded.length} earlier</span>
          {showTeam && <span />}
          <span style={cell}>{sum('gamesPlayed')}</span>
          <span style={cell}>{sum('goals')}</span>
          <span style={cell}>{sum('assists')}</span>
          {tail(<span style={cell}>{sum('points')}</span>, <span style={cell}>{sum('penaltyMinutes')}</span>)}
        </div>
      )}
      {rows.map((s, idx) => {
        const i = folded.length + idx
        const latest = i === visible.length - 1
        return (
          <div
            key={`${s.seasonId}-${i}`}
            data-career-line
            className={`grid items-center sm-tnum ${latest ? 'sm-slide-in' : ''}`}
            style={{
              gridTemplateColumns: cols,
              padding: tv ? '0 28px' : '0 12px',
              height: tv ? 60 : 36,
              fontSize: tv ? 30 : 16,
              fontWeight: tv ? 600 : 600,
              background: latest ? 'var(--color-panel)' : 'transparent',
              borderBottom: '1px solid var(--color-line)',
            }}
          >
            <span style={{ whiteSpace: 'nowrap' }}>{label(s, i)}</span>
            {showTeam && <span style={{ color: 'var(--color-text-2)' }}>{s.teamAbbrevs}</span>}
            <span style={cell}>{s.gamesPlayed}</span>
            <span style={cell}>{s.goals}</span>
            <span style={cell}>{s.assists}</span>
            {tail(<span style={{ ...cell, fontWeight: 800, color: 'var(--color-lamp-text)' }}>{s.points}</span>, <span style={cell}>{s.penaltyMinutes}</span>)}
          </div>
        )
      })}
      {footer}
    </div>
  )
}

/** The striped strip under the table while someone has the floor. */
export function CareerPausedRow({ remaining, size = 'tv' }: { remaining: number; size?: 'tv' | 'phone' }) {
  return (
    <div
      className="flex items-center gap-3"
      style={{
        height: size === 'tv' ? 64 : 40,
        padding: size === 'tv' ? '0 28px' : '0 12px',
        fontSize: size === 'tv' ? 20 : 13,
        color: 'var(--color-text-muted)',
        background: 'repeating-linear-gradient(135deg, transparent 0 12px, var(--color-line) 12px 14px)',
      }}
    >
      <Pause size={size === 'tv' ? 24 : 16} fill="currentColor" strokeWidth={0} aria-hidden />
      Reveal paused. {remaining} {remaining === 1 ? 'season' : 'seasons'} still to come.
    </div>
  )
}
