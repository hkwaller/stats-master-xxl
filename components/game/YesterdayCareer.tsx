import { careerTotals } from '@/lib/game/career-totals'
import type { CareerQuestion } from '@/types/game'

/**
 * Yesterday's daily career with the answer, server-rendered. Gives the page text that
 * changes every day without spoiling today's career.
 */
export function YesterdayCareer({ career, dateKey }: { career: CareerQuestion; dateKey: string }) {
  const name = `${career.firstName} ${career.lastName}`
  const date = new Date(`${dateKey}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
  const { seasons } = career
  const totals = careerTotals(seasons)
  const best = seasons.reduce((a, b) => (b.points > a.points ? b : a))
  const first = seasons[0]
  const last = seasons[seasons.length - 1]

  return (
    <section aria-labelledby="daily-career-yesterday-heading">
      <h2 id="daily-career-yesterday-heading">Yesterday&apos;s answer</h2>
      <p>
        <strong>The daily career for {date} was {name}</strong>: {totals.seasons} NHL seasons from{' '}
        {first.season.replace('-', '–')} to {last.season.replace('-', '–')}, with {totals.goals} goals and{' '}
        {totals.assists} assists for {totals.points} points in {totals.gamesPlayed} games. His best season
        was {best.season.replace('-', '–')} with {best.teamNames}: {best.points} points.
      </p>
      {/* Points last: .sm-daily-line lights its last column. */}
      <table className="sm-daily-line">
        <thead>
          <tr>
            <th scope="col">Season</th>
            <th scope="col">Team</th>
            <th scope="col"><abbr title="Games played">GP</abbr></th>
            <th scope="col"><abbr title="Goals">G</abbr></th>
            <th scope="col"><abbr title="Assists">A</abbr></th>
            <th scope="col"><abbr title="Penalty minutes">PIM</abbr></th>
            <th scope="col"><abbr title="Points">PTS</abbr></th>
          </tr>
        </thead>
        <tbody>
          {seasons.map((s) => (
            <tr key={s.seasonId}>
              <th scope="row">{s.season.replace('-', '–')}</th>
              <td>{s.teamAbbrevs}</td>
              <td>{s.gamesPlayed}</td>
              <td>{s.goals}</td>
              <td>{s.assists}</td>
              <td>{s.penaltyMinutes}</td>
              <td>{s.points}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
