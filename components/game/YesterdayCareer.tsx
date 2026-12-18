import { careerTotals } from '@/lib/game/career-totals'
import type { CareerQuestion } from '@/types/game'

const POSITION: Record<string, string> = { C: 'Centre', L: 'Left wing', R: 'Right wing', D: 'Defence' }
const dash = (season: string) => season.replace('-', '–')

/**
 * Yesterday's daily career with the answer, server-rendered. Gives the page text that
 * changes every day without spoiling today's career. The name leads on a nameplate with
 * the career totals; the sentence and every season stay on the page for search.
 */
export function YesterdayCareer({ career, dateKey }: { career: CareerQuestion; dateKey: string }) {
  const name = `${career.firstName} ${career.lastName}`
  const day = new Date(`${dateKey}T00:00:00Z`)
  const date = day.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  const short = day.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(',', '')
  const { seasons } = career
  const totals = careerTotals(seasons)
  const best = seasons.reduce((a, b) => (b.points > a.points ? b : a))
  const first = seasons[0]
  const last = seasons[seasons.length - 1]
  const position = POSITION[first.positionCode]
  const teams = [...new Set(seasons.flatMap((s) => s.teamNames.split(',').map((t) => t.trim()).filter(Boolean)))]
  const tiles: [string, number][] = [
    ['Seasons', totals.seasons],
    ['GP', totals.gamesPlayed],
    ['G', totals.goals],
    ['A', totals.assists],
  ]

  return (
    <section aria-labelledby="daily-career-yesterday-heading" className="sm-dc-yday">
      <h2 id="daily-career-yesterday-heading" className="sm-label">
        Yesterday&apos;s answer · {short}
      </h2>
      <div className="sm-dc-yday__grid">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="sm-nameplate">
            <div className="flex flex-col gap-1.5" style={{ padding: '18px 20px 16px' }}>
              <span className="sm-label" style={{ color: 'var(--color-on-inverse-2)' }}>It was</span>
              <span className="sm-display" style={{ fontSize: 'clamp(52px, 13vw, 84px)', lineHeight: 0.85 }}>{name}</span>
              <span style={{ fontSize: 16, fontWeight: 600, lineHeight: 1.4, color: 'var(--color-on-inverse-2)' }}>
                {[position, teams.join(', '), `${dash(first.season)} to ${dash(last.season)}`].filter(Boolean).join(' · ')}
              </span>
            </div>
            <dl className="sm-dc-tiles">
              {tiles.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
              <div className="sm-dc-tiles__key">
                <dt>PTS</dt>
                <dd>{totals.points}</dd>
              </div>
            </dl>
          </div>
          <p>
            <strong>The daily career for {date} was {name}</strong>: {totals.seasons} NHL seasons from{' '}
            {dash(first.season)} to {dash(last.season)}, with {totals.goals} goals and {totals.assists} assists for{' '}
            {totals.points} points in {totals.gamesPlayed} games. His best season was {dash(best.season)} with{' '}
            {best.teamNames}: {best.points} points.
          </p>
        </div>
        {/* Points last, as a stat line reads. */}
        <div className="min-w-0 overflow-x-auto">
          <table className="sm-dc-table">
            <thead>
              <tr>
                <th scope="col">Season</th>
                <th scope="col" className="is-text">Team</th>
                <th scope="col"><abbr title="Games played">GP</abbr></th>
                <th scope="col"><abbr title="Goals">G</abbr></th>
                <th scope="col"><abbr title="Assists">A</abbr></th>
                <th scope="col"><abbr title="Penalty minutes">PIM</abbr></th>
                <th scope="col"><abbr title="Points">PTS</abbr></th>
              </tr>
            </thead>
            <tbody>
              {seasons.map((s) => (
                <tr key={s.seasonId} className={s === best ? 'is-best' : undefined}>
                  <th scope="row">
                    {dash(s.season)}
                    {s === best && <span className="sm-dc-best">Best</span>}
                  </th>
                  <td className="is-text">{s.teamAbbrevs}</td>
                  <td>{s.gamesPlayed}</td>
                  <td>{s.goals}</td>
                  <td>{s.assists}</td>
                  <td>{s.penaltyMinutes}</td>
                  <td>{s.points}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Career</th>
                <td />
                <td>{totals.gamesPlayed}</td>
                <td>{totals.goals}</td>
                <td>{totals.assists}</td>
                <td>{totals.penaltyMinutes}</td>
                <td>{totals.points}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </section>
  )
}
