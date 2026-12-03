import { afterEach, expect, it, vi } from 'vitest'
import { POST } from './route'
import { verifyRoomTicket } from '../../../lib/roomTicket'

const guestId = '11111111-1111-4111-8111-111111111111'
const request = (body: unknown) =>
  new Request('http://localhost/api/party-auth', { method: 'POST', body: JSON.stringify(body) })
const worker = (status: number) => vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status })))
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})
const env = () => {
  vi.stubEnv('PARTY_SECRET', 'test-secret')
  vi.stubEnv('NEXT_PUBLIC_PARTY_HOST', 'localhost:1999')
}
it('signs a four-letter Playam room code', async () => {
  env()
  worker(204)
  const res = await POST(request({ room: 'KXQT', guestId }))
  expect(res.status).toBe(200)
  const { ticket } = await res.json()
  expect(await verifyRoomTicket(ticket, 'KXQT', 'test-secret')).toEqual({ id: guestId, name: 'Guest' })
})
it('answers 404 for a code nobody has claimed', async () => {
  env()
  worker(404)
  expect((await POST(request({ room: 'KXQT', guestId }))).status).toBe(404)
})
it('signs the persistent guest UUID for exactly the requested legacy room', async () => {
  env()
  worker(204)
  const res = await POST(request({ room: 'ABC_12', guestId }))
  expect(res.status).toBe(200)
  expect(res.headers.get('cache-control')).toBe('no-store')
  const { ticket } = await res.json()
  expect(await verifyRoomTicket(ticket, 'ABC_12', 'test-secret')).toEqual({
    id: guestId,
    name: 'Guest',
  })
  expect(await verifyRoomTicket(ticket, 'OTHER1', 'test-secret')).toBeNull()
})
it('rejects invalid room codes, guest identifiers, and malformed JSON', async () => {
  vi.stubEnv('PARTY_SECRET', 'test-secret')
  for (const body of [
    null,
    {},
    { room: '../room', guestId },
    { room: 'ABC123', guestId: 'host' },
    { room: 'abc123', guestId },
    { room: 'KXQA', guestId },
    { room: 'kxqt', guestId },
  ]) {
    expect((await POST(request(body))).status).toBe(400)
  }
  expect(
    (await POST(new Request('http://localhost/api/party-auth', { method: 'POST', body: '{' })))
      .status,
  ).toBe(400)
})
it('returns service unavailable when the shared secret is missing', async () => {
  vi.stubEnv('PARTY_SECRET', '')
  expect((await POST(request({ room: 'ABC123', guestId }))).status).toBe(503)
})
