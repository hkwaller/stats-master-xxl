import { describe, expect, it } from 'vitest'
import { deviceCareerFor, readDeviceCareer, shareText, writeDeviceCareer, type DeviceCareer } from './daily-career-state'

function memoryStore() {
  const data = new Map<string, string>()
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  }
}

const answer = { firstName: 'Wayne', lastName: 'Gretzky', position: 'C', teams: ['Edmonton Oilers'] }

describe('daily career on the device', () => {
  it('round-trips a game in progress and a finished one', () => {
    const store = memoryStore()
    const playing: DeviceCareer = { startedAt: 1_000, said: ['Mario Lemieux'], lastWrongAt: 9_000 }
    writeDeviceCareer(store, '2026-12-18', playing)
    expect(readDeviceCareer(store, '2026-12-18')).toEqual(playing)

    const done: DeviceCareer = { ...playing, result: { correct: true, points: 100, guesses: 2, answer }, shownAtEnd: 7 }
    writeDeviceCareer(store, '2026-12-18', done)
    expect(readDeviceCareer(store, '2026-12-18')).toEqual(done)
    expect(readDeviceCareer(store, '2026-12-19')).toBeNull()
  })

  it('ignores what it cannot read', () => {
    const store = memoryStore()
    store.setItem('daily-career-2026-12-18', '{not json')
    expect(readDeviceCareer(store, '2026-12-18')).toBeNull()
    store.setItem('daily-career-2026-12-18', JSON.stringify({ startedAt: 'yesterday', said: [] }))
    expect(readDeviceCareer(store, '2026-12-18')).toBeNull()
    store.setItem('daily-career-2026-12-18', JSON.stringify({ said: [], result: { correct: true } }))
    expect(readDeviceCareer(store, '2026-12-18')).toBeNull()
  })

  it("shows a guest's game to whoever signs in, but never another account's", () => {
    const guest: DeviceCareer = { startedAt: 1, said: [] }
    const mine: DeviceCareer = { ...guest, owner: 'user_a' }
    expect(deviceCareerFor(guest, undefined)).toBe(guest)
    expect(deviceCareerFor(guest, 'user_a')).toBe(guest)
    expect(deviceCareerFor(mine, 'user_a')).toBe(mine)
    expect(deviceCareerFor(mine, 'user_b')).toBeNull()
    expect(deviceCareerFor(mine, undefined)).toBe(mine)
  })
})

describe('share line', () => {
  const url = 'https://statsmaster.playam.app/daily/career'
  it('gives the score and never the name', () => {
    const text = shareText({ correct: true, points: 100, guesses: 2, answer }, 7, 20, '2026-12-18', url)
    expect(text).toBe(`Stats Master Career · 18 Dec\n100 pts · 2 guesses · 7 of 20 seasons showing\n${url}`)
    expect(text).not.toContain('Gretzky')
  })
  it('says a miss plainly', () => {
    expect(shareText({ correct: false, points: 0, guesses: 3, answer }, 20, 20, '2026-12-18', url)).toContain('Missed in 3 guesses')
  })
})
