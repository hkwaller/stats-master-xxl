/**
 * The daily challenge answer as this device remembers it, and how it reaches the
 * leaderboard. A guest's answer stays on the device until they sign in; then it is
 * saved once under their account. `synced` marks an answer the server already has.
 */
export type DailyResult = 'correct' | 'incorrect'

export type StoredAnswer = {
  result: DailyResult
  questionId: string
  said?: string
  synced?: boolean
}

type KeyValueStore = Pick<Storage, 'getItem' | 'setItem'>

export const dailyAnswerKey = (today: string) => `daily-challenge-${today}`

export function readDailyAnswer(store: KeyValueStore, today: string): StoredAnswer | null {
  try {
    const raw = store.getItem(dailyAnswerKey(today))
    if (!raw) return null
    const value = JSON.parse(raw) as Partial<StoredAnswer> | null
    if (!value || (value.result !== 'correct' && value.result !== 'incorrect')) return null
    if (typeof value.questionId !== 'string') return null
    return {
      result: value.result,
      questionId: value.questionId,
      ...(typeof value.said === 'string' ? { said: value.said } : {}),
      ...(value.synced === true ? { synced: true } : {}),
    }
  } catch {
    return null
  }
}

export function writeDailyAnswer(store: KeyValueStore, today: string, answer: StoredAnswer) {
  try {
    store.setItem(dailyAnswerKey(today), JSON.stringify(answer))
  } catch {
    // Private mode or full storage: the answer just isn't remembered.
  }
}

export type SavedRecord = { question_id: string; is_correct: boolean }

export type SyncOutcome =
  /** The account already had an answer for today; it wins over this device's. */
  | { status: 'already_saved'; answer: StoredAnswer }
  /** This device's answer is now saved under the account. */
  | { status: 'saved'; answer: StoredAnswer }
  /** Nothing to do: already synced, or the stored answer is for another question. */
  | { status: 'skipped' }
  /** Saving failed; try again next time. */
  | { status: 'failed' }

/**
 * Saves a signed-in player's device answer for today if the server doesn't have it
 * yet. Answers given as a guest (before signing in) and saves that failed earlier
 * both end up here.
 */
export async function syncDailyAnswer(
  local: StoredAnswer,
  todayQuestionId: string,
  api: {
    getSaved: () => Promise<SavedRecord | null>
    save: (params: { questionId: string; isCorrect: boolean }) => Promise<{ ok: boolean }>
  },
): Promise<SyncOutcome> {
  if (local.synced || local.questionId !== todayQuestionId) return { status: 'skipped' }
  try {
    const record = await api.getSaved()
    if (record) {
      return {
        status: 'already_saved',
        answer: {
          result: record.is_correct ? 'correct' : 'incorrect',
          questionId: record.question_id,
          ...(record.is_correct === (local.result === 'correct') && local.said ? { said: local.said } : {}),
          synced: true,
        },
      }
    }
    const { ok } = await api.save({ questionId: local.questionId, isCorrect: local.result === 'correct' })
    return ok ? { status: 'saved', answer: { ...local, synced: true } } : { status: 'failed' }
  } catch {
    return { status: 'failed' }
  }
}
