'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { nanoid } from 'nanoid'
import { QRCodeSVG } from 'qrcode.react'
import { useStorage } from '@/lib/party/client'
import { useAssignBoss, useJoinGame, useStartGame } from '@/lib/party/mutations'
import { getOrCreateGuest } from '@/lib/guest'
import { Check, Copy, Play, Settings, Shirt } from 'lucide-react'
import { Jersey } from '@/components/game/Jersey'
import { jerseyFor } from '@/lib/jersey'
import { CaptainBadge, PlayerChip, RoomCode, TvStage, Wordmark } from '@/components/ice/game'
import { IceModal } from '@/components/ice/Modal'
import { RinkBackground } from '@/components/ice/RinkBackground'
import { captainOf, settingsChips } from '@/lib/room-view'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import type { CareerQuestion, H2HPair, HLPair, Player, Question } from '@/types/game'

interface LobbyPageProps {
  params: Promise<{ roomId: string }>
}

export default function LobbyPage({ params }: LobbyPageProps) {
  const router = useRouter()
  const [roomId, setRoomId] = useState('')
  const [myId, setMyId] = useState('')
  const [connectUrl, setConnectUrl] = useState('')
  const [copied, setCopied] = useState(false)
  const [starting, setStarting] = useState(false)
  const [bossModal, setBossModal] = useState<null | 'change' | 'start'>(null)
  const [pendingBossId, setPendingBossId] = useState('')

  const game = useStorage((root) => root.game)
  const joinGame = useJoinGame()
  const startGame = useStartGame()
  const assignBoss = useAssignBoss()
  const [hasJoined, setHasJoined] = useState(false)

  useEffect(() => {
    params.then(({ roomId }) => {
      setRoomId(roomId)
      const base = process.env.NEXT_PUBLIC_APP_URL || window.location.origin
      setConnectUrl(`${base}/${roomId}/connect`)
    })
  }, [params])

  useEffect(() => {
    if (!game || !roomId || hasJoined) return
    const g = getOrCreateGuest()
    const isHost = game.hostId === g.id || game.hostId === ''
    if (!isHost || game.hostPlays !== false) {
      if (!g.name?.trim()) {
        router.replace(`/${roomId}/connect?returnTo=lobby`)
        return
      }
      joinGame({ id: g.id, name: g.name })
    }
    setMyId(g.id)
    setHasJoined(true)
  }, [game, roomId, joinGame, hasJoined, router])

  useEffect(() => {
    if (!game || !roomId || !myId) return
    const isHost = game.hostId === myId
    if (isHost) return
    if (
      game.command === 'starting' ||
      game.command === 'answering' ||
      game.command === 'question'
    ) {
      router.push(`/${roomId}/player/${myId}`)
    }
  }, [game?.command, roomId, myId, router])

  function handleCopy() {
    navigator.clipboard.writeText(connectUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function handleAssignBoss(playerId: string | null) {
    assignBoss({ requesterId: myId, playerId })
  }

  async function handleStartGame() {
    if (!myId || starting) return
    const hostPlays = game?.hostPlays !== false
    const hasBoss = !!game?.bossId
    const playerList = (game?.players ?? []) as { id: string; name: string }[]
    if (!hostPlays && !hasBoss) {
      setPendingBossId(playerList[0]?.id ?? '')
      setBossModal('start')
      return
    }
    return doStartGame()
  }

  async function doStartGame() {
    setStarting(true)
    try {
      const today = new Date().toISOString().slice(0, 10)
      const dailyKey = `nhl-played-${today}`
      const excludeIds: string[] = JSON.parse(localStorage.getItem(dailyKey) ?? '[]')

      const gameMode = game?.gameMode ?? 'classic'
      const tiers = game?.difficultyTiers ?? ['easy', 'medium']
      const eras = game?.eras ?? ['1970s', '1980s', '1990s', '2000s', '2010s', '2020s']
      const count = game?.questionCount ?? 10
      const bossToken = game?.bossToken || nanoid(12)

      let questionSequence: Question[] = []
      let careerData: CareerQuestion[] | undefined
      let h2hPairs: H2HPair[] | undefined
      let hlPairs: HLPair[] | undefined

      if (gameMode === 'classic') {
        const res = await fetch('/api/questions/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tiers,
            eras,
            count,
            answerMode: game?.answerMode ?? 'multiplechoice',
            excludeIds,
            rookiesOnly: game?.rookiesOnly ?? false,
          }),
        })
        const data = (await res.json()) as { questions: Question[] }
        questionSequence = data.questions
      } else if (gameMode === 'career') {
        const playedCareerKey = `nhl-career-played-${today}`
        const excludePlayerIds: number[] = JSON.parse(localStorage.getItem(playedCareerKey) ?? '[]')
        const res = await fetch('/api/questions/generate-career', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            eras,
            count,
            minSeasons: game?.careerMinSeasons ?? 5,
            excludePlayerIds,
            difficultyTiers: tiers,
          }),
        })
        const data = (await res.json()) as { questions: Question[]; careerData: CareerQuestion[] }
        questionSequence = data.questions
        careerData = data.careerData
      } else if (gameMode === 'h2h') {
        const res = await fetch('/api/questions/generate-h2h', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tiers, eras, count }),
        })
        const data = (await res.json()) as { questions: Question[]; pairs: H2HPair[] }
        questionSequence = data.questions
        h2hPairs = data.pairs
      } else if (gameMode === 'higher-lower') {
        const res = await fetch('/api/questions/generate-hl', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tiers, eras, count, field: game?.hlComparisonField ?? 'points' }),
        })
        const data = (await res.json()) as { questions: Question[]; pairs: HLPair[] }
        questionSequence = data.questions
        hlPairs = data.pairs
      }

      startGame({
        requesterId: myId,
        questionSequence,
        bossToken,
        gameMode,
        careerData,
        h2hPairs,
        hlPairs,
      })

      const hostPlays = game?.hostPlays !== false
      if (hostPlays) {
        router.push(`/${roomId}/player/${myId}`)
      } else {
        router.push(`/${roomId}/game`)
      }
    } catch {
      setStarting(false)
    }
  }

  const players = (game?.players ?? []) as Player[]
  const isHost = game?.hostId === myId
  const canStart = players.length >= 1
  const captain = captainOf(game)
  const chips = settingsChips(game)
  const wide = useMediaQuery('(min-width: 1024px) and (min-height: 560px)')
  const joinHost = connectUrl.replace(/^https?:\/\//, '').replace(/\/[^/]+\/connect$/, '')
  const spectating = game?.hostPlays === false

  function openChange() {
    setPendingBossId(game?.bossId || players[0]?.id || '')
    setBossModal('change')
  }

  const startButton = isHost && (
    <button type="button" className={`sm-btn sm-btn--primary ${wide ? 'sm-btn--lg' : 'sm-btn--block'}`} disabled={!canStart || starting} onClick={handleStartGame}>
      {starting ? 'Dropping' : 'Drop the puck'}
      <Play size={wide ? 26 : 22} fill="currentColor" strokeWidth={0} aria-hidden />
    </button>
  )

  const copyButton = (
    <button type="button" className="sm-btn sm-btn--secondary" onClick={handleCopy} style={{ alignSelf: 'flex-start' }}>
      {copied ? <Check size={20} strokeWidth={2.6} aria-hidden /> : <Copy size={20} strokeWidth={2} aria-hidden />}
      {copied ? 'Copied' : 'Copy join link'}
    </button>
  )

  const captainPatch = (
    <div className="flex items-center gap-3.5" style={{ padding: '10px 12px 10px 10px', borderRadius: 14, background: 'var(--color-panel)' }}>
      {captain ? <CaptainBadge size="lg" /> : <span className="sm-captain sm-captain--lg" aria-hidden="true" style={{ background: 'transparent', border: '2px dashed var(--color-line-strong)', color: 'var(--color-text-faint)' }}>C</span>}
      <div style={{ fontSize: wide ? 20 : 16 }}>
        <span style={{ color: 'var(--color-text-muted)' }}>Captain</span>{' '}
        <span style={{ fontWeight: 700 }}>
          {captain ? `${captain.name} #${jerseyFor(captain).number}` : spectating ? 'not picked' : 'this screen'}
        </span>
      </div>
      {isHost && players.length > 0 && (
        <button type="button" className="sm-btn sm-btn--secondary" style={{ height: 44, fontSize: 16 }} onClick={openChange}>
          Change
        </button>
      )}
    </div>
  )

  const settingsRow = (
    <ul className="m-0 flex flex-1 list-none flex-wrap gap-2.5 p-0" aria-label="Settings">
      {chips.map((c, i) => (
        <li key={c} style={{ padding: '10px 16px', borderRadius: 999, background: 'var(--color-panel)', fontSize: wide ? 19 : 14, fontWeight: 600, color: i === 0 ? 'var(--color-text)' : 'var(--color-text-2)' }}>
          {c}
        </li>
      ))}
    </ul>
  )

  const modal = (
    <IceModal open={bossModal !== null} onClose={() => setBossModal(null)} label="Pick a captain">
      <div className="flex flex-col gap-2">
        <span className="sm-label">{bossModal === 'start' ? 'This screen only shows the game' : 'Who runs the game'}</span>
        <h2 className="sm-display m-0" style={{ fontSize: 40 }}>
          Pick a captain
        </h2>
        <p className="m-0" style={{ fontSize: 15, lineHeight: 1.5, color: 'var(--color-text-2)' }}>
          The captain wears the C and can pause, skip, reveal and move the game on from their phone.
        </p>
      </div>
      <div role="radiogroup" aria-label="Captain" className="flex flex-col gap-2">
        {players.map((player) => {
          const picked = pendingBossId === player.id
          return (
            <button
              key={player.id}
              type="button"
              role="radio"
              aria-checked={picked}
              onClick={() => setPendingBossId(player.id)}
              className="flex items-center gap-3 text-left"
              style={{
                minHeight: 60,
                padding: '6px 14px 6px 8px',
                borderRadius: 14,
                border: `2px solid ${picked ? 'var(--color-text)' : 'var(--color-line)'}`,
                background: 'transparent',
                color: 'var(--color-text)',
                cursor: 'pointer',
              }}
            >
              <Jersey jersey={jerseyFor(player)} size={44} decorative />
              <span className="flex-1 truncate" style={{ fontSize: 18, fontWeight: 700 }}>
                {player.name}
              </span>
              {picked && <CaptainBadge size="sm" />}
            </button>
          )
        })}
      </div>
      <div className="flex flex-wrap gap-2.5">
        {bossModal === 'change' && game?.bossId && (
          <button
            type="button"
            className="sm-btn sm-btn--secondary"
            onClick={() => {
              handleAssignBoss(null)
              setBossModal(null)
            }}
          >
            {spectating ? 'Clear captain' : 'Give it back to me'}
          </button>
        )}
        <span className="flex-1" />
        <button type="button" className="sm-btn sm-btn--secondary" onClick={() => setBossModal(null)}>
          Cancel
        </button>
        <button
          type="button"
          className="sm-btn sm-btn--primary"
          disabled={!pendingBossId || starting}
          onClick={() => {
            if (!pendingBossId) return
            handleAssignBoss(pendingBossId)
            const start = bossModal === 'start'
            setBossModal(null)
            if (start) doStartGame()
          }}
        >
          {bossModal === 'start' ? 'Drop the puck' : 'Make captain'}
        </button>
      </div>
    </IceModal>
  )

  if (wide === null) return <main data-theme="arena" className="min-h-dvh" />

  // The lobby is the host's screen, like setup, so it stays in the arena theme on
  // a phone too. Only the layout changes below 1024px.
  if (!wide) {
    return (
      <main data-theme="arena" className="sm-has-rink min-h-dvh">
        <div className="sm-phone">
          <header className="flex items-center justify-between">
            <Wordmark size={26} />
            <span className="sm-label" style={{ letterSpacing: 1 }}>
              Lobby
            </span>
          </header>
          <section className="flex flex-col items-start gap-3" aria-label="Join">
            <span style={{ fontSize: 16, fontWeight: 600, color: 'var(--color-text-2)' }}>Room code</span>
            {roomId && <RoomCode code={roomId} size="sm" />}
            <span style={{ fontSize: 14, color: 'var(--color-text-muted)' }}>
              Open {joinHost || 'the join page'} and type the four letters.
            </span>
            {copyButton}
          </section>
          {captainPatch}
          <section className="flex flex-col gap-2.5" aria-label="On the bench">
            <div className="flex items-baseline justify-between">
              <h1 className="phone-title m-0 uppercase">On the bench</h1>
              <span style={{ fontSize: 15, color: 'var(--color-text-muted)' }}>
                <b style={{ color: 'var(--color-text)' }}>{players.length}</b> {players.length === 1 ? 'player' : 'players'}
              </span>
            </div>
            {players.map((p) => (
              <PlayerChip key={p.id} name={p.id === myId ? `${p.name} · you` : p.name} jersey={jerseyFor(p)} online={p.isConnected !== false} captain={captain?.id === p.id} compact />
            ))}
          </section>
          <section className="flex flex-col gap-2" aria-label="Settings">
            <span className="sm-label">The game</span>
            {settingsRow}
          </section>
          <div className="mt-auto flex flex-col gap-2.5">
            {isHost ? (
              <>
                <button type="button" className="sm-btn sm-btn--secondary sm-btn--block" onClick={() => router.push(`/${roomId}/setup`)}>
                  <Settings size={18} strokeWidth={2} aria-hidden /> Edit settings
                </button>
                {startButton}
              </>
            ) : (
              <p className="m-0 flex items-center justify-center gap-3" role="status" style={{ minHeight: 60, fontSize: 16, color: 'var(--color-text-2)' }}>
                <span className="sm-dots-wait" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                Waiting for the captain to drop the puck
              </p>
            )}
          </div>
        </div>
        <RinkBackground fixed orient="v" />
        {modal}
      </main>
    )
  }

  const many = players.length > 12

  return (
    <TvStage>
      <header className="flex h-[104px] shrink-0 items-center justify-between px-16">
        <Wordmark size={44} />
        {captainPatch}
      </header>

      <div className="flex min-h-0 flex-1 gap-14 px-16 pt-4">
        <section className="sm-join-card flex w-[780px] shrink-0 flex-col gap-7 self-start" aria-label="Join the game">
          <div className="flex flex-col gap-1.5">
            <span className="sm-label" style={{ fontSize: 16, color: 'var(--color-lamp-text)' }}>Grab your phone</span>
            <span style={{ fontSize: 34, fontWeight: 700, lineHeight: 1.15 }}>
              Join at <span style={{ color: 'var(--color-text)' }}>{joinHost || 'the join page'}</span>
            </span>
          </div>
          <div className="flex items-center gap-7">
            {roomId && <RoomCode code={roomId} />}
            {connectUrl && (
              <div className="shrink-0" style={{ width: 168, height: 168, padding: 10, boxSizing: 'border-box', background: '#ffffff', borderRadius: 16 }} role="img" aria-label="QR code that opens the join page">
                <QRCodeSVG value={connectUrl} size={148} bgColor="#ffffff" fgColor="#0a1622" level="M" />
              </div>
            )}
          </div>
          <div className="flex items-center justify-between gap-6">
            <p className="m-0" style={{ fontSize: 22, lineHeight: 1.4, color: 'var(--color-text-2)' }}>
              Scan the code, or type the four letters.
            </p>
            {copyButton}
          </div>
        </section>

        <section className="flex min-w-0 flex-1 flex-col gap-5" aria-label="On the bench">
          <div className="flex items-baseline justify-between">
            <h1 className="tv-heading m-0 uppercase">On the bench</h1>
            <span style={{ fontSize: 22, color: 'var(--color-text-muted)' }}>
              <b className="sm-tnum" style={{ color: 'var(--color-text)' }}>{players.length}</b> {players.length === 1 ? 'player' : 'players'}
            </span>
          </div>
          <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${many ? 3 : 2}, minmax(0, 1fr))` }}>
            {players.map((p) => (
              <div key={p.id} className="sm-slide-in">
                <PlayerChip name={p.name} jersey={jerseyFor(p)} online={p.isConnected !== false} captain={captain?.id === p.id} compact={many} />
              </div>
            ))}
            {/* Open seats fill the bench up to four, so an empty lobby looks like it is waiting, not broken. */}
            {Array.from({ length: Math.max(0, 4 - players.length) }, (_, i) => (
              <div key={`open-${i}`} className="sm-open-seat" style={{ animationDelay: `${i * 0.25}s` }}>
                <Shirt size={48} strokeWidth={2} aria-hidden />
                <span>{players.length === 0 && i === 0 ? 'Waiting for the first player' : 'Open seat'}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <footer className="mt-8 flex h-32 shrink-0 items-center gap-6 px-16" style={{ background: 'var(--color-sunk)', borderTop: 'var(--border-redline) solid var(--color-rink-red-strong)' }}>
        {settingsRow}
        {isHost ? (
          <>
            <button type="button" className="sm-btn sm-btn--secondary" style={{ height: 64, fontSize: 20, padding: '0 24px' }} onClick={() => router.push(`/${roomId}/setup`)}>
              Edit settings
            </button>
            {startButton}
          </>
        ) : (
          <span style={{ fontSize: 20, color: 'var(--color-text-muted)' }}>Waiting for the captain</span>
        )}
      </footer>
      {modal}
    </TvStage>
  )
}
