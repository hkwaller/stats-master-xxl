'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Jersey as JerseyData, Player } from '@/types/game'
import { HintSlot, StatLine, StatStrip, TimerBar, TvTopBar } from './game'
import { TvSideColumn } from './tv'
import { ChoiceList, PhoneHeader } from './phone'
import { RinkBackground } from './RinkBackground'

// Landing-page previews built from the real game components, scaled down. Decorative:
// `inert` keeps them out of the tab order and away from clicks. The season is real
// (Wayne Gretzky, 1981–82); the players in the room are samples.

const SEASON = { gamesPlayed: 80, goals: 92, assists: 120, penaltyMinutes: 26, points: 212 }
const CHOICES = ['Mike Bossy', 'Wayne Gretzky', 'Peter Stastny', 'Dennis Maruk']

const sweater = (pattern: JerseyData['pattern'], body: string, trim: string, number: number): JerseyData => ({ pattern, body, trim, number })
const ROOM: Player[] = [
  { id: 'a', name: 'Mia', score: 1240, jersey: sweater('hoops', '#E8333A', '#FFFFFF', 9) },
  { id: 'b', name: 'Jonas', score: 1105, jersey: sweater('yoke', '#2F6FE4', '#F2C14E', 19) },
  { id: 'c', name: 'Erik', score: 980, jersey: sweater('sleeves', '#F28C28', '#0A1622', 87) },
  { id: 'd', name: 'Sofie', score: 910, jersey: sweater('sash', '#FFFFFF', '#0A1622', 14) },
  { id: 'e', name: 'Ola', score: 760, jersey: sweater('chevron', '#1E7F6E', '#FFFFFF', 31) },
  { id: 'f', name: 'Karin', score: 655, jersey: sweater('plain', '#6B4FD8', '#FFFFFF', 4) },
].map((p) => ({ ...p, avatarUrl: '', isHost: false, isBoss: false, isConnected: true }))

/** Renders `children` at `width` × `height` and scales it to fit the box it is given. */
function Scaled({ width, height, children, radius }: { width: number; height: number; children: ReactNode; radius: number }) {
  const box = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const fit = () => setScale(el.clientWidth / width)
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [width])
  return (
    <div ref={box} className="relative w-full overflow-hidden" style={{ aspectRatio: `${width} / ${height}`, borderRadius: radius }}>
      <div
        inert
        aria-hidden="true"
        className="absolute top-0 left-0 origin-top-left"
        style={{ width, height, transform: `scale(${scale})`, visibility: scale ? 'visible' : 'hidden' }}
      >
        {children}
      </div>
    </div>
  )
}

/** The shared screen mid-round: Era hint open, PTS still hidden, four of six locked in. */
export function TvPreview() {
  return (
    <Scaled width={1920} height={1080} radius={14}>
      <div data-theme="arena" className="sm-has-rink flex h-full w-full flex-col">
        <TvTopBar mode="Classic" subtitle="Name the player" round={4} rounds={10} captainName="Mia" />
        <div className="flex min-h-0 flex-1 gap-16 px-16 py-12">
          <div className="flex min-w-0 flex-1 flex-col gap-9">
            <div className="flex gap-4">
              <HintSlot label="Era" value="1981–82" note="hint" grow={1.2} />
              <HintSlot label="Team" value={null} />
              <HintSlot label="Position" value={null} />
            </div>
            <StatLine stats={SEASON} revealed={4} hiddenNote="Coming up" />
          </div>
          <TvSideColumn seconds={19} total={30} players={ROOM} answeredIds={['a', 'b', 'd', 'e']} captainId="a" />
        </div>
        <RinkBackground orient="h" width={1920} height={1080} />
      </div>
    </Scaled>
  )
}

/** A phone in the same round, answer locked in. */
export function PhonePreview() {
  const me = ROOM[1]
  return (
    <Scaled width={390} height={780} radius={28}>
      <div data-theme="ice" className="sm-has-rink flex h-full w-full flex-col gap-4 p-4">
        <PhoneHeader name={me.name} jersey={me.jersey!} score={me.score} rank={2} of={6} />
        <TimerBar seconds={19} total={30} label="Round 4 / 10 · Classic" />
        <div className="flex gap-2">
          <div className="sm-hint-open">
            <small>ERA</small>
            <b>1981–82</b>
          </div>
          <span className="sm-hint-btn">Team hint</span>
          <span className="sm-hint-btn">Position hint</span>
        </div>
        <StatStrip stats={SEASON} revealed={4} />
        <ChoiceList choices={CHOICES} selected="Wayne Gretzky" />
        <RinkBackground orient="v" width={390} height={780} />
      </div>
    </Scaled>
  )
}
