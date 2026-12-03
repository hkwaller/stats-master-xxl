/**
 * The site's side of Playam room codes (docs/ROOM_CODES.md in the Playam repo):
 * ask the room Worker to claim a code, or whether a code is a room.
 * Server code only: it sends PARTY_SECRET.
 */
function roomUrl(code: string) {
  // Accepts what PartySocket accepts: a bare host or one with a protocol.
  const raw = process.env.NEXT_PUBLIC_PARTY_HOST?.trim().replace(/\/+$/, '')
  if (!raw) throw new Error('configuration')
  if (/^(https?|wss?):\/\//.test(raw)) return `${raw.replace(/^ws/, 'http')}/parties/room/${code}`
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(raw)
  return `${local ? 'http' : 'https'}://${raw}/parties/room/${code}`
}

function headers() {
  const secret = process.env.PARTY_SECRET
  if (!secret) throw new Error('configuration')
  return { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' }
}

/** 'claimed' or 'taken'; anything else throws so the caller answers 503. */
export async function claimRoom(code: string, host: string): Promise<'claimed' | 'taken'> {
  const res = await fetch(roomUrl(code), { method: 'POST', headers: headers(), body: JSON.stringify({ host }), cache: 'no-store' })
  if (res.status === 201) return 'claimed'
  if (res.status === 409) return 'taken'
  throw new Error(`claim ${res.status}`)
}

/** True when the code has been claimed (or holds a game). Throws when the Worker can't be reached. */
export async function roomExists(code: string): Promise<boolean> {
  const res = await fetch(roomUrl(code), { method: 'GET', headers: headers(), cache: 'no-store' })
  if (res.status === 204) return true
  if (res.status === 404) return false
  throw new Error(`lookup ${res.status}`)
}
