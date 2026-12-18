/**
 * The daily Career challenge as this device remembers it: when the clock started, the wrong
 * names said so far, and the result once the day is over. A guest's game lives only here;
 * after sign-in the finished result is saved once under the account (`synced`).
 */
import type { DailyCareerResult } from '@/app/actions/daily-career-actions'
import type { CareerHint } from '@/lib/game/daily-career'

export type DeviceCareer = {
  /** Device clock (ms) when the first season appeared. */
  startedAt?: number
  /** Wrong names, in order. */
  said: string[]
  /** How each wrong name compared with the answer; a name guessed on another device has none. */
  hints?: CareerHint[]
  /** Device clock (ms) of the last wrong guess, for the 10-second box. */
  lastWrongAt?: number
  result?: DailyCareerResult
  /** Seasons showing when the game ended, for the share line. */
  shownAtEnd?: number
  synced?: boolean
  /** The account that played; absent for a guest. */
  owner?: string
}

type KeyValueStore = Pick<Storage, 'getItem' | 'setItem'>

const key = (dateKey: string) => `daily-career-${dateKey}`

export function readDeviceCareer(store: KeyValueStore, dateKey: string): DeviceCareer | null {
  try {
    const value = JSON.parse(store.getItem(key(dateKey)) ?? 'null')
    if (!value || typeof value !== 'object' || !Array.isArray(value.said)) return null
    if (value.startedAt !== undefined && typeof value.startedAt !== 'number') return null
    if (value.result && typeof value.result.answer?.lastName !== 'string') return null
    return value as DeviceCareer
  } catch {
    return null
  }
}

export function writeDeviceCareer(store: KeyValueStore, dateKey: string, game: DeviceCareer) {
  try {
    store.setItem(key(dateKey), JSON.stringify(game))
  } catch {
    // Private mode or full storage: the game just isn't remembered.
  }
}

/**
 * The device's game as far as `userId` is concerned: signed out, whatever is on the device;
 * signed in, a guest's game or this account's own, never another account's.
 */
export function deviceCareerFor(local: DeviceCareer | null, userId: string | null | undefined): DeviceCareer | null {
  if (!local || !userId) return local
  return !local.owner || local.owner === userId ? local : null
}

/** The line a player copies to share: the result, never the name. */
export function shareText(result: DailyCareerResult, shown: number, total: number, dateKey: string, url: string): string {
  const date = new Date(`${dateKey}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
  const guesses = `${result.guesses} ${result.guesses === 1 ? 'guess' : 'guesses'}`
  const line = result.correct
    ? `${result.points} pts · ${guesses} · ${shown} of ${total} seasons showing`
    : `Missed in ${guesses}`
  return `Stats Master Career · ${date}\n${line}\n${url}`
}
