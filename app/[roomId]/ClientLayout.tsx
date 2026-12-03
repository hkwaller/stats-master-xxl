'use client'

import { useEffect, useState } from 'react'
import { GameRoomProvider } from '@/lib/party/GameRoomProvider'
import { getOrCreateGuest } from '@/lib/guest'

interface ClientLayoutProps {
  roomId: string
  children: React.ReactNode
}

export function ClientLayout({ roomId, children }: ClientLayoutProps) {
  const [hostId, setHostId] = useState<string | null>(null)

  useEffect(() => {
    const guest = getOrCreateGuest()
    setHostId(guest.id)
  }, [])

  if (!hostId) return null

  return (
    // Durable Object names are case-sensitive; codes are uppercase everywhere.
    <GameRoomProvider roomId={roomId.toUpperCase()} hostId={hostId}>
      {children}
    </GameRoomProvider>
  )
}
