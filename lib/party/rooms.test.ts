import { afterEach, expect, it, vi } from 'vitest'
import { POST } from '../../app/api/rooms/route'

const guestId = '11111111-1111-4111-8111-111111111111'
const create = (body: unknown) => POST(new Request('http://localhost/api/rooms', { method: 'POST', body: JSON.stringify(body) }))
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})
function worker(...statuses: number[]) {
  vi.stubEnv('PARTY_SECRET', 'test-secret')
  vi.stubEnv('NEXT_PUBLIC_PARTY_HOST', 'localhost:1999')
  const fetch = vi.fn(async () => new Response(null, { status: statuses.shift() ?? 409 }))
  vi.stubGlobal('fetch', fetch)
  return fetch
}

it('claims a four-letter code with the host as bearer of the secret', async () => {
  const fetch = worker(201)
  const res = await create({ guestId })
  expect(res.status).toBe(200)
  const { code, path } = await res.json()
  expect(code).toMatch(/^[BCDFGHJKLMNPQRSTVWXZ]{4}$/)
  expect(path).toBe(`/${code}/setup`)
  const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
  expect(url).toBe(`http://localhost:1999/parties/room/${code}`)
  expect((init.headers as Record<string, string>).Authorization).toBe('Bearer test-secret')
  expect(JSON.parse(String(init.body))).toEqual({ host: guestId })
})
it('accepts a party host that already carries its protocol, as production does', async () => {
  const fetch = worker(201)
  vi.stubEnv('NEXT_PUBLIC_PARTY_HOST', 'https://stats-master-party.example.workers.dev/')
  const { code } = await (await create({ guestId })).json()
  expect(String((fetch.mock.calls[0] as unknown[])[0])).toBe(`https://stats-master-party.example.workers.dev/parties/room/${code}`)
})
it('tries a fresh code when one is taken', async () => {
  const fetch = worker(409, 409, 201)
  expect((await create({ guestId })).status).toBe(200)
  expect(fetch).toHaveBeenCalledTimes(3)
})
it('tries the code the host was shown first', async () => {
  const fetch = worker(201)
  expect((await (await create({ guestId, code: 'kxqt' })).json()).code).toBe('KXQT')
  expect(String((fetch.mock.calls[0] as unknown[])[0])).toContain('/KXQT')
})
it('answers 503 when every attempt is taken or the Worker fails', async () => {
  worker()
  expect((await create({ guestId })).status).toBe(503)
  worker(500)
  expect((await create({ guestId })).status).toBe(503)
})
it('rejects a missing guest', async () => {
  worker(201)
  expect((await create({})).status).toBe(400)
})
