import { claimRoomCode, isRoomCode } from '@/lib/playam-room-code'
import { claimRoom } from '@/lib/party/rooms'

const GUEST = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

/**
 * The host asks for a room. The Worker claims a fresh four-letter code atomically;
 * a taken code is retried, and after 20 tries the answer is 503.
 * Body: { guestId, code? } where `code` is one the host was already shown.
 */
export async function POST(req: Request) {
  let body: Record<string, unknown>
  try {
    body = (await req.json()) as Record<string, unknown>
  } catch {
    return new Response('Bad request', { status: 400 })
  }
  const guestId = body?.guestId
  if (typeof guestId !== 'string' || !GUEST.test(guestId)) return new Response('Bad guest', { status: 400 })
  const preferred = typeof body.code === 'string' && isRoomCode(body.code.toUpperCase()) ? body.code.toUpperCase() : null
  try {
    const code = await claimRoomCode((candidate) => claimRoom(candidate, guestId), { preferred })
    if (!code) return new Response('No free room codes', { status: 503 })
    return Response.json({ code, path: `/${code}/setup` }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('Room creation failed:', error instanceof Error ? error.message : error)
    return new Response('Room service unavailable', { status: 503 })
  }
}
