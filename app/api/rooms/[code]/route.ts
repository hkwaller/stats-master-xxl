import { isRoomCode } from '@/lib/playam-room-code'
import { roomExists } from '@/lib/party/rooms'

/** 204 when the code is a room, 404 when it is not. The join form asks before it navigates. */
export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.toUpperCase()
  if (!isRoomCode(code)) return new Response(null, { status: 404 })
  try {
    return new Response(null, { status: (await roomExists(code)) ? 204 : 404, headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return new Response(null, { status: 503 })
  }
}
