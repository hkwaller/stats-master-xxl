import { describe, expect, it } from 'vitest'
import { answerFor, answerFromRecord, readDailyAnswer, writeDailyAnswer } from './daily-answer'

function memoryStore() {
  const data = new Map<string, string>()
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  }
}

describe('daily answer on the device', () => {
  it('round-trips, and reads answers stored before `synced` existed as not synced', () => {
    const store = memoryStore()
    writeDailyAnswer(store, '2026-12-04', {
      result: 'incorrect',
      questionId: '42',
      said: 'Wayne Gretzky',
    })
    expect(readDailyAnswer(store, '2026-12-04')).toEqual({
      result: 'incorrect',
      questionId: '42',
      said: 'Wayne Gretzky',
    })
    store.setItem(
      'daily-challenge-2026-12-03',
      JSON.stringify({ result: 'correct', questionId: '7' }),
    )
    expect(readDailyAnswer(store, '2026-12-03')?.synced).toBeUndefined()
  })

  it('ignores missing, broken or foreign values', () => {
    const store = memoryStore()
    expect(readDailyAnswer(store, '2026-12-01')).toBeNull()
    store.setItem('daily-challenge-2026-12-02', '{not json')
    expect(readDailyAnswer(store, '2026-12-02')).toBeNull()
    store.setItem(
      'daily-challenge-2026-12-03',
      JSON.stringify({ result: 'maybe', questionId: '7' }),
    )
    expect(readDailyAnswer(store, '2026-12-03')).toBeNull()
  })
})

describe('answerFromRecord', () => {
  it('marks the server’s answer as synced', () => {
    expect(answerFromRecord({ question_id: '42', is_correct: true }, 'user_a')).toEqual({
      result: 'correct',
      questionId: '42',
      said: undefined,
      synced: true,
      owner: 'user_a',
    })
  })

  it('keeps this device’s wrong guess only when the server has the same result', () => {
    const local = { result: 'incorrect' as const, questionId: '42', said: 'Mario Lemieux' }
    expect(answerFromRecord({ question_id: '42', is_correct: false }, 'user_a', local).said).toBe(
      'Mario Lemieux',
    )
    // Answered correctly on another device first: that answer wins, the guess here is dropped.
    expect(
      answerFromRecord({ question_id: '42', is_correct: true }, 'user_a', local),
    ).toMatchObject({ result: 'correct', said: undefined })
  })
})

describe('answerFor on a shared device', () => {
  const guest = { result: 'correct' as const, questionId: '42' }
  const mine = { ...guest, synced: true, owner: 'user_a' }

  it('shows any answer while signed out', () => {
    expect(answerFor(guest, null)).toBe(guest)
    expect(answerFor(mine, undefined)).toBe(mine)
  })

  it('gives a guest’s answer to whoever signs in, and an account only its own', () => {
    expect(answerFor(guest, 'user_b')).toBe(guest)
    expect(answerFor(mine, 'user_a')).toBe(mine)
    expect(answerFor(mine, 'user_b')).toBeNull()
    expect(answerFor(null, 'user_a')).toBeNull()
  })
})
