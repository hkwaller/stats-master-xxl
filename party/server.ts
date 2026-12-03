import {
  routePartykitRequest,
  Server,
  type Connection,
  type ConnectionContext,
  type WSMessage,
} from 'partyserver'
import { createInitialGameState } from '../lib/party/initial'
import { applyRoomAction } from '../lib/party/reducer'
import { parseRoomAction, type RoomMessage } from '../lib/party/protocol'
import { verifyRoomTicket } from '../lib/roomTicket'
import { ROOM_CODE, ROOM_FINISHED_MS, ROOM_IDLE_MS } from '../lib/playam-room-code'
import type { GameState } from '../types/game'

type Env = { Room: DurableObjectNamespace<Room>; PARTY_SECRET: string }
type Who = { id: string; name: string }
/** Written once by POST /api/rooms. Without it (or a stored game) the code is not a room. */
type Claim = { at: number; host?: string }
/** Six-character nanoid rooms from before the switch to Playam codes. Remove once they have expired. */
const LEGACY_ROOM = /^[A-Z0-9_-]{6}$/
const roomName = (name: string) => ROOM_CODE.test(name) || LEGACY_ROOM.test(name)

export class Room extends Server<Env> {
  static options = { hibernate: true }
  game: GameState | null = null

  async onStart() {
    const count = await this.ctx.storage.get<number>('chunks')
    if (!count) return
    const keys = Array.from({ length: count }, (_, i) => `state:${i}`)
    const values = await this.ctx.storage.get<string>(keys)
    this.game = JSON.parse(keys.map((key) => values.get(key) ?? '').join('')) as GameState
  }

  /** Claimed by the site, or a room that already holds a game (rooms from before claims). */
  async live() {
    if (this.game) return true
    const [claim, chunks] = await Promise.all([this.ctx.storage.get<Claim>('claim'), this.ctx.storage.get<number>('chunks')])
    return Boolean(claim || chunks)
  }

  // Refuse unclaimed codes before the socket upgrades: a mistyped code never opens an empty room.
  // Only four-letter codes need a claim, so rooms from before the switch keep working.
  async fetch(request: Request): Promise<Response> {
    const code = new URL(request.url).pathname.split('/').at(-1) ?? ''
    if (request.headers.get('Upgrade')?.toLowerCase() === 'websocket' && ROOM_CODE.test(code) && !(await this.live()))
      return new Response('Room not found', { status: 404 })
    return super.fetch(request)
  }

  /** The site claims a code (POST) or asks whether it is a room (GET). Bearer PARTY_SECRET only. */
  async onRequest(req: Request) {
    if (!this.env.PARTY_SECRET || req.headers.get('Authorization') !== `Bearer ${this.env.PARTY_SECRET}`)
      return new Response('Unauthorized', { status: 401 })
    if (req.method === 'GET') return new Response(null, { status: !ROOM_CODE.test(this.name) || (await this.live()) ? 204 : 404 })
    if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })
    if (!ROOM_CODE.test(this.name)) return new Response('Bad code', { status: 400 })
    let host: string | undefined
    try {
      const body = (await req.json()) as { host?: unknown }
      if (typeof body?.host === 'string' && body.host.length <= 64) host = body.host
    } catch {
      /* A claim without a host still reserves the code. */
    }
    // Check and write with no other I/O between them; the Durable Object's input gate keeps it atomic.
    const taken = await this.live()
    if (taken) return new Response('Taken', { status: 409 })
    await this.ctx.storage.put<Claim>('claim', { at: Date.now(), host })
    await this.ctx.storage.setAlarm(Date.now() + ROOM_IDLE_MS)
    return new Response('Claimed', { status: 201 })
  }

  async onConnect(conn: Connection<Who>, context: ConnectionContext) {
    const ticket = new URL(context.request.url).searchParams.get('ticket') ?? ''
    const who = this.env.PARTY_SECRET
      ? await verifyRoomTicket(ticket, this.name, this.env.PARTY_SECRET)
      : null
    if (!who) return conn.close(4001, 'Unauthorized')
    conn.setState(who)
    if (!this.game) {
      // The host is whoever claimed the code, not whoever reaches the room first.
      const claim = await this.ctx.storage.get<Claim>('claim')
      this.game = createInitialGameState(this.name, claim?.host ?? who.id, crypto.randomUUID())
      await this.save()
    }
    this.push()
  }

  onClose(conn: Connection<Who>) {
    this.push(conn.id)
  }
  onError(conn: Connection<Who>) {
    this.push(conn.id)
  }

  async onMessage(conn: Connection<Who>, raw: WSMessage) {
    const who = conn.state
    if (!who || !this.game || typeof raw !== 'string' || raw.length > 1_000_000) return
    let input
    try {
      input = JSON.parse(raw)
    } catch {
      return
    }
    const action = parseRoomAction(input)
    if (!action) return
    if (input.round !== this.game.currentQuestionIndex || input.session !== this.game.session) {
      this.push()
      return
    }
    const next = applyRoomAction(this.game, who.id, this.online(), action)
    if (next !== this.game) {
      this.game = next
      await this.save()
    }
    // A no-op also confirms the authoritative snapshot to reconnecting clients.
    this.push()
  }

  async save() {
    // Full NHL careers can exceed the 128 KiB per-value limit. Publish all chunks
    // and their count atomically so a restart never reads half of a snapshot.
    const json = JSON.stringify(this.game)
    const chunks = json.match(/[\s\S]{1,16000}/g) ?? []
    await this.ctx.storage.transaction(async (tx) => {
      const previous = (await tx.get<number>('chunks')) ?? 0
      await tx.put(Object.fromEntries(chunks.map((chunk, i) => [`state:${i}`, chunk])))
      if (previous > chunks.length)
        await tx.delete(
          Array.from({ length: previous - chunks.length }, (_, i) => `state:${i + chunks.length}`),
        )
      await tx.put('chunks', chunks.length)
      // Release the code an hour after full time; another round cancels that and goes back to idle.
      if (this.game?.command === 'finished') {
        const current = await tx.getAlarm()
        await tx.setAlarm(Math.min(current ?? Infinity, Date.now() + ROOM_FINISHED_MS))
      } else await tx.setAlarm(Date.now() + ROOM_IDLE_MS)
    })
  }

  async onAlarm() {
    for (const c of this.getConnections()) c.close(4000, 'Room expired')
    await this.ctx.storage.deleteAll()
    this.game = null
  }

  online(closing?: string) {
    return new Set(
      [...this.getConnections<Who>()]
        .filter((c) => c.id !== closing && c.state)
        .map((c) => c.state!.id),
    )
  }
  push(closing?: string) {
    if (!this.game) return
    const message: RoomMessage = {
      type: 'state',
      state: this.game,
      online: [...this.online(closing)],
    }
    const without = [...this.getConnections<Who>()]
      .filter((c) => c.id === closing || !c.state)
      .map((c) => c.id)
    this.broadcast(JSON.stringify(message), without)
  }
}

export default {
  async fetch(req, env) {
    return (
      (await routePartykitRequest(req, env, {
        onBeforeConnect: async (request, lobby) => {
          const ticket = new URL(request.url).searchParams.get('ticket') ?? ''
          if (
            !roomName(lobby.name) ||
            !env.PARTY_SECRET ||
            !(await verifyRoomTicket(ticket, lobby.name, env.PARTY_SECRET))
          )
            return new Response('Unauthorized', { status: 401 })
        },
        // Claims and lookups from the site; the room checks the bearer secret itself.
        onBeforeRequest: (request, lobby) =>
          roomName(lobby.name) && (request.method === 'POST' || request.method === 'GET')
            ? undefined
            : new Response('Not found', { status: 404 }),
      })) ?? new Response('Not found', { status: 404 })
    )
  },
} satisfies ExportedHandler<Env>
