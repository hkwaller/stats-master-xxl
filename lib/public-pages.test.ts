import { describe, expect, it } from 'vitest'
import { skipsClerk } from './public-pages'

describe('skipsClerk', () => {
  it('serves public pages without Clerk', () => {
    expect(skipsClerk('/', 'GET')).toBe(true)
    expect(skipsClerk('/daily', 'GET')).toBe(true)
    expect(skipsClerk('/daily/', 'HEAD')).toBe(true)
    expect(skipsClerk('/daily/career', 'GET')).toBe(true)
  })

  it('runs Clerk for Server Actions posted from public pages, so auth() works there', () => {
    expect(skipsClerk('/daily', 'POST')).toBe(false)
    expect(skipsClerk('/', 'POST')).toBe(false)
  })

  it('runs Clerk everywhere else', () => {
    expect(skipsClerk('/ABCD/setup', 'GET')).toBe(false)
    expect(skipsClerk('/api/party-auth', 'GET')).toBe(false)
  })
})
