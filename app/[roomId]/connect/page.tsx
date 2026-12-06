'use client'

import { useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useStorage } from '@/lib/party/client'
import { useClaimBoss, useJoinGame, useSetJersey } from '@/lib/party/mutations'
import { getOrCreateGuest, updateGuestName } from '@/lib/guest'
import { defaultJersey, nextFreeNumber } from '@/lib/jersey'
import { loadSavedJersey, saveJersey } from '@/lib/jersey-storage'
import type { Jersey as JerseyData, Player } from '@/types/game'
import { Jersey } from '@/components/game/Jersey'
import { SweaterPicker } from '@/components/game/SweaterPicker'
import { CaptainBadge, Wordmark } from '@/components/ice/game'
import { RinkBackground } from '@/components/ice/RinkBackground'

interface ConnectPageProps {
  params: Promise<{ roomId: string }>
}

export default function ConnectPage({ params }: ConnectPageProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [roomId, setRoomId] = useState('')
  const [name, setName] = useState('')
  const [guestId, setGuestId] = useState('')
  const [joining, setJoining] = useState(false)
  const [picked, setPicked] = useState<JerseyData | null>(null)

  const game = useStorage((root) => root.game)
  const joinGame = useJoinGame()
  const setJersey = useSetJersey()
  const claimBoss = useClaimBoss()

  const players = (game?.players ?? []) as Player[]
  const others = players.filter((p) => p.id !== guestId)
  const taken = new Set(others.flatMap((p) => (p.jersey ? [p.jersey.number] : [])))
  const takenBy = others
    .filter((p) => p.jersey)
    .sort((a, b) => a.jersey!.number - b.jersey!.number)
    .map((p) => `${p.jersey!.number} ${p.name}`)
    .join(' · ')

  // Your saved sweater (or a starter one), with its number moved off any clash.
  const base = picked ?? (guestId ? (loadSavedJersey() ?? defaultJersey(guestId)) : null)
  const jersey = base && taken.has(base.number)
    ? { ...base, number: nextFreeNumber(base.number, taken) }
    : base

  const bossToken = searchParams.get('boss')

  useEffect(() => {
    params.then(({ roomId }) => setRoomId(roomId))
    const guest = getOrCreateGuest()
    setGuestId(guest.id)
    setName(guest.name ?? '')
  }, [params])

  function handleJoin() {
    if (!name.trim() || !guestId || !jersey) return
    setJoining(true)
    updateGuestName(name.trim())
    saveJersey(jersey)
    joinGame({ id: guestId, name: name.trim(), jersey })
    // Already in the room (a rejoin): the join is ignored, so update the sweater directly.
    if (players.some((p) => p.id === guestId)) setJersey({ playerId: guestId, jersey })
    if (bossToken) {
      claimBoss({ playerId: guestId, token: bossToken })
    }
    router.push(
      searchParams.get('returnTo') === 'lobby'
        ? `/${roomId}/lobby`
        : `/${roomId}/player/${guestId}`,
    )
  }

  const nameId = 'join-name'
  return (
    <main data-theme="ice" data-scheme="auto" className="sm-has-rink min-h-dvh">
      <div className="sm-phone" style={{ gap: 18, paddingTop: 20 }}>
        <header className="flex items-center justify-between">
          <Wordmark size={26} />
          <span className="sm-tnum" style={{ padding: '6px 12px', borderRadius: 999, background: 'var(--color-inverse)', color: 'var(--color-on-inverse)', fontSize: 14, fontWeight: 700, letterSpacing: 1 }}>
            ROOM {roomId.toUpperCase() || '·'}
          </span>
        </header>

        {bossToken && (
          <div className="sm-captainbar">
            <CaptainBadge />
            <span className="sm-captainbar__text">You will be captain: pause, skip, reveal and move the game on.</span>
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <label htmlFor={nameId} style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text-2)' }}>
            Your name
          </label>
          <div className="sm-field">
            <input
              id={nameId}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleJoin()}
              maxLength={40}
              autoComplete="nickname"
              placeholder="Name on the board"
            />
            <span className="sm-tnum" style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
              {name.length}/40
            </span>
          </div>
        </div>

        {jersey && (
          <div className="flex items-center gap-4 py-1">
            <Jersey jersey={jersey} name={name || undefined} size={150} />
            <div className="flex min-w-0 flex-col gap-1">
              <span className="phone-title uppercase">Your sweater</span>
              <span style={{ fontSize: 14, lineHeight: 1.4, color: 'var(--color-text-muted)' }}>This is how the room sees you. Saved on this phone for next time.</span>
            </div>
          </div>
        )}

        {jersey && <SweaterPicker jersey={jersey} onChange={setPicked} taken={taken} takenBy={takenBy} />}

        {others.length > 0 && (
          <section aria-label="On the bench" className="flex flex-col gap-2">
            <span className="sm-label">On the bench · {others.length}</span>
            <div className="flex flex-wrap gap-2">
              {others.map((p) => (
                <span key={p.id} className="flex items-center gap-1.5" style={{ padding: '4px 10px 4px 4px', borderRadius: 999, background: 'var(--color-panel)', fontSize: 14, fontWeight: 600 }}>
                  {p.jersey && <Jersey jersey={p.jersey} size={28} decorative />}
                  <span className="max-w-[140px] truncate">{p.name}</span>
                </span>
              ))}
            </div>
          </section>
        )}

        <button type="button" className="sm-btn sm-btn--primary sm-btn--block mt-auto" onClick={handleJoin} disabled={!name.trim() || joining}>
          {joining ? 'Taking the ice' : 'Take the ice'}
        </button>
        {!name.trim() && (
          <p className="m-0 -mt-2 text-center" style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
            Add your name to join
          </p>
        )}
      </div>
      <RinkBackground fixed orient="v" />
    </main>
  )
}
