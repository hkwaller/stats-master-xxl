import { signRoomTicket } from '@/lib/roomTicket'
import { isRoomCode } from '@/lib/playam-room-code'
import { roomExists } from '@/lib/party/rooms'

/** Six-character rooms from before Playam codes. Remove once they have expired (24 h after deploy). */
const LEGACY_ROOM = /^[A-Z0-9_-]{6}$/

/** Rooms use the same persistent guest UUID as every existing game screen. */
export async function POST(req: Request) {
  const secret = process.env.PARTY_SECRET
  if (!secret) return new Response('Room service is not configured', { status: 503 })
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return new Response('Bad request', { status: 400 })
  }
  if (!body || typeof body !== 'object') return new Response('Bad request', { status: 400 })
  const { room, guestId } = body as Record<string, unknown>
  if (
    typeof room !== 'string' ||
    !(isRoomCode(room) || LEGACY_ROOM.test(room)) ||
    typeof guestId !== 'string' ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(guestId)
  ) {
    return new Response('Bad room or guest', { status: 400 })
  }
  // An unclaimed code is not a room. 404 lets the phone say so instead of waiting forever.
  try {
    if (!(await roomExists(room))) return new Response('No room with that code', { status: 404 })
  } catch {
    return new Response('Room service unavailable', { status: 503 })
  }
  return Response.json(
    { ticket: await signRoomTicket({ room, id: guestId, name: 'Guest' }, secret) },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
