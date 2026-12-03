'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight, ChevronLeft, Eye, EyeOff, Grid2x2, Keyboard, Star } from 'lucide-react'
import { useStorage } from '@/lib/party/client'
import { useSaveSettings } from '@/lib/party/mutations'
import { AnimatedPoolCount } from '@/components/game/AnimatedPoolCount'
import { useSetupPool } from '@/hooks/useSetupPool'
import { getOrCreateGuest } from '@/lib/guest'
import { RinkBackground } from '@/components/ice/RinkBackground'
import { Wordmark } from '@/components/ice/game'
import { DECADES, EraTimeline, OptionCards, OptionTiles, Segmented, Stepper, TierCard, Toggle } from '@/components/ice/controls'
import type { AnswerMode, DifficultyTier, GameMode, GameSetupConfig, HLComparisonField, RevealMode } from '@/types/game'
import {
  CAREER_SCORE_TIERS,
  DEFAULT_SETUP,
  H2H_SCORE_CORRECT,
  H2H_SCORE_SPEED_MAX,
  HL_SCORE_CORRECT,
  HL_SCORE_SPEED_MAX,
  SCORE_BASE_BY_TIER,
  SCORE_SPEED_MAX,
} from '@/types/game'

// ─── Modes ────────────────────────────────────────────────────────────────────

const MODES: { mode: GameMode; name: string; tag: string; how: string; score: string; unit: string; glyph: string }[] = [
  {
    mode: 'classic',
    name: 'Classic',
    tag: 'Name him from one season',
    how: 'One season’s stat line appears on the screen. Name the player before the clock runs out. Faster answers score more.',
    score: `Easy ${SCORE_BASE_BY_TIER.easy} to Expert ${SCORE_BASE_BY_TIER.expert}, plus up to ${SCORE_SPEED_MAX} for speed`,
    unit: 'seasons',
    glyph: 'M6 26h6v12H6zM15 18h6v20h-6zM24 22h6v16h-6zM33 8h6v30h-6z',
  },
  {
    mode: 'career',
    name: 'Career',
    tag: 'Recognise a whole career',
    how: 'A career unfolds one season at a time. Buzz when you know it. The earlier you buzz, the more it’s worth. A wrong buzz sits you out for 10 seconds.',
    score: `${CAREER_SCORE_TIERS.tier1}, ${CAREER_SCORE_TIERS.tier2}, ${CAREER_SCORE_TIERS.tier3} or ${CAREER_SCORE_TIERS.tier4} depending on how early you buzz`,
    unit: 'players',
    glyph: 'M6 7h32v5H6zM6 15h32v5H6zM6 23h32v5H6zM6 31h20v5H6z',
  },
  {
    mode: 'h2h',
    name: 'Head-to-Head',
    tag: 'Which one is him?',
    how: 'Two stat lines side by side and one name. Pick the side that belongs to that player.',
    score: `${H2H_SCORE_CORRECT} for the right side, plus up to ${H2H_SCORE_SPEED_MAX} for speed`,
    unit: 'seasons',
    glyph: 'M4 8h15v28H4zM25 8h15v28H25z',
  },
  {
    mode: 'higher-lower',
    name: 'Higher / Lower',
    tag: 'Guess the hidden number',
    how: 'One season is shown with its number. Guess whether the second season’s number is higher or lower.',
    score: `${HL_SCORE_CORRECT} for the right call, plus up to ${HL_SCORE_SPEED_MAX} for speed`,
    unit: 'seasons',
    glyph: 'M12 4l10 12H2zM32 40L22 28h20zM4 20h16v4H4zM24 20h16v4H24z',
  },
]

const HL_FIELDS: { id: HLComparisonField; label: string; sub: string }[] = [
  { id: 'points', label: 'PTS', sub: 'Points' },
  { id: 'goals', label: 'G', sub: 'Goals' },
  { id: 'assists', label: 'A', sub: 'Assists' },
  { id: 'penaltyMinutes', label: 'PIM', sub: 'Penalty min' },
  { id: 'gamesPlayed', label: 'GP', sub: 'Games' },
]

const TIERS: DifficultyTier[] = ['easy', 'medium', 'hard', 'expert']

/** Five little columns that preview how the stats appear. */
function RevealPicture({ mode }: { mode: RevealMode }) {
  const cols = mode === 'instant' ? ['on', 'on', 'on', 'on', 'key'] : ['on', 'on', 'off', 'off', 'off']
  return (
    <span className="flex h-12 items-end gap-1.5" aria-hidden="true">
      {cols.map((c, i) => (
        <span
          key={i}
          style={{
            flex: i === 4 ? 1.4 : 1,
            height: i === 4 ? '100%' : '70%',
            borderRadius: 4,
            background: c === 'on' ? 'var(--color-text-muted)' : c === 'key' ? 'var(--color-lamp)' : 'transparent',
            border: `2px ${c === 'off' ? 'dashed' : 'solid'} ${c === 'off' ? 'var(--color-text-faint)' : c === 'key' ? 'var(--color-lamp)' : 'var(--color-text-muted)'}`,
          }}
        />
      ))}
    </span>
  )
}

function Card({ label, children, className = '' }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <section aria-label={label} className={`sm-panel--glass flex min-w-0 flex-col gap-3 ${className}`} style={{ padding: '16px 20px' }}>
      <h2 className="sm-label m-0">{label}</h2>
      {children}
    </section>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

interface SetupPageProps {
  params: Promise<{ roomId: string }>
}

export default function SetupPage({ params }: SetupPageProps) {
  const router = useRouter()
  const [roomId, setRoomId] = useState('')
  const [myId, setMyId] = useState('')
  const [config, setConfig] = useState<GameSetupConfig>(DEFAULT_SETUP)
  const [starting, setStarting] = useState(false)
  const { count: availableCount, loading: poolLoading, error: poolError, retry: retryPool } = useSetupPool(config)

  const game = useStorage((root) => root.game)
  const saveSettings = useSaveSettings()

  useEffect(() => {
    params.then(({ roomId }) => setRoomId(roomId))
    const guest = getOrCreateGuest()
    setMyId(guest.id)
  }, [params])

  const isHost = game?.hostId === myId || game?.hostId === ''
  const set = (patch: Partial<GameSetupConfig>) => isHost && setConfig((c) => ({ ...c, ...patch }))

  function toggle<T>(arr: T[], val: T): T[] {
    return arr.includes(val) ? arr.filter((v) => v !== val) : [...arr, val]
  }

  function handleStart() {
    if (!canStart || starting) return
    setStarting(true)
    saveSettings({ config, requesterId: myId })
    router.push(`/${roomId}/lobby`)
  }

  const isClassic = config.gameMode === 'classic'
  const isCareer = config.gameMode === 'career'
  const isHL = config.gameMode === 'higher-lower'

  const canStart =
    isHost &&
    config.eras.length > 0 &&
    config.difficultyTiers.length > 0 &&
    !poolError &&
    availableCount !== null &&
    availableCount >= config.questionCount

  const cur = MODES.find((m) => m.mode === config.gameMode)!
  const decades = config.eras.map((e) => Number(e.slice(0, 4))).filter((d) => DECADES.includes(d))

  const poolMessage = poolError
    ? 'Could not load the pool.'
    : poolLoading
      ? 'Checking the pool'
      : config.difficultyTiers.length === 0
        ? 'Pick at least one difficulty'
        : config.eras.length === 0
          ? 'Pick at least one decade'
          : availableCount === 0
            ? isCareer
              ? 'No matches. Add decades or lower the minimum.'
              : 'No matches. Add decades or tiers.'
            : availableCount! < config.questionCount
              ? `Fewer than ${config.questionCount}. Lower the rounds or widen the filters.`
              : null

  return (
    <main data-theme="arena" className="sm-has-rink flex min-h-dvh flex-col">
      <header className="flex h-[88px] shrink-0 items-center justify-between gap-4 px-5 md:px-12" style={{ borderBottom: '1px solid var(--color-line)' }}>
        <div className="flex items-center gap-4">
          <Link href="/" className="flex min-h-11 items-center gap-1.5 no-underline" style={{ color: 'var(--color-text-muted)', fontSize: 16, fontWeight: 600 }}>
            <ChevronLeft size={20} strokeWidth={2.2} aria-hidden />
            Home
          </Link>
          <Wordmark size={34} />
        </div>
        <ol className="m-0 hidden list-none items-center gap-2.5 p-0 sm:flex" aria-label="Steps" style={{ fontSize: 15, color: 'var(--color-text-muted)' }}>
          <li aria-current="step" className="flex items-center gap-2.5" style={{ color: 'var(--color-text)' }}>
            <span className="flex size-7 items-center justify-center rounded-full" style={{ background: 'var(--color-lamp)', color: 'var(--color-on-lamp)', fontWeight: 800 }}>
              1
            </span>
            Set up
          </li>
          <li aria-hidden="true" style={{ width: 40, height: 2, background: 'var(--color-line-strong)' }} />
          <li className="flex items-center gap-2.5">
            <span className="flex size-7 items-center justify-center rounded-full" style={{ border: '2px solid var(--color-line-strong)', fontWeight: 800 }}>
              2
            </span>
            Lobby
          </li>
        </ol>
        <span className="sm-label hidden md:inline" style={{ letterSpacing: 1 }}>
          Room {roomId}
        </span>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Modes */}
        <nav aria-label="Game mode" className="flex shrink-0 flex-col gap-3 px-5 py-7 lg:w-[400px] lg:pr-6 lg:pl-12" style={{ borderRight: '1px solid var(--color-line)' }}>
          <h2 className="sm-label m-0 mb-1">Pick a mode</h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
            {MODES.map((m) => {
              const on = config.gameMode === m.mode
              return (
                <button
                  key={m.mode}
                  type="button"
                  aria-pressed={on}
                  disabled={!isHost}
                  onClick={() => set({ gameMode: m.mode })}
                  className="flex items-center gap-4 text-left"
                  style={{
                    padding: 16,
                    borderRadius: 'var(--radius-xl)',
                    border: `2px solid ${on ? 'var(--color-lamp)' : 'transparent'}`,
                    background: on ? 'var(--color-panel-glass)' : 'transparent',
                    color: 'var(--color-text)',
                    cursor: isHost ? 'pointer' : 'default',
                  }}
                >
                  <span
                    className="flex shrink-0 items-center justify-center"
                    style={{
                      width: 72,
                      height: 72,
                      borderRadius: 14,
                      background: on ? 'var(--color-lamp)' : 'var(--color-panel)',
                      color: on ? 'var(--color-on-lamp)' : 'var(--color-text-muted)',
                    }}
                  >
                    <svg width="44" height="44" viewBox="0 0 44 44" fill="currentColor" aria-hidden="true">
                      <path d={m.glyph} />
                    </svg>
                  </span>
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="sm-display" style={{ fontSize: 30, lineHeight: 1 }}>
                      {m.name}
                    </span>
                    <span style={{ fontSize: 15, color: 'var(--color-text-2)' }}>{m.tag}</span>
                  </span>
                </button>
              )
            })}
          </div>
          {!isHost && (
            <p className="m-0 mt-auto" style={{ padding: 16, borderRadius: 16, border: '1px dashed var(--color-line-strong)', fontSize: 14, lineHeight: 1.5, color: 'var(--color-text-muted)' }}>
              Only the captain can change these settings.
            </p>
          )}
        </nav>

        {/* Settings */}
        <div className="flex min-w-0 flex-1 flex-col gap-4 px-5 pt-7 pb-8 lg:px-12">
          <div className="flex flex-wrap items-end gap-6">
            <div className="flex min-w-[280px] flex-1 flex-col gap-1.5">
              <h1 className="sm-display m-0" style={{ fontSize: 52 }}>
                {cur.name}
              </h1>
              <p className="m-0" style={{ fontSize: 17, lineHeight: 1.45, color: 'var(--color-text-2)', maxWidth: 620 }}>
                {cur.how}
              </p>
            </div>
            <p
              className="m-0 flex items-center gap-2.5"
              style={{ padding: '10px 14px', borderRadius: 12, background: 'var(--color-lamp-tint)', border: '1px solid var(--color-lamp)', color: 'var(--color-text)', fontSize: 15, maxWidth: 320 }}
            >
              <Star size={22} strokeWidth={2} aria-hidden className="shrink-0" style={{ color: 'var(--color-lamp-text)' }} />
              <span>{cur.score}</span>
            </p>
          </div>

          <div className="flex flex-col gap-4 xl:flex-row">
            <Card label="Rounds" className="xl:flex-1">
              <Stepper
                label="Rounds"
                lessLabel="Fewer rounds"
                moreLabel="More rounds"
                value={config.questionCount}
                min={1}
                max={50}
                onChange={(n) => set({ questionCount: n })}
                quickPicks={[5, 10, 20]}
              />
            </Card>

            {isClassic && (
              <Card label="Answer on the phone" className="xl:flex-[1.3]">
                <Segmented<AnswerMode>
                  label="Answer format"
                  value={config.answerMode}
                  onChange={(id) => set({ answerMode: id })}
                  options={[
                    { id: 'multiplechoice', label: 'Multiple choice', sub: 'Four names to pick from', icon: <Grid2x2 size={24} strokeWidth={2} aria-hidden /> },
                    { id: 'freetext', label: 'Type it', sub: 'With name autocomplete', icon: <Keyboard size={24} strokeWidth={2} aria-hidden /> },
                  ]}
                />
              </Card>
            )}

            {isCareer && (
              <Card label="Minimum career length" className="xl:flex-[1.3]">
                <div className="flex flex-wrap items-center gap-4">
                  <Stepper
                    label="Minimum seasons"
                    lessLabel="Fewer seasons"
                    moreLabel="More seasons"
                    value={config.careerMinSeasons}
                    min={1}
                    max={25}
                    onChange={(n) => set({ careerMinSeasons: n })}
                  />
                  <span style={{ fontSize: 15, lineHeight: 1.4, color: 'var(--color-text-2)' }}>
                    seasons or more.
                    <br />
                    Longer careers are easier to spot.
                  </span>
                </div>
              </Card>
            )}

            {isHL && (
              <Card label="Compare this stat" className="xl:flex-[1.3]">
                <OptionTiles<HLComparisonField> label="Compare stat" value={config.hlComparisonField} onChange={(id) => set({ hlComparisonField: id })} options={HL_FIELDS} />
              </Card>
            )}
          </div>

          <Card label="Difficulty · pick any">
            <p className="m-0" style={{ fontSize: 13, color: 'var(--color-text-muted)', marginTop: -4 }}>
              {isCareer ? 'Based on each player’s best season.' : 'Based on the season’s points.'}
            </p>
            <div className="sm-tiers" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
              {TIERS.map((tier) => (
                <TierCard
                  key={tier}
                  tier={tier}
                  base={isClassic ? SCORE_BASE_BY_TIER[tier] : undefined}
                  checked={config.difficultyTiers.includes(tier)}
                  onChange={() => set({ difficultyTiers: toggle(config.difficultyTiers, tier) })}
                />
              ))}
            </div>
            {config.difficultyTiers.length === 0 && (
              <p className="m-0" role="status" style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-lamp-text)' }}>
                Nothing matches with no tier picked.
              </p>
            )}
          </Card>

          <Card label="Eras">
            <EraTimeline
              label={isCareer ? 'Played in' : 'Decades'}
              value={decades}
              onToggle={(d) => set({ eras: toggle(config.eras, `${d}s`) })}
              onAll={() => set({ eras: DECADES.map((d) => `${d}s`) })}
              onModern={() => set({ eras: DECADES.filter((d) => d >= 1980).map((d) => `${d}s`) })}
            />
          </Card>

          <div className="flex flex-col gap-4 xl:flex-row">
            {isClassic && (
              <Card label="How the stats appear" className="xl:flex-1">
                <OptionCards<RevealMode>
                  label="Stats reveal"
                  value={config.revealMode}
                  onChange={(id) => set({ revealMode: id })}
                  options={[
                    { id: 'instant', label: 'All at once', sub: 'Every stat from the start', picture: <RevealPicture mode="instant" /> },
                    { id: 'timed', label: 'Column by column', sub: 'One stat at a time, PTS last', picture: <RevealPicture mode="timed" /> },
                  ]}
                />
              </Card>
            )}

            {isCareer && (
              <Card label="Season years" className="xl:flex-1">
                <Segmented<'show' | 'hide'>
                  label="Season years"
                  value={config.careerShowYears ? 'show' : 'hide'}
                  onChange={(id) => set({ careerShowYears: id === 'show' })}
                  options={[
                    { id: 'show', label: 'Show', icon: <Eye size={22} strokeWidth={2} aria-hidden /> },
                    { id: 'hide', label: 'Hide', icon: <EyeOff size={22} strokeWidth={2} aria-hidden /> },
                  ]}
                />
                <p className="m-0" style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
                  Hidden years make it harder, and unlock the Era hint.
                </p>
              </Card>
            )}

            {(isClassic || isCareer) && (
              <section aria-label="Features" className="sm-panel--glass sm-toggles flex flex-col xl:flex-1" style={{ padding: '6px 20px' }}>
                <Toggle title="Hints" description={isCareer ? 'Team and position, shared with the room' : 'Era, team and position, shared with the room'} checked={config.hintsEnabled} onChange={(on) => set({ hintsEnabled: on })} disabled={!isHost} />
                {isClassic && (
                  <Toggle title="Powerups" description="Cut, Double down, Freeze and Rush" checked={config.powerupsEnabled} onChange={(on) => set({ powerupsEnabled: on })} disabled={!isHost} />
                )}
                {isClassic && (
                  <Toggle title="Rookies only" description="Only first seasons in the league" checked={config.rookiesOnly} onChange={(on) => set({ rookiesOnly: on })} disabled={!isHost} />
                )}
              </section>
            )}
          </div>
        </div>
      </div>

      {/* Bottom bar */}
      <div data-theme="ice" className="sticky bottom-0 z-10" style={{ borderTop: '1px solid var(--color-line)' }}>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-3.5 lg:px-12" style={{ paddingBottom: 'max(14px, env(safe-area-inset-bottom))' }}>
          <div className="min-w-[260px] flex-1">
            <Toggle
              title={`This device plays · ${config.hostPlays ? 'On' : 'Off'}`}
              description={config.hostPlays ? 'You answer on this screen too' : 'This screen only shows the game'}
              checked={config.hostPlays}
              onChange={(on) => set({ hostPlays: on })}
              disabled={!isHost}
            />
          </div>
          <div role="status" aria-live="polite" aria-busy={poolLoading} className="flex flex-col" style={{ fontSize: 15, color: 'var(--color-text-2)' }}>
            <span>
              <b className="sm-display sm-tnum" style={{ fontSize: 30, color: 'var(--color-text)', marginRight: 6 }}>
                <AnimatedPoolCount count={availableCount} />
              </b>
              {cur.unit} match
            </span>
            {poolMessage && (
              <span style={{ fontSize: 13, color: poolError ? 'var(--color-lamp-text)' : 'var(--color-text-muted)' }}>
                {poolMessage}
                {poolError && (
                  <button type="button" className="sm-textbtn" onClick={retryPool}>
                    Try again
                  </button>
                )}
              </span>
            )}
          </div>
          {isHost ? (
            <button type="button" className="sm-btn sm-btn--primary" onClick={handleStart} disabled={!canStart || starting} style={{ padding: '0 28px' }}>
              {starting ? 'Opening' : 'Open lobby'}
              <ArrowRight size={24} strokeWidth={2.5} aria-hidden />
            </button>
          ) : (
            <span className="sm-label">Waiting for the captain</span>
          )}
        </div>
      </div>
      <RinkBackground fixed />
    </main>
  )
}
