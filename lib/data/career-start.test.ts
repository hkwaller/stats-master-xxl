import { describe, expect, it, vi } from 'vitest'
import { parseRoomAction } from '../party/protocol'

// A real career: a 33-point rookie year, then tiered seasons. Sub-70 seasons have no tier.
const ROWS = [
  [19791980, 33],
  [19801981, 63],
  [19811982, 88],
  [19821983, 106],
  [19891990, 129],
].map(([season_id, points], i) => ({
  id: i + 1,
  player_id: 8449573,
  first_name: 'Mark',
  last_name: 'Messier',
  season_id,
  position_code: 'C',
  team_abbrevs: 'EDM',
  team_names: 'Edmonton Oilers',
  games_played: 75,
  goals: 12,
  assists: points - 12,
  points,
  penalty_minutes: 120,
  active_player: false,
  rookie_flag: i === 0,
  era: `${String(season_id).slice(0, 3)}0s`,
}))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => {
  const query = {
    select: () => query,
    order: () => query,
    range: () => query,
    in: () => query,
    then: (resolve: (value: unknown) => void) =>
      resolve({ data: ROWS, error: null, count: ROWS.length }),
  }
  return { createSupabaseClient: () => ({ from: () => query }) }
})

const { getCareersForPlayers } = await import('./database')

describe('career startGame payload', () => {
  it('passes the room protocol when seasons score under 70 points', async () => {
    const careerData = await getCareersForPlayers([8449573])
    expect(careerData[0].seasons.map((s) => s.difficulty)).not.toContain(null)
    const action = parseRoomAction({
      type: 'startGame',
      args: {
        requesterId: 'host',
        bossToken: 'token',
        gameMode: 'career',
        questionSequence: careerData.map((c) => c.seasons[0]),
        careerData,
      },
    })
    expect(action?.type).toBe('startGame')
  })
})
