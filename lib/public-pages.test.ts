import { describe, expect, it } from 'vitest'
import { skipsClerk } from './public-pages'

const none = new Headers()
const action = new Headers({ 'Next-Action': 'abc123' })

describe('skipsClerk', () => {
  it('serves public pages without Clerk', () => {
    expect(skipsClerk('/', 'GET', none)).toBe(true)
    expect(skipsClerk('/daily', 'GET', none)).toBe(true)
    expect(skipsClerk('/daily/', 'HEAD', none)).toBe(true)
  })

  it('runs Clerk for Server Actions posted from public pages, so auth() works there', () => {
    expect(skipsClerk('/daily', 'POST', action)).toBe(false)
    expect(skipsClerk('/', 'POST', action)).toBe(false)
    expect(skipsClerk('/daily', 'GET', action)).toBe(false)
  })

  it('runs Clerk everywhere else', () => {
    expect(skipsClerk('/ABCD/setup', 'GET', none)).toBe(false)
    expect(skipsClerk('/api/party-auth', 'GET', none)).toBe(false)
  })
})
