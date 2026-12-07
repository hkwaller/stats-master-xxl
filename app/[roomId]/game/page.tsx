'use client'

/**
 * The shared screen: read from the sofa. A 1920 × 1080 arena stage scaled to the
 * window, with the top bar ending on the red line. When the host does not play,
 * this page also drives the state machine and holds the controls.
 */

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, FastForward, Lightbulb, Play, Snowflake } from 'lucide-react'
import { useStorage } from '@/lib/party/client'
import {
  useAdvanceToNext,
  useNextCareerRound,
  useRefreshCareerData,
  useNextH2HRound,
  useNextHLRound,
  useNextQuestion,
  useRematch,
  useRevealAnswers,
  useRevealCareerAnswer,
  useRevealH2HAnswers,
  useRevealHLAnswers,
  useRevealNextCareerSeason,
  useSkipQuestion,
  useSetGamePaused,
  useTickCountdown,
} from '@/lib/party/mutations'
import { getOrCreateGuest } from '@/lib/guest'
import { useHostStateMachine } from '@/hooks/useHostStateMachine'
import { useQuestionTimeLeft } from '@/hooks/useQuestionTimeLeft'
import { useCareerPenalties } from '@/hooks/useCareerPenalties'
import { questionPausedAt } from '@/lib/game/room-clock'
import { getPlayerPhoto } from '@/lib/data/player-photos'
import { HintSlot, PauseIcon, StatLine, StatStrip, Ticker, TvStage, TvTopBar } from '@/components/ice/game'
import { StreakLine, TvCountdown, TvFinal, TvResults, TvSideColumn, TvTimeout, roundRows } from '@/components/ice/tv'
import { TvCareer, TvH2H, TvHigherLower } from '@/components/ice/tv-modes'
import { MODE_LINE, MODE_NAME, POSITIONS, captainOf } from '@/lib/room-view'
import { TIER_INFO } from '@/components/ice/controls'
import { CAREER_REVEAL_INTERVAL_MS, SCORE_BASE_BY_TIER } from '@/types/game'
import type { GameMode, GameState, H2HPair, HintType, HLPair, Player, PowerupType, Question, QuestionResult } from '@/types/game'

interface GamePageProps {
  params: Promise<{ roomId: string }>
}

const QUESTION_SECONDS = 30

/** The answer's name, one word per line, as large as it goes without spilling out of its column. */
function RevealName({ first, last }: { first: string; last: string }) {
  const ref = useRef<HTMLHeadingElement>(null)
  const [size, setSize] = useState(148)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    let live = true
    const fit = () => {
      if (!live) return
      let next = 148
      el.style.fontSize = `${next}px`
      while (next > 48 && el.scrollWidth > el.clientWidth + 1) {
        next -= 4
        el.style.fontSize = `${next}px`
      }
      setSize(next)
    }
    fit()
    document.fonts?.ready.then(fit)
    return () => {
      live = false
    }
  }, [first, last])
  return (
    <h1 ref={ref} className="sm-display m-0 sm-name-in" style={{ fontSize: size, lineHeight: 0.85 }}>
      {first}
      <br />
      {last}
    </h1>
  )
}

const season = (s: string) => s.replace('-', '–')

const POWERUP_TICKER: Partial<Record<PowerupType, { icon: React.ReactNode; name: string; line: string }>> = {
  freeze: { icon: <Snowflake strokeWidth={2} aria-hidden />, name: 'Freeze', line: 'No more columns this round. The clock keeps running.' },
  extrahint: { icon: <FastForward strokeWidth={2} aria-hidden />, name: 'Rush', line: 'The next column is out now.' },
}

export default function GamePage({ params: paramsPromise }: GamePageProps) {
  const router = useRouter()
  const [roomId, setRoomId] = useState('')
  const [myId, setMyId] = useState('')
  const game = useStorage((root) => root.game)

  const tickCountdown = useTickCountdown()
  const nextQuestion = useNextQuestion()
  const nextCareerRound = useNextCareerRound()
  const refreshCareerData = useRefreshCareerData()
  const revealNextCareerSeason = useRevealNextCareerSeason()
  const revealCareerAnswer = useRevealCareerAnswer()
  const nextH2HRound = useNextH2HRound()
  const nextHLRound = useNextHLRound()
  const revealAnswers = useRevealAnswers()
  const revealH2HAnswers = useRevealH2HAnswers()
  const revealHLAnswers = useRevealHLAnswers()
  const advanceToNext = useAdvanceToNext()
  const skipQuestion = useSkipQuestion()
  const setGamePaused = useSetGamePaused()
  const rematch = useRematch()

  useEffect(() => {
    paramsPromise.then(({ roomId }) => setRoomId(roomId))
    const guest = getOrCreateGuest()
    setMyId(guest.id)
  }, [paramsPromise])

  const isHost = game?.hostId === myId
  const isBoss = game?.bossId === myId
  const isController = isHost || isBoss
  const isPaused = Boolean(game?.pausedAt)
  const penalties = useCareerPenalties(game?.careerPenaltyEndsAt, game?.pausedAt, game?.command === 'answering')

  useHostStateMachine(isHost, myId, game as unknown as GameState | null, {
    tickCountdown,
    nextQuestion,
    nextCareerRound,
    refreshCareerData,
    revealNextCareerSeason,
    revealCareerAnswer,
    nextH2HRound,
    nextHLRound,
    revealAnswers,
    revealH2HAnswers,
    revealHLAnswers,
  })

  useEffect(() => {
    // Wait for the room id: before it resolves this would push "//lobby", a protocol-relative URL.
    if (!game || !roomId || game.command !== 'rematch') return
    router.push(`/${roomId}/lobby`)
  }, [game?.command, roomId])

  const questionDurationMs = game?.gameMode === 'career' ? (game.careerSeasons?.length ?? 0) * CAREER_REVEAL_INTERVAL_MS : QUESTION_SECONDS * 1000
  const timeLeft = useQuestionTimeLeft(
    game?.questionStartsAt,
    game?.command === 'answering',
    questionDurationMs,
    game?.gameMode === 'career' ? game.careerPausedDurationMs : 0,
    game ? questionPausedAt(game) : undefined,
  )

  if (!game) return <main data-theme="arena" className="min-h-dvh" />

  const players = (game.players as unknown as Player[]) ?? []
  const answers = (game.answers as Record<string, string> | undefined) ?? {}
  const answeredAt = (game.answeredAt as Record<string, number> | undefined) ?? {}
  const answeredIds = Object.keys(answers)
  const currentQuestion = game.currentQuestion as unknown as Question | null
  const gameMode = (game.gameMode ?? 'classic') as GameMode
  const isActive = game.command === 'answering' || game.command === 'revealing'
  const isAnswering = game.command === 'answering'
  const isRevealing = game.command === 'revealing'
  const history = (game.questionHistory as unknown as QuestionResult[]) ?? []
  const usedHints = (game.hintsUsed as unknown as HintType[]) ?? []
  const captain = captainOf(game as unknown as GameState)
  const round = (game.currentQuestionIndex ?? 0) + 1
  const rounds = game.questionCount ?? 10
  const activePowerup = game.activePowerup as unknown as { type: PowerupType; playerId: string } | null
  const powerupOwner = activePowerup && players.find((p) => p.id === activePowerup.playerId)

  const revealNow = () => {
    if (gameMode === 'career') revealCareerAnswer(myId)
    else if (gameMode === 'h2h') revealH2HAnswers(myId)
    else if (gameMode === 'higher-lower') revealHLAnswers(myId)
    else revealAnswers(myId)
  }

  const answeringControls =
    isController && (isAnswering || game.command === 'starting') ? (
      <>
        <button type="button" className="sm-btn sm-btn--secondary sm-btn--icon" aria-label="Pause" onClick={() => setGamePaused({ requesterId: myId, paused: true })} disabled={isPaused}>
          <PauseIcon />
        </button>
        {isAnswering && (
          <>
            <button type="button" className="sm-btn sm-btn--secondary" onClick={() => skipQuestion(myId)} disabled={isPaused}>
              Skip
            </button>
            <button type="button" className="sm-btn sm-btn--secondary" onClick={revealNow} disabled={isPaused}>
              Reveal now
            </button>
          </>
        )}
      </>
    ) : null

  const nextButton = isController ? (
    <button type="button" className="sm-btn sm-btn--primary" style={{ height: 68, fontSize: 30, padding: '0 32px', borderRadius: 16 }} onClick={() => advanceToNext(myId)}>
      {round >= rounds ? 'Full time' : 'Next round'}
      <ArrowRight size={24} strokeWidth={2.5} aria-hidden />
    </button>
  ) : (
    <span style={{ fontSize: 20, color: 'var(--color-text-muted)' }}>{captain ? `${captain.name} moves us on` : 'Next round coming up'}</span>
  )

  const timeout = isPaused && (
    <TvTimeout
      action={
        isController ? (
          <button type="button" className="sm-btn sm-btn--primary sm-btn--lg" onClick={() => setGamePaused({ requesterId: myId, paused: false })}>
            <Play size={26} fill="currentColor" strokeWidth={0} aria-hidden /> Resume
          </button>
        ) : captain ? (
          <span style={{ fontSize: 22, color: 'var(--color-text-muted)' }}>{captain.name} can resume</span>
        ) : null
      }
    />
  )

  // ── Full time ──────────────────────────────────────────────────────────────
  if (game.command === 'finished') {
    return (
      <TvStage>
        <TvFinal
          players={players}
          history={history}
          modeLine={`${MODE_NAME[gameMode]} · ${rounds} rounds`}
          captainName={captain?.name}
          onRematch={isController ? () => rematch(myId) : undefined}
          onSettings={isController ? () => router.push(`/${roomId}/setup`) : undefined}
        />
      </TvStage>
    )
  }

  const topBar = (
    <TvTopBar
      mode={MODE_NAME[gameMode]}
      subtitle={MODE_LINE[gameMode]}
      round={round}
      rounds={rounds}
      centre={isRevealing ? <span className="sm-topbar__answer">The answer</span> : undefined}
      captainName={captain?.name}
      controls={answeringControls}
    />
  )

  if (game.command === 'starting' || !isActive) {
    return (
      <TvStage>
        {topBar}
        {game.command === 'starting' ? (
          <TvCountdown count={game.countdownTime} line="Puck drop in" />
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-6" role="status">
            <span className="sm-dots-wait" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="tv-title uppercase">{game.command === 'idle' || game.command === 'rematch' ? 'Waiting for the puck drop' : 'Next round coming up'}</span>
          </div>
        )}
        {timeout}
      </TvStage>
    )
  }

  const ticker =
    activePowerup && powerupOwner && POWERUP_TICKER[activePowerup.type] && isAnswering ? (
      <Ticker icon={POWERUP_TICKER[activePowerup.type]!.icon}>
        <b>
          {powerupOwner.name} used {POWERUP_TICKER[activePowerup.type]!.name}.
        </b>{' '}
        {POWERUP_TICKER[activePowerup.type]!.line}
      </Ticker>
    ) : null

  // ── Classic ────────────────────────────────────────────────────────────────
  if (gameMode === 'classic' && currentQuestion) {
    const q = currentQuestion
    if (isRevealing) {
      const result = history[history.length - 1]
      const rows = roundRows(players, result, answeredAt)
      const photo = getPlayerPhoto(q.playerId, q.season)
      const tier = TIER_INFO[q.difficulty]
      return (
        <TvStage>
          {topBar}
          <div className="flex min-h-0 flex-1 gap-16 px-16 pt-12 pb-10">
            <div className="flex w-[820px] shrink-0 flex-col gap-8">
              <div className="flex items-end gap-8">
                {photo && (
                  <figure className="m-0 flex flex-col gap-2">
                    <img src={photo.src} alt="" referrerPolicy="no-referrer" style={{ width: 260, height: 320, objectFit: 'cover', borderRadius: 20, background: 'var(--color-panel)' }} />
                    <figcaption style={{ width: 260, fontSize: 13, color: 'var(--color-text-muted)' }}>
                      Photo: <a href={photo.sourceUrl} target="_blank" rel="noreferrer">{photo.creator}</a> ·{' '}
                      <a href={photo.licenseUrl} target="_blank" rel="noreferrer">{photo.license}</a>
                    </figcaption>
                  </figure>
                )}
                <div className="flex min-w-0 flex-1 flex-col gap-3 pb-7">
                  <RevealName first={q.firstName} last={q.lastName} />
                  <div style={{ fontSize: 24, color: 'var(--color-text-2)' }}>
                    {[q.teamNames, POSITIONS[q.positionCode] ?? q.positionCode, season(q.season)].filter(Boolean).join(' · ')}
                  </div>
                  <span className="self-start" style={{ padding: '8px 14px', borderRadius: 999, background: 'var(--color-panel)', fontSize: 17, fontWeight: 600, color: 'var(--color-text-2)' }}>
                    {tier?.name ?? q.difficulty} · {SCORE_BASE_BY_TIER[q.difficulty]} base
                  </span>
                </div>
              </div>
              <StatStrip stats={q} size="lg" />
              <StreakLine history={history} players={players} />
            </div>
            <TvResults rows={rows} captainId={captain?.id} footer={nextButton} />
          </div>
          {timeout}
        </TvStage>
      )
    }

    const hints = Boolean(game.hintsEnabled)
    const lastHint = usedHints[usedHints.length - 1]
    const hintName: Record<HintType, string> = { era: 'Era', team: 'Team', position: 'Position' }
    return (
      <TvStage>
        {topBar}
        <div className="flex min-h-0 flex-1 gap-16 px-16 py-12">
          <div className="flex min-w-0 flex-1 flex-col gap-9">
            {hints && (
              <div className="flex gap-4">
                <HintSlot label="Era" value={usedHints.includes('era') ? season(q.season) : null} grow={1.2} />
                <HintSlot label="Team" value={usedHints.includes('team') ? q.teamNames : null} />
                <HintSlot label="Position" value={usedHints.includes('position') ? (POSITIONS[q.positionCode] ?? q.positionCode) : null} />
              </div>
            )}
            <StatLine key={q.id} stats={q} revealed={game.revealedColumns ?? 0} hiddenNote={game.freezeActive ? 'Frozen' : 'Coming up'} />
            <div className="flex flex-wrap gap-4">
              {ticker}
              {hints && lastHint && (
                <div className="flex items-center gap-3 sm-slide-in" style={{ padding: '16px 22px', borderRadius: 16, background: 'var(--color-panel)', fontSize: 22, color: 'var(--color-text-2)' }}>
                  <Lightbulb size={26} strokeWidth={2} aria-hidden />
                  {hintName[lastHint]} hint opened
                </div>
              )}
              {game.answerMode === 'freetext' && !ticker && (
                <div style={{ padding: '16px 22px', borderRadius: 16, border: '2px dashed var(--color-line-strong)', fontSize: 22, color: 'var(--color-text-2)' }}>
                  Type the name on your phone · full name or last name
                </div>
              )}
            </div>
          </div>
          <TvSideColumn seconds={timeLeft} total={QUESTION_SECONDS} players={players} answeredIds={answeredIds} captainId={captain?.id} />
        </div>
        {timeout}
      </TvStage>
    )
  }

  // ── The other modes ────────────────────────────────────────────────────────
  const careerSeasons = (game.careerSeasons as unknown as Question[]) ?? []
  const h2hPair = game.h2hCurrentPair as unknown as H2HPair | null
  const hlPair = game.hlCurrentPair as unknown as HLPair | null
  const result = isRevealing ? history[history.length - 1] : undefined

  return (
    <TvStage>
      {topBar}
      {gameMode === 'career' && (
        <TvCareer
          game={game as unknown as GameState}
          players={players}
          seasons={careerSeasons}
          question={currentQuestion}
          revealing={isRevealing}
          penalties={penalties}
          captainId={captain?.id}
          history={history}
          result={result}
          nextButton={nextButton}
        />
      )}
      {gameMode === 'h2h' && h2hPair && (
        <TvH2H
          pair={h2hPair}
          players={players}
          answers={answers}
          revealing={isRevealing}
          seconds={timeLeft}
          total={QUESTION_SECONDS}
          history={history}
          result={result}
          nextButton={nextButton}
        />
      )}
      {gameMode === 'higher-lower' && hlPair && (
        <TvHigherLower
          pair={hlPair}
          players={players}
          answers={answers}
          revealing={isRevealing}
          seconds={timeLeft}
          total={QUESTION_SECONDS}
          history={history}
          result={result}
          nextButton={nextButton}
        />
      )}
      {timeout}
    </TvStage>
  )
}
