import { describe, expect, it, vi } from 'vitest'
import { readDailyAnswer, syncDailyAnswer, writeDailyAnswer, type StoredAnswer } from './daily-answer'

function memoryStore() {
  const data = new Map<string, string>()
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) }
}

const guestAnswer: StoredAnswer = { result: 'correct', questionId: '42' }

describe('daily answer on the device', () => {
  it('round-trips, and reads answers stored before `synced` existed as not synced', () => {
    const store = memoryStore()
    writeDailyAnswer(store, '2026-12-04', { ...guestAnswer, said: 'Wayne Gretzky' })
    expect(readDailyAnswer(store, '2026-12-04')).toEqual({ ...guestAnswer, said: 'Wayne Gretzky' })
    store.setItem('daily-challenge-2026-12-03', JSON.stringify({ result: 'incorrect', questionId: '7' }))
    expect(readDailyAnswer(store, '2026-12-03')).toEqual({ result: 'incorrect', questionId: '7' })
    store.setItem('daily-challenge-2026-12-02', '{not json')
    expect(readDailyAnswer(store, '2026-12-02')).toBeNull()
  })
})

describe('saving a guest answer after sign-in', () => {
  it('saves the answer given before signing in', async () => {
    const save = vi.fn().mockResolvedValue({ ok: true })
    const outcome = await syncDailyAnswer(guestAnswer, '42', { getSaved: async () => null, save })
    expect(save).toHaveBeenCalledWith({ questionId: '42', isCorrect: true })
    expect(outcome).toEqual({ status: 'saved', answer: { ...guestAnswer, synced: true } })
  })

  it('keeps the account’s answer when it already has one for today', async () => {
    const save = vi.fn()
    const outcome = await syncDailyAnswer(guestAnswer, '42', {
      getSaved: async () => ({ question_id: '42', is_correct: false }),
      save,
    })
    expect(save).not.toHaveBeenCalled()
    expect(outcome).toEqual({ status: 'already_saved', answer: { result: 'incorrect', questionId: '42', synced: true } })
  })

  it('does nothing for a synced answer or one for another question', async () => {
    const api = { getSaved: vi.fn(), save: vi.fn() }
    expect(await syncDailyAnswer({ ...guestAnswer, synced: true }, '42', api)).toEqual({ status: 'skipped' })
    expect(await syncDailyAnswer(guestAnswer, '43', api)).toEqual({ status: 'skipped' })
    expect(api.getSaved).not.toHaveBeenCalled()
  })

  it('reports a failed save (and a thrown one) so it is tried again next time', async () => {
    expect(await syncDailyAnswer(guestAnswer, '42', { getSaved: async () => null, save: async () => ({ ok: false }) })).toEqual({ status: 'failed' })
    expect(
      await syncDailyAnswer(guestAnswer, '42', {
        getSaved: async () => {
          throw new Error('auth() was called but Clerk can’t detect usage of clerkMiddleware()')
        },
        save: vi.fn(),
      }),
    ).toEqual({ status: 'failed' })
  })
})
