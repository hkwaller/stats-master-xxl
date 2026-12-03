'use client'

import type { ReactNode } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Lock } from 'lucide-react'
import type { GameState, H2HPair, HLPair, Player, Question, QuestionResult } from '@/types/game'
import { Jersey } from '@/components/game/Jersey'
import { jerseyFor } from '@/lib/jersey'
import { FaceoffClock, HintSlot, ResultBadge, STAT_COLUMNS, Standings } from './game'
import { StreakLine, TvResults, TvSideColumn, roundRows } from './tv'
import { CareerPausedRow, CareerTable, WorthBands, careerWorth } from './career'
import { POSITIONS, ranked } from '@/lib/room-view'

const season = (s: string) => s.replace('-', '–')
const fullName = (q: Pick<Question, 'firstName' | 'lastName'>) => `${q.firstName} ${q.lastName}`.trim()

// ─── Career ───────────────────────────────────────────────────────────────────

export function TvCareer({
  game,
  players,
  seasons,
  question,
  revealing,
  penalties,
  captainId,
  history,
  result,
  nextButton,
}: {
  game: GameState
  players: Player[]
  seasons: Question[]
  question: Question | null
  revealing: boolean
  penalties: Record<string, number>
  captainId?: string
  history: QuestionResult[]
  result?: QuestionResult
  nextButton: ReactNode
}) {
  const total = seasons.length
  const shown = revealing ? total : (game.revealedSeasonCount ?? 0)
  const used = (game.hintsUsed ?? []) as string[]
  const showYears = revealing || game.careerShowYears !== false
  const floor = players.find((p) => p.id === game.buzzedInPlayerId)
  const boxed = players.filter((p) => penalties[p.id] > 0)
  const hints = Boolean(game.hintsEnabled)
  const answeredAt = (game.answeredAt ?? {}) as Record<string, number>

  if (revealing && question) {
    const rows = roundRows(players, result, answeredAt)
    return (
      <div className="flex min-h-0 flex-1 gap-16 px-16 pt-10 pb-10">
        <div className="flex min-w-0 flex-1 flex-col gap-5">
          <div className="flex flex-col gap-2">
            <h1 className="sm-display m-0 sm-name-in" style={{ fontSize: 112, lineHeight: 0.88 }}>
              {fullName(question)}
            </h1>
            <span style={{ fontSize: 22, color: 'var(--color-text-2)' }}>
              {[POSITIONS[question.positionCode] ?? question.positionCode, `${total} seasons`].join(' · ')}
            </span>
          </div>
          <CareerTable seasons={seasons} shown={total} showYears showTeam fold={9} />
          <StreakLine history={history} players={players} />
        </div>
        <div className="flex w-[820px] shrink-0">
          <TvResults rows={rows} captainId={captainId} footer={nextButton} />
        </div>
      </div>
    )
  }

  const worth = careerWorth(shown, total)
  return (
    <div className="flex min-h-0 flex-1 gap-16 px-16 py-10">
      <div className="flex min-w-0 flex-1 flex-col gap-5">
        <div className="flex flex-col gap-2.5">
          <div className="flex justify-between" style={{ fontSize: 20 }}>
            <span>
              <b className="sm-tnum">
                {shown} of {total}
              </b>{' '}
              <span style={{ color: 'var(--color-text-muted)' }}>seasons shown</span>
            </span>
            <span style={{ color: 'var(--color-text-muted)' }}>
              A buzz now is worth <b style={{ color: 'var(--color-text)' }}>{worth}</b>
            </span>
          </div>
          <WorthBands shown={shown} total={total} />
        </div>
        <CareerTable
          seasons={seasons}
          shown={shown}
          showYears={showYears}
          showTeam={used.includes('team')}
          fold={floor ? 9 : 10}
          footer={floor ? <CareerPausedRow remaining={total - shown} /> : undefined}
        />
      </div>
      <aside className="flex w-[520px] shrink-0 flex-col gap-5">
        {floor ? (
          <div className="flex flex-col gap-3.5" data-theme="ice" style={{ borderRadius: 24, padding: 28 }}>
            <span style={{ fontSize: 16, fontWeight: 800, letterSpacing: 3, textTransform: 'uppercase', color: 'var(--color-lamp-text)' }}>On the floor</span>
            <div className="flex items-center gap-5">
              <Jersey jersey={jerseyFor(floor)} size={120} decorative />
              <div className="flex min-w-0 flex-col gap-1">
                <span className="sm-display truncate" style={{ fontSize: 64, lineHeight: 0.9 }}>
                  {floor.name}
                </span>
                <span style={{ fontSize: 20, color: 'var(--color-text-2)' }}>has the floor</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-5" style={{ padding: '20px 24px', borderRadius: 24, border: '2px dashed var(--color-line-strong)' }}>
            <span className="sm-display sm-tnum" style={{ fontSize: 96, lineHeight: 0.9, color: 'var(--color-lamp-text)' }}>
              {worth}
            </span>
            <span style={{ fontSize: 24, lineHeight: 1.35, color: 'var(--color-text-2)' }}>Know him? Buzz on your phone. Earlier buzzes are worth more.</span>
          </div>
        )}
        {boxed.map((p) => (
          <div key={p.id} className="flex items-center gap-4" style={{ padding: '16px 20px', borderRadius: 18, border: '2px dashed var(--color-text-faint)' }}>
            <Jersey jersey={jerseyFor(p)} size={56} decorative />
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate" style={{ fontSize: 20, fontWeight: 700 }}>
                {p.name}
              </span>
              <span style={{ fontSize: 16, color: 'var(--color-text-muted)' }}>In the box · wrong buzz</span>
            </div>
            <span className="sm-display sm-tnum flex items-center gap-2" style={{ fontSize: 40 }}>
              <Lock size={26} strokeWidth={2.4} aria-hidden />
              0:{String(penalties[p.id]).padStart(2, '0')}
            </span>
          </div>
        ))}
        {hints && (
          <div className="flex gap-3">
            <HintSlot label="Team" value={used.includes('team') ? 'In the table' : null} />
            <HintSlot label="Position" value={used.includes('position') && question ? (POSITIONS[question.positionCode] ?? question.positionCode) : null} />
            {game.careerShowYears === false && <HintSlot label="Era" value={used.includes('era') && seasons[0] ? `${seasons[0].era}` : null} />}
          </div>
        )}
        <Standings rows={ranked(players).slice(0, 8).map((p) => ({ id: p.id, name: p.name, score: p.score, captain: p.id === captainId }))} />
      </aside>
    </div>
  )
}

// ─── Head-to-Head ─────────────────────────────────────────────────────────────

function SideStats({ q, size = 76 }: { q: Question; size?: number }) {
  return (
    <dl className="m-0 grid grid-cols-5 gap-2">
      {STAT_COLUMNS.map((c) => {
        const key = c.key === 'points'
        return (
          <div key={c.key} className="flex flex-col gap-0.5" style={{ padding: '12px 14px', borderRadius: 12, background: key ? 'var(--color-lamp)' : 'var(--color-sunk)', color: key ? 'var(--color-on-lamp)' : undefined }}>
            <dt style={{ fontSize: 15, fontWeight: 700, letterSpacing: 2, color: key ? 'var(--color-on-lamp)' : 'var(--color-text-muted)' }}>{c.abbr}</dt>
            <dd className="sm-display sm-tnum m-0" style={{ fontSize: size, lineHeight: 1 }}>
              {q[c.key]}
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

/** Players grouped under the side they picked, with GOAL or MISSED above each group. */
function PickGroups({
  groups,
}: {
  groups: { key: string; word: string; correct: boolean; players: { p: Player; pts: number }[] }[]
}) {
  return (
    <div className="flex min-h-0 flex-1 gap-10 px-16 pt-10 pb-6">
      {groups.map((g) => (
        <div key={g.key} className="flex flex-1 flex-col gap-4">
          <div className="flex items-center gap-3.5">
            <ResultBadge result={g.correct ? 'goal' : 'missed'} />
            <span style={{ fontSize: 24, color: 'var(--color-text-2)' }}>
              picked <b style={{ color: 'var(--color-text)' }}>{g.word}</b>
            </span>
          </div>
          <div className="flex flex-wrap gap-3">
            {g.players.length === 0 && <span style={{ fontSize: 20, color: 'var(--color-text-muted)' }}>Nobody</span>}
            {g.players.map(({ p, pts }) => (
              <div key={p.id} className="flex items-center gap-3 sm-slide-in" style={{ padding: '8px 18px 8px 8px', borderRadius: 14, background: 'var(--color-panel)' }}>
                <Jersey jersey={jerseyFor(p)} size={52} decorative />
                <span style={{ fontSize: 22, fontWeight: 700 }}>{p.name}</span>
                <span className="sm-tnum" style={{ fontSize: 22, fontWeight: 700, color: g.correct ? 'var(--color-lamp-text)' : 'var(--color-text-muted)' }}>
                  {pts > 0 ? `+${pts}` : pts}
                </span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

/** The bottom strip: small clock, how many have picked, top three. */
function TvStrip({ seconds, total, picked, players, verb, trailing }: { seconds: number; total: number; picked: number; players: Player[]; verb: string; trailing?: ReactNode }) {
  return (
    <div className="mt-8 flex h-[150px] shrink-0 items-center gap-10 px-16" style={{ background: 'var(--color-sunk)' }}>
      <FaceoffClock seconds={seconds} total={total} size={110} />
      <span role="status" style={{ fontSize: 26 }}>
        <b className="sm-tnum">
          {picked}/{players.length}
        </b>{' '}
        <span style={{ color: 'var(--color-text-muted)' }}>{verb}</span>
      </span>
      <span className="flex-1" />
      {trailing ?? (
        <span className="flex gap-6" style={{ fontSize: 20 }}>
          {ranked(players)
            .slice(0, 3)
            .map((p, i) => (
              <span key={p.id}>
                <span style={{ color: 'var(--color-text-muted)' }}>{i + 1}</span> <b>{p.name}</b> <span className="sm-tnum">{p.score.toLocaleString('en-US')}</span>
              </span>
            ))}
        </span>
      )}
    </div>
  )
}

export function TvH2H({
  pair,
  players,
  answers,
  revealing,
  seconds,
  total,
  history,
  result,
  nextButton,
}: {
  pair: H2HPair
  players: Player[]
  answers: Record<string, string>
  revealing: boolean
  seconds: number
  total: number
  history: QuestionResult[]
  result?: QuestionResult
  nextButton: ReactNode
}) {
  const sides = [
    { key: 'left' as const, label: 'Left', icon: <ArrowLeft size={30} strokeWidth={2.6} aria-hidden />, q: pair.left },
    { key: 'right' as const, label: 'Right', icon: <ArrowRight size={30} strokeWidth={2.6} aria-hidden />, q: pair.right },
  ]
  const pickedBy = (side: string) =>
    players.filter((p) => (result?.playerAnswers?.[p.id]?.answer ?? answers[p.id]) === side).map((p) => ({ p, pts: result?.playerAnswers?.[p.id]?.points ?? 0 }))
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="px-16 pt-10 text-center">
        <div style={{ fontSize: 30, color: 'var(--color-text-2)' }}>Which one is</div>
        <h1 className="tv-name m-0 uppercase">{pair.targetName}?</h1>
      </div>
      <div className={`flex min-h-0 items-center gap-8 px-16 pt-8 ${revealing ? '' : 'flex-1'}`}>
        {sides.map((s) => {
          const right = revealing && pair.correctSide === s.key
          return (
            <section
              key={s.key}
              className="flex flex-1 flex-col gap-4"
              aria-label={`${s.label} stat line`}
              style={{
                padding: '28px 36px',
                borderRadius: 24,
                background: 'var(--color-panel)',
                border: `3px ${revealing && !right ? 'dashed' : 'solid'} ${right ? 'var(--color-lamp)' : revealing ? 'var(--color-line-strong)' : 'var(--color-panel)'}`,
                opacity: revealing && !right ? 0.7 : 1,
              }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="flex size-14 items-center justify-center" style={{ borderRadius: 14, background: 'var(--color-inverse)', color: 'var(--color-on-inverse)' }}>
                    {s.icon}
                  </span>
                  <span className="tv-heading uppercase">{s.label}</span>
                  {revealing && <ResultBadge result={right ? 'goal' : 'missed'} size="sm" />}
                </div>
                <span style={{ fontSize: 24, color: 'var(--color-text-2)' }}>
                  {revealing ? `${fullName(s.q)} · ` : ''}
                  {season(s.q.season)} · {s.q.positionCode}
                </span>
              </div>
              <SideStats q={s.q} />
            </section>
          )
        })}
      </div>
      {revealing ? (
        <>
          <PickGroups
            groups={sides.map((s) => ({ key: s.key, word: s.label, correct: pair.correctSide === s.key, players: pickedBy(s.key) }))}
          />
          <div className="flex shrink-0 items-center justify-between gap-6 px-16 pb-10">
            <StreakLine history={history} players={players} />
            <div className="ml-auto">{nextButton}</div>
          </div>
        </>
      ) : (
        <TvStrip seconds={seconds} total={total} picked={Object.keys(answers).length} players={players} verb="picked a side" />
      )}
    </div>
  )
}

// ─── Higher / Lower ───────────────────────────────────────────────────────────

const HL_LABEL: Record<string, string> = { points: 'Points', goals: 'Goals', assists: 'Assists', penaltyMinutes: 'Penalty minutes', gamesPlayed: 'Games played' }

export function TvHigherLower({
  pair,
  players,
  answers,
  revealing,
  seconds,
  total,
  history,
  result,
  nextButton,
}: {
  pair: HLPair
  players: Player[]
  answers: Record<string, string>
  revealing: boolean
  seconds: number
  total: number
  history: QuestionResult[]
  result?: QuestionResult
  nextButton: ReactNode
}) {
  const stat = HL_LABEL[pair.field] ?? pair.field
  const pickedBy = (side: string) =>
    players.filter((p) => (result?.playerAnswers?.[p.id]?.answer ?? answers[p.id]) === side).map((p) => ({ p, pts: result?.playerAnswers?.[p.id]?.points ?? 0 }))
  const card = (label: string, q: Question, value: ReactNode, ice: boolean, extra?: ReactNode) => (
    <section
      className="flex flex-1 items-end justify-between gap-6"
      data-theme={ice ? 'ice' : undefined}
      aria-label={label}
      style={{ padding: '32px 40px', borderRadius: 24, background: ice ? undefined : 'var(--color-panel)' }}
    >
      <div className="flex min-w-0 flex-col gap-2">
        <span style={{ fontSize: 16, fontWeight: 700, letterSpacing: 2, color: 'var(--color-text-muted)' }}>{label.toUpperCase()}</span>
        <span className="sm-display" style={{ fontSize: 64, lineHeight: 0.95 }}>
          {fullName(q)}
        </span>
        <span style={{ fontSize: 22, color: 'var(--color-text-2)' }}>
          {season(q.season)} · {q.teamNames}
        </span>
        {extra}
      </div>
      <div className="flex flex-col items-end">
        <span style={{ fontSize: 16, fontWeight: 700, letterSpacing: 2, color: 'var(--color-text-muted)' }}>{stat.toUpperCase()}</span>
        {value}
      </div>
    </section>
  )
  const big = { fontSize: 168, lineHeight: 0.85 }
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-stretch gap-10 px-16 pt-12">
        {card(
          'The mark',
          pair.reference,
          <span className="sm-display sm-tnum" style={big}>
            {pair.referenceValue}
          </span>,
          false,
        )}
        {card(
          'The challenger',
          pair.challenge,
          revealing ? (
            <span className="sm-display sm-tnum sm-slide-in" style={{ ...big, color: 'var(--color-lamp-text)' }}>
              {pair.challengeValue}
            </span>
          ) : (
            <span className="sm-display" style={{ ...big, color: 'var(--color-text-faint)' }} aria-label="Hidden">
              ?
            </span>
          ),
          true,
          revealing ? (
            <span className="mt-2 flex items-center gap-2 self-start sm-result sm-result--goal">
              {pair.correctAnswer === 'higher' ? <ArrowUp className="sm-icon" strokeWidth={3} aria-hidden /> : <ArrowDown className="sm-icon" strokeWidth={3} aria-hidden />}
              {pair.correctAnswer === 'higher' ? 'HIGHER' : 'LOWER'}
            </span>
          ) : undefined,
        )}
      </div>
      {revealing ? (
        <>
          <PickGroups
            groups={(['higher', 'lower'] as const).map((side) => ({
              key: side,
              word: side === 'higher' ? 'Higher' : 'Lower',
              correct: pair.correctAnswer === side,
              players: pickedBy(side),
            }))}
          />
          <div className="flex shrink-0 items-center justify-between gap-6 px-16 pb-10">
            <StreakLine history={history} players={players} />
            <div className="ml-auto">{nextButton}</div>
          </div>
        </>
      ) : (
        <>
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-16">
            <span className="tv-title uppercase">Higher or lower?</span>
            <span style={{ fontSize: 24, color: 'var(--color-text-2)' }}>
              Did {fullName(pair.challenge)} have more {stat.toLowerCase()} than {pair.referenceValue}?
            </span>
          </div>
          <TvStrip seconds={seconds} total={total} picked={Object.keys(answers).length} players={players} verb="made the call" />
        </>
      )}
    </div>
  )
}

export { TvSideColumn }
