'use client'

/**
 * The player's phone: the stick in your hand. Your sweater, score and rank on top,
 * the timer bar, hints, the answer input for the mode, powerups, and the captain
 * bar docked at the bottom when you hold the controls.
 */

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Play } from 'lucide-react'
import { useStorage } from '@/lib/party/client'
import {
  useAdvanceToNext,
  useBuzzIn,
  useCancelCareerBuzz,
  useNextCareerRound,
  useRefreshCareerData,
  useNextH2HRound,
  useNextHLRound,
  useNextQuestion,
  useRematch,
  useRequestHint,
  useActivatePowerup,
  useRevealAnswers,
  useRevealCareerAnswer,
  useRevealH2HAnswers,
  useRevealHLAnswers,
  useRevealNextCareerSeason,
  useSkipQuestion,
  useSetGamePaused,
  useSetJersey,
  useSubmitAnswer,
  useSubmitCareerAnswer,
  useTickCountdown,
} from '@/lib/party/mutations'
import { getOrCreateGuest } from '@/lib/guest'
import { useHostStateMachine } from '@/hooks/useHostStateMachine'
import { useQuestionTimeLeft } from '@/hooks/useQuestionTimeLeft'
import { useGameCompletion } from '@/hooks/useGameCompletion'
import { useCareerPenalties } from '@/hooks/useCareerPenalties'
import { questionPausedAt } from '@/lib/game/room-clock'
import { PlayerNameInput } from '@/components/game/PlayerNameInput'
import { Jersey } from '@/components/game/Jersey'
import { SweaterPicker } from '@/components/game/SweaterPicker'
import { RinkBackground } from '@/components/ice/RinkBackground'
import { IceModal } from '@/components/ice/Modal'
import { StatStrip, TimerBar, Wordmark, CaptainBadge } from '@/components/ice/game'
import { CareerTable, WorthBands, careerWorth } from '@/components/ice/career'
import { roundRows } from '@/components/ice/tv'
import { MODE_NAME, POSITIONS, captainOf } from '@/lib/room-view'
import {
  BackOnTheIce,
  BigPick,
  BuzzButton,
  CaptainBar,
  CentreState,
  ChoiceList,
  FinalBoard,
  FloorBanner,
  InTheBox,
  LockedIn,
  PhoneHeader,
  PhoneHints,
  PowerupTray,
  RoundResult,
  Timeout,
} from '@/components/ice/phone'
import { currentStreak } from '@/lib/streaks'
import { jerseyFor, takenNumbers } from '@/lib/jersey'
import { saveJersey } from '@/lib/jersey-storage'
import type { GameState, H2HPair, Jersey as JerseyData, HintType, HLPair, Player, PowerupType, Question, QuestionResult } from '@/types/game'
import { CAREER_REVEAL_INTERVAL_MS, POWERUP_INITIAL_CHARGES } from '@/types/game'

const QUESTION_SECONDS = 30
const season = (s: string) => s.replace('-', '–')
const fullName = (q: Pick<Question, 'firstName' | 'lastName'>) => `${q.firstName} ${q.lastName}`.trim()

interface PlayerPageProps {
  params: Promise<{ roomId: string; playerId: string }>
}

export default function PlayerPage({ params: paramsPromise }: PlayerPageProps) {
  const router = useRouter()
  const [roomId, setRoomId] = useState('')
  const [playerId, setPlayerId] = useState('')
  const [myId, setMyId] = useState('')
  const [typingOnTouch, setTypingOnTouch] = useState(false)
  const [careerGuess, setCareerGuess] = useState('')
  const isField = (node: EventTarget) => node instanceof HTMLInputElement && node.type !== 'checkbox'
  const onFieldFocus = (event: React.FocusEvent) => {
    if (isField(event.target) && window.matchMedia('(pointer: coarse)').matches) setTypingOnTouch(true)
  }
  const onFieldBlur = (event: React.FocusEvent) => { if (isField(event.target)) setTypingOnTouch(false) }

  const game = useStorage((root) => root.game)

  // ── Mutations ──────────────────────────────────────────────────────────────
  const submitAnswer = useSubmitAnswer()
  const requestHint = useRequestHint()
  const activatePowerup = useActivatePowerup()
  const advanceToNext = useAdvanceToNext()
  const skipQuestion = useSkipQuestion()
  const setGamePaused = useSetGamePaused()
  const setJersey = useSetJersey()
  const [dressing, setDressing] = useState<JerseyData | null>(null)
  const revealAnswers = useRevealAnswers()
  const rematch = useRematch()
  const tickCountdown = useTickCountdown()
  const nextQuestion = useNextQuestion()
  const nextCareerRound = useNextCareerRound()
  const refreshCareerData = useRefreshCareerData()
  const revealNextCareerSeason = useRevealNextCareerSeason()
  const buzzIn = useBuzzIn()
  const cancelCareerBuzz = useCancelCareerBuzz()
  const submitCareerAnswer = useSubmitCareerAnswer()
  const revealCareerAnswer = useRevealCareerAnswer()
  const nextH2HRound = useNextH2HRound()
  const revealH2HAnswers = useRevealH2HAnswers()
  const nextHLRound = useNextHLRound()
  const revealHLAnswers = useRevealHLAnswers()

  useEffect(() => {
    paramsPromise.then(({ roomId, playerId }) => {
      setRoomId(roomId)
      setPlayerId(playerId)
    })
    const guest = getOrCreateGuest()
    setMyId(guest.id)
  }, [paramsPromise])

  // ── Derived state ──────────────────────────────────────────────────────────
  const isHost = game?.hostId === myId
  const isBoss = game?.bossId === myId
  const isController = isHost || isBoss
  const isPaused = Boolean(game?.pausedAt)
  const penalties = useCareerPenalties(game?.careerPenaltyEndsAt, game?.pausedAt, game?.command === 'answering')
  const gameMode = game?.gameMode ?? 'classic'
  useGameCompletion(
    roomId && game?.session ? `room:${roomId}:${game.session}` : undefined,
    `/${roomId}/player/${playerId}`,
    gameMode,
    game?.command === 'finished' ? 'finished' : game && ['starting', 'question', 'answering', 'revealing', 'next'].includes(game.command) ? 'active' : 'other',
  )
  const answeredCount = Object.keys(game?.answers ?? {}).length

  const players = (game?.players as unknown as Player[]) ?? []
  const me = players.find((p) => p.id === myId)
  const myRank = [...players].sort((a, b) => b.score - a.score).findIndex((p) => p.id === myId) + 1

  const mySelected = (game?.answers as Record<string, string> | undefined)?.[myId]
  const hasAnswered = myId ? Boolean(mySelected) : false
  const connectedPlayers = players.filter((p) => p.isConnected)

  const currentQuestion = game?.currentQuestion as unknown as Question | null
  const careerSeasons = (game?.careerSeasons as unknown as Question[]) ?? []
  const revealedSeasonCount = game?.revealedSeasonCount ?? 0
  const buzzedInPlayerId = game?.buzzedInPlayerId ?? ''
  const h2hCurrentPair = game?.h2hCurrentPair as unknown as H2HPair | null
  const hlCurrentPair = game?.hlCurrentPair as unknown as HLPair | null
  const history = (game?.questionHistory as unknown as QuestionResult[]) ?? []

  const sharedHints = ((game?.hintsUsed as unknown as string[]) ?? []) as HintType[]
  const myPowerupCharges: Record<PowerupType, number> = {
    eliminate:
      (game?.playerPowerups as Record<string, Record<string, number>>)?.[myId]?.eliminate ??
      (game?.powerupsEnabled ? POWERUP_INITIAL_CHARGES.eliminate : 0),
    doubledown:
      (game?.playerPowerups as Record<string, Record<string, number>>)?.[myId]?.doubledown ??
      (game?.powerupsEnabled ? POWERUP_INITIAL_CHARGES.doubledown : 0),
    freeze:
      (game?.playerPowerups as Record<string, Record<string, number>>)?.[myId]?.freeze ??
      (game?.powerupsEnabled ? POWERUP_INITIAL_CHARGES.freeze : 0),
    extrahint:
      (game?.playerPowerups as Record<string, Record<string, number>>)?.[myId]?.extrahint ??
      (game?.powerupsEnabled ? POWERUP_INITIAL_CHARGES.extrahint : 0),
  }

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

  const questionDurationMs = gameMode === 'career'
    ? careerSeasons.length * CAREER_REVEAL_INTERVAL_MS
    : QUESTION_SECONDS * 1000
  const questionTimeLeft = useQuestionTimeLeft(
    game?.questionStartsAt,
    game?.command === 'answering',
    questionDurationMs,
    gameMode === 'career' ? game?.careerPausedDurationMs : 0,
    game ? questionPausedAt(game) : undefined,
  )

  useEffect(() => {
    if (!roomId || !isHost || game?.command !== 'rematch') return
    router.push(`/${roomId}/lobby`)
  }, [game?.command, isHost, roomId, router])

  // Remember what has been played today so the pool does not repeat itself.
  useEffect(() => {
    if (!game || game.command !== 'finished') return
    const today = new Date().toISOString().slice(0, 10)

    if (gameMode === 'career') {
      const careerDataArr = (game.careerData as unknown as { playerId: number }[]) ?? []
      if (careerDataArr.length === 0) return
      const key = `nhl-career-played-${today}`
      const existing: number[] = JSON.parse(localStorage.getItem(key) ?? '[]')
      const merged = [...new Set([...existing, ...careerDataArr.map((c) => c.playerId)])]
      localStorage.setItem(key, JSON.stringify(merged))
    } else {
      const played = (game.playedQuestions as unknown as Question[]) ?? []
      if (played.length === 0) return
      const key = `nhl-played-${today}`
      const existing: string[] = JSON.parse(localStorage.getItem(key) ?? '[]')
      const merged = [...new Set([...existing, ...played.map((q) => q.id)])]
      localStorage.setItem(key, JSON.stringify(merged))
    }
  }, [game?.command, gameMode])

  // A typed answer belongs to one round, and to one turn on the floor in Career.
  const holdsFloor = Boolean(myId) && buzzedInPlayerId === myId
  useEffect(() => {
    setCareerGuess('')
  }, [game?.currentQuestionIndex, holdsFloor])

  // ── Handlers ───────────────────────────────────────────────────────────────
  function handleAnswer(answer: string) {
    if (!myId) return
    submitAnswer({ playerId: myId, answer })
  }

  function handleHint(type: HintType) {
    requestHint({ hintType: type })
  }

  function handlePowerup(type: PowerupType) {
    if (!myId) return
    activatePowerup({ playerId: myId, powerupType: type })
  }

  function handleBuzzIn() {
    if (!myId) return
    buzzIn({ playerId: myId })
  }

  function handleCareerAnswer(answer: string) {
    if (!myId) return
    submitCareerAnswer({ playerId: myId, answer })
  }

  const shell = (children: React.ReactNode, opts: { theme?: 'ice' | 'arena'; rink?: boolean } = {}) => (
    <main data-theme={opts.theme ?? 'ice'} className="sm-has-rink min-h-dvh" onFocus={onFieldFocus} onBlur={onFieldBlur}>
      <div className="sm-phone">{children}</div>
      {opts.rink !== false && <RinkBackground fixed orient="v" />}
    </main>
  )

  if (!game) return shell(<BackOnTheIce room={roomId} />)

  const isAnswering = game.command === 'answering'
  const isRevealing = game.command === 'revealing'
  const isActive = isAnswering || isRevealing
  const myEliminated = ((game.playerEliminatedChoices as unknown as Record<string, string[]>) ?? {})[myId] ?? []
  const choices = (game.choices as unknown as string[]) ?? []
  const myStreak = currentStreak(history, myId)
  const activePowerup = game.activePowerup as unknown as { type: PowerupType; playerId: string } | null
  const captain = captainOf(game as unknown as GameState)
  const round = (game.currentQuestionIndex ?? 0) + 1
  const rounds = game.questionCount ?? 10
  const answeredAt = (game.answeredAt as Record<string, number> | undefined) ?? {}
  const pauser = captain?.name
  const thinking = Math.max(0, connectedPlayers.length - answeredCount)

  const revealNow = () => {
    if (gameMode === 'career') revealCareerAnswer(myId)
    else if (gameMode === 'h2h') revealH2HAnswers(myId)
    else if (gameMode === 'higher-lower') revealHLAnswers(myId)
    else revealAnswers(myId)
  }
  const dockVisible = !typingOnTouch
  const captainBar =
    isController && dockVisible ? (
      <CaptainBar
        paused={isPaused}
        onPause={isAnswering || game.command === 'starting' ? () => setGamePaused({ requesterId: myId, paused: !isPaused }) : undefined}
        onSkip={isAnswering ? () => skipQuestion(myId) : undefined}
        onReveal={isAnswering ? revealNow : undefined}
        onNext={isRevealing ? () => advanceToNext(myId) : undefined}
        nextLabel={round >= rounds ? 'Full time' : 'Next round'}
      />
    ) : null

  const timeout = isPaused && (
    <>
      <Timeout by={pauser} clock={isAnswering ? `0:${String(Math.ceil(questionTimeLeft)).padStart(2, '0')}` : undefined} />
      {isController && (
        <div data-theme="arena" className="fixed inset-x-0 bottom-0 z-[61] p-4" style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom))', background: 'transparent' }}>
          <button type="button" className="sm-btn sm-btn--primary sm-btn--block mx-auto max-w-[448px]" onClick={() => setGamePaused({ requesterId: myId, paused: false })}>
            <Play size={22} fill="currentColor" strokeWidth={0} aria-hidden /> Resume
          </button>
        </div>
      )}
    </>
  )

  const header = me ? (
    <PhoneHeader name={me.name} jersey={jerseyFor(me)} score={me.score} rank={myRank || players.length} of={players.length} captain={captain?.id === myId} />
  ) : (
    <header className="flex items-center justify-between">
      <Wordmark size={26} />
    </header>
  )

  const timer = (label: string) =>
    isAnswering && gameMode !== 'career' ? <TimerBar seconds={questionTimeLeft} total={QUESTION_SECONDS} label={label} /> : null

  // The result of the round just revealed, for me.
  const lastResult = isRevealing ? history[history.length - 1] : undefined
  const myRow = lastResult ? roundRows(players, lastResult, answeredAt).find((r) => r.player.id === myId) : undefined
  const resultCard = (answerText: string, detail?: string) =>
    myRow && me ? (
      <RoundResult
        correct={myRow.correct}
        points={myRow.points}
        answer={answerText}
        detail={detail}
        total={me.score}
        rank={myRow.rank}
        move={myRow.move}
        streak={myStreak}
      />
    ) : (
      <CentreState>
        <span className="phone-title uppercase">The answer</span>
        <span style={{ fontSize: 20, fontWeight: 700 }}>{answerText}</span>
      </CentreState>
    )

  // ── Full time ──────────────────────────────────────────────────────────────
  if (game.command === 'finished') {
    return shell(
      <>
        {header}
        <FinalBoard
          players={players}
          history={history}
          myId={myId}
          modeName={MODE_NAME[gameMode]}
          captainName={captain?.name}
          onRematch={isController ? () => rematch(myId) : undefined}
          onSettings={isController ? () => router.push(`/${roomId}/setup`) : undefined}
        />
      </>,
    )
  }

  // ── On the bench ───────────────────────────────────────────────────────────
  if (game.command === 'idle' || game.command === 'rematch') {
    return (
      <>
        {shell(
          <>
            <header className="flex items-center justify-between">
              <Wordmark size={26} />
              <span className="sm-tnum" style={{ padding: '6px 12px', borderRadius: 999, background: 'var(--color-inverse)', color: 'var(--color-on-inverse)', fontSize: 14, fontWeight: 700, letterSpacing: 1 }}>
                ROOM {roomId.toUpperCase()}
              </span>
            </header>
            <CentreState>
              {me && <Jersey jersey={jerseyFor(me)} name={me.name} size={180} />}
              <span className="phone-title uppercase">{me ? `${me.name} · on the bench` : 'On the bench'}</span>
              <span className="flex items-center gap-3" style={{ fontSize: 16, color: 'var(--color-text-2)' }} role="status">
                <span className="sm-dots-wait" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                Waiting for the captain to drop the puck
              </span>
              {me && (
                <button type="button" className="sm-btn sm-btn--secondary" onClick={() => setDressing(jerseyFor(me))}>
                  Change sweater
                </button>
              )}
            </CentreState>
            <section className="flex flex-col gap-2" aria-label="On the bench">
              <span className="sm-label">On the bench · {players.length}</span>
              <div className="flex flex-wrap gap-2">
                {players.map((p) => (
                  <span key={p.id} className="flex items-center gap-1.5" style={{ padding: '4px 10px 4px 4px', borderRadius: 999, background: 'var(--color-panel)', fontSize: 14, fontWeight: 600 }}>
                    <Jersey jersey={jerseyFor(p)} size={28} decorative />
                    <span className="max-w-[140px] truncate">{p.name}</span>
                    {captain?.id === p.id && <CaptainBadge size="sm" />}
                  </span>
                ))}
              </div>
            </section>
          </>,
        )}
        <IceModal open={dressing !== null} onClose={() => setDressing(null)} label="Change sweater">
          {dressing && (
            <div data-theme="ice" className="-m-6 flex flex-col gap-4 p-6" style={{ borderRadius: 'var(--radius-panel)' }}>
              <div className="flex items-center gap-4">
                <Jersey jersey={dressing} name={me?.name} size={110} />
                <h2 className="phone-title m-0 uppercase">Change sweater</h2>
              </div>
              <SweaterPicker
                jersey={dressing}
                onChange={setDressing}
                taken={takenNumbers(players, myId)}
                takenBy={players
                  .filter((p) => p.id !== myId && p.jersey)
                  .sort((a, b) => a.jersey!.number - b.jersey!.number)
                  .map((p) => `${p.jersey!.number} ${p.name}`)
                  .join(' · ')}
              />
              <div className="grid grid-cols-2 gap-2.5">
                <button type="button" className="sm-btn sm-btn--secondary" onClick={() => setDressing(null)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="sm-btn sm-btn--primary"
                  onClick={() => {
                    setJersey({ playerId: myId, jersey: dressing })
                    saveJersey(dressing)
                    setDressing(null)
                  }}
                >
                  Wear it
                </button>
              </div>
            </div>
          )}
        </IceModal>
      </>
    )
  }

  // ── Puck drop ──────────────────────────────────────────────────────────────
  if (game.command === 'starting' || !isActive) {
    return shell(
      <>
        {header}
        <CentreState>
          <span className="sm-label">{game.command === 'starting' ? 'Puck drop in' : 'Get ready'}</span>
          <span className="sm-display sm-tnum" style={{ fontSize: 200, lineHeight: 0.8, color: 'var(--color-lamp)' }} role="status">
            {game.countdownTime || '·'}
          </span>
          <span style={{ fontSize: 16, color: 'var(--color-text-muted)' }}>
            Round {round} / {rounds} · {MODE_NAME[gameMode]}
          </span>
        </CentreState>
        {captainBar}
        {timeout}
      </>,
    )
  }

  // ── Classic ────────────────────────────────────────────────────────────────
  if (gameMode === 'classic' && currentQuestion) {
    const q = currentQuestion
    if (isRevealing) {
      const mine = lastResult?.playerAnswers?.[myId]
      const said = mine?.answer
      return shell(
        <>
          {header}
          {resultCard(fullName(q), mine?.correct ? (activePowerup?.playerId === myId && activePowerup.type === 'doubledown' ? 'doubled' : undefined) : said ? `you said ${said}` : 'no answer')}
          <StatStrip stats={q} />
          <p className="m-0 text-center" style={{ fontSize: 14, color: 'var(--color-text-muted)' }}>
            {[q.teamNames, POSITIONS[q.positionCode] ?? q.positionCode, season(q.season)].filter(Boolean).join(' · ')}
          </p>
          {captainBar}
          {timeout}
        </>,
      )
    }

    const hints = game.hintsEnabled
      ? [
          { type: 'era' as HintType, label: 'Era', value: season(q.season) },
          { type: 'team' as HintType, label: 'Team', value: q.teamNames },
          { type: 'position' as HintType, label: 'Position', value: POSITIONS[q.positionCode] ?? q.positionCode },
        ]
      : []
    const multiple = game.answerMode === 'multiplechoice' && choices.length > 0
    return shell(
      <>
        {header}
        {timer(`Round ${round} / ${rounds} · Classic`)}
        {hints.length > 0 && <PhoneHints hints={hints} used={sharedHints} onUse={handleHint} disabled={isPaused} />}
        <StatStrip stats={q} revealed={game.revealedColumns ?? 5} />
        {multiple ? (
          <ChoiceList choices={choices} cut={myEliminated} selected={mySelected} onPick={(c) => !hasAnswered && handleAnswer(c)} disabled={isPaused} />
        ) : hasAnswered ? (
          <LockedIn answer={mySelected} note={activePowerup?.playerId === myId && activePowerup.type === 'doubledown' ? 'Double down on' : undefined} thinking={thinking} />
        ) : (
          <div className="flex flex-col gap-1.5">
            <span className="phone-title uppercase">Who is it?</span>
            <PlayerNameInput value={careerGuess} setValue={setCareerGuess} onSubmit={handleAnswer} disabled={isPaused} />
            <span className="text-center" style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
              One answer, no changes after this.
            </span>
          </div>
        )}
        {multiple && hasAnswered && (
          <p className="m-0 text-center" role="status" style={{ fontSize: 14, color: 'var(--color-text-muted)' }}>
            {thinking > 0 ? `${thinking} ${thinking === 1 ? 'player' : 'players'} still thinking` : 'Everyone is in'}
          </p>
        )}
        {game.powerupsEnabled && dockVisible && (
          <PowerupTray
            charges={myPowerupCharges}
            answerMode={game.answerMode}
            revealMode={game.revealMode}
            frozen={Boolean(game.freezeActive)}
            activeType={activePowerup?.playerId === myId ? activePowerup.type : null}
            answered={hasAnswered}
            onActivate={handlePowerup}
          />
        )}
        <div className="mt-auto" />
        {captainBar}
        {timeout}
      </>,
    )
  }

  // ── Career ─────────────────────────────────────────────────────────────────
  if (gameMode === 'career' && careerSeasons.length > 0) {
    const total = careerSeasons.length
    const shown = isRevealing ? total : revealedSeasonCount
    const floor = players.find((p) => p.id === buzzedInPlayerId)
    const myPenalty = penalties[myId] ?? 0
    if (isRevealing && currentQuestion) {
      const mine = lastResult?.playerAnswers?.[myId]
      return shell(
        <>
          {header}
          {resultCard(fullName(currentQuestion), mine?.answer && !mine.correct ? `you said ${mine.answer}` : mine?.correct ? `${total} seasons` : 'no buzz')}
          {captainBar}
          {timeout}
        </>,
      )
    }
    const hints = game.hintsEnabled && currentQuestion
      ? [
          { type: 'team' as HintType, label: 'Team', value: 'In the table' },
          { type: 'position' as HintType, label: 'Position', value: POSITIONS[currentQuestion.positionCode] ?? currentQuestion.positionCode },
          ...(game.careerShowYears === false ? [{ type: 'era' as HintType, label: 'Era', value: careerSeasons[0]?.era ?? '' }] : []),
        ]
      : []
    return shell(
      <>
        {header}
        <div className="flex flex-col gap-1.5">
          <div className="flex justify-between" style={{ fontSize: 14, fontWeight: 600 }}>
            <span style={{ color: 'var(--color-text-muted)' }}>
              Round {round} / {rounds} · Career
            </span>
            <span className="sm-tnum">
              {shown} of {total} seasons
            </span>
          </div>
          <WorthBands shown={shown} total={total} size="phone" />
        </div>
        {floor && floor.id !== myId && <FloorBanner name={floor.name} jersey={jerseyFor(floor)} />}
        <CareerTable seasons={careerSeasons} shown={shown} showYears={game.careerShowYears !== false} showTeam={sharedHints.includes('team')} size="phone" fold={5} />
        {buzzedInPlayerId === myId ? (
          <div className="flex flex-col gap-2.5" aria-label="Your answer">
            <span className="phone-title uppercase">You have the floor</span>
            <span style={{ fontSize: 14, color: 'var(--color-text-muted)' }}>The reveal is paused. One answer.</span>
            <PlayerNameInput value={careerGuess} setValue={setCareerGuess} onSubmit={handleCareerAnswer} autoFocus disabled={isPaused} />
            <button type="button" className="sm-btn sm-btn--secondary sm-btn--block" onClick={() => cancelCareerBuzz({ playerId: myId })}>
              Let it go
            </button>
          </div>
        ) : myPenalty > 0 ? (
          <InTheBox seconds={myPenalty} />
        ) : floor ? (
          <p className="m-0 text-center" style={{ fontSize: 15, color: 'var(--color-text-muted)' }} role="status">
            Seasons paused while {floor.name} answers.
          </p>
        ) : (
          <BuzzButton onBuzz={handleBuzzIn} worth={careerWorth(shown, total)} disabled={isPaused} />
        )}
        {hints.length > 0 && <PhoneHints hints={hints} used={sharedHints} onUse={handleHint} disabled={isPaused} />}
        <div className="mt-auto" />
        {captainBar}
        {timeout}
      </>,
    )
  }

  // ── Head-to-Head ───────────────────────────────────────────────────────────
  if (gameMode === 'h2h' && h2hCurrentPair) {
    const pair = h2hCurrentPair
    if (isRevealing) {
      const mine = lastResult?.playerAnswers?.[myId]
      const side = pair.correctSide === 'left' ? 'Left' : 'Right'
      return shell(
        <>
          {header}
          {resultCard(`${pair.targetName} was ${side.toLowerCase()}`, mine?.answer ? undefined : 'no pick')}
          {captainBar}
          {timeout}
        </>,
      )
    }
    return shell(
      <>
        {header}
        {timer(`Round ${round} / ${rounds}`)}
        <div className="my-2 text-center">
          <div style={{ fontSize: 16, color: 'var(--color-text-muted)' }}>Which one is</div>
          <div className="sm-display" style={{ fontSize: 44, lineHeight: 0.95 }}>
            {pair.targetName}?
          </div>
        </div>
        <div className="flex flex-col gap-2">
          {(['left', 'right'] as const).map((k) => (
            <div key={k} className="flex flex-col gap-1">
              <span className="sm-label" style={{ fontSize: 12 }}>
                {k} · {season(pair[k].season)} · {pair[k].positionCode}
              </span>
              <StatStrip stats={pair[k]} />
            </div>
          ))}
        </div>
        <div className="flex gap-2.5">
          {(['left', 'right'] as const).map((k) => (
            <BigPick
              key={k}
              label={k === 'left' ? 'Left' : 'Right'}
              icon={k}
              picked={mySelected === k}
              dim={Boolean(mySelected) && mySelected !== k}
              disabled={hasAnswered || isPaused}
              onClick={() => !hasAnswered && submitAnswer({ playerId: myId, answer: k })}
            />
          ))}
        </div>
        <p className="m-0 text-center" style={{ fontSize: 13, color: 'var(--color-text-muted)' }} role="status">
          {hasAnswered ? (thinking > 0 ? `${thinking} still thinking` : 'Everyone is in') : 'Same left and right as the TV.'}
        </p>
        <div className="mt-auto" />
        {captainBar}
        {timeout}
      </>,
    )
  }

  // ── Higher / Lower ─────────────────────────────────────────────────────────
  if (gameMode === 'higher-lower' && hlCurrentPair) {
    const pair = hlCurrentPair
    const statName = { points: 'points', goals: 'goals', assists: 'assists', penaltyMinutes: 'penalty minutes', gamesPlayed: 'games' }[pair.field] ?? pair.field
    if (isRevealing) {
      const mine = lastResult?.playerAnswers?.[myId]
      return shell(
        <>
          {header}
          {resultCard(`${pair.challengeValue} ${statName} · ${pair.correctAnswer}`, mine?.answer ? undefined : 'no call')}
          {captainBar}
          {timeout}
        </>,
      )
    }
    return shell(
      <>
        {header}
        {timer(`Round ${round} / ${rounds} · ${statName.charAt(0).toUpperCase()}${statName.slice(1)}`)}
        <div className="flex flex-col gap-1.5" style={{ padding: 16, borderRadius: 16, background: 'var(--color-panel)' }}>
          <span style={{ fontSize: 14, color: 'var(--color-text-muted)' }}>
            Did <b style={{ color: 'var(--color-text)' }}>{fullName(pair.challenge)}</b> ({season(pair.challenge.season)}) have more {statName} than
          </span>
          <span className="flex items-baseline gap-2.5">
            <span className="sm-display sm-tnum" style={{ fontSize: 64, lineHeight: 1 }}>
              {pair.referenceValue}
            </span>
            <span style={{ fontSize: 14, color: 'var(--color-text-muted)' }}>
              {fullName(pair.reference)} · {season(pair.reference.season)}
            </span>
          </span>
        </div>
        {(['higher', 'lower'] as const).map((k) => (
          <BigPick
            key={k}
            label={k === 'higher' ? 'Higher' : 'Lower'}
            icon={k === 'higher' ? 'up' : 'down'}
            picked={mySelected === k}
            dim={Boolean(mySelected) && mySelected !== k}
            disabled={hasAnswered || isPaused}
            onClick={() => !hasAnswered && submitAnswer({ playerId: myId, answer: k })}
          />
        ))}
        <div className="mt-auto" />
        {captainBar}
        {timeout}
      </>,
    )
  }

  return shell(<BackOnTheIce jersey={me ? jerseyFor(me) : undefined} room={roomId} score={me?.score} />)
}
