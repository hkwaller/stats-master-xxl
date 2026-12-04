/**
 * The daily challenge answer as this device remembers it. A guest's answer stays on
 * the device until they sign in; then it is saved once under their account.
 * `synced` marks an answer the server already has.
 */
import type { DailyChallengeRecord } from '@/app/actions/daily-challenge-actions'

export type StoredAnswer = {
  result: 'correct' | 'incorrect'
  questionId: string
  said?: string
  synced?: boolean
  /** The account that gave the answer; absent for a guest's answer. */
  owner?: string
}

type KeyValueStore = Pick<Storage, 'getItem' | 'setItem'>

const key = (today: string) => `daily-challenge-${today}`

export function readDailyAnswer(store: KeyValueStore, today: string): StoredAnswer | null {
  try {
    const value = JSON.parse(store.getItem(key(today)) ?? 'null')
    if (value?.result !== 'correct' && value?.result !== 'incorrect') return null
    return typeof value.questionId === 'string' ? (value as StoredAnswer) : null
  } catch {
    return null
  }
}

export function writeDailyAnswer(store: KeyValueStore, today: string, answer: StoredAnswer) {
  try {
    store.setItem(key(today), JSON.stringify(answer))
  } catch {
    // Private mode or full storage: the answer just isn't remembered.
  }
}

/**
 * The answer the server holds for today, as this device stores it. Keeps the wrong
 * guess (`said`) from this device only when the server's result matches it.
 */
export function answerFromRecord(
  record: Pick<DailyChallengeRecord, 'question_id' | 'is_correct'>,
  owner: string,
  local?: StoredAnswer | null,
): StoredAnswer {
  const result = record.is_correct ? 'correct' : 'incorrect'
  const said = local?.result === result ? local.said : undefined
  return { result, questionId: record.question_id, said, synced: true, owner }
}

/**
 * The device's answer as far as `userId` is concerned. Signed out, any answer on this
 * device is shown. Signed in, only a guest's answer (to be saved under this account)
 * or this account's own; another account's answer on a shared device is ignored.
 */
export function answerFor(
  local: StoredAnswer | null,
  userId: string | null | undefined,
): StoredAnswer | null {
  if (!local || !userId) return local
  return !local.owner || local.owner === userId ? local : null
}
