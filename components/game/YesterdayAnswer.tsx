import type { Question } from '@/types/game'

const TIER_LABEL: Record<Question['difficulty'], string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
  expert: 'Expert',
}

/**
 * Yesterday's daily skater with the answer, server-rendered. Gives the daily page
 * text that changes every day without spoiling today's challenge.
 */
export function YesterdayAnswer({ question, dateKey }: { question: Question; dateKey: string }) {
  const name = `${question.firstName} ${question.lastName}`
  const date = new Date(`${dateKey}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
  const stats = [
    { label: 'Games played', abbr: 'GP', value: question.gamesPlayed },
    { label: 'Goals', abbr: 'G', value: question.goals },
    { label: 'Assists', abbr: 'A', value: question.assists },
    { label: 'Points', abbr: 'PTS', value: question.points },
    { label: 'Penalty minutes', abbr: 'PIM', value: question.penaltyMinutes },
  ]
  const choices = question.choices ?? []

  return (
    <section className="daily-copy" aria-labelledby="daily-yesterday-heading">
      <h2 id="daily-yesterday-heading">Yesterday&apos;s answer</h2>
      <p>
        The daily challenge for {date} ({TIER_LABEL[question.difficulty]} tier) showed this stat
        line:
      </p>
      <table className="daily-statline">
        <thead>
          <tr>
            {stats.map((s) => (
              <th key={s.abbr} scope="col">
                <abbr title={s.label}>{s.abbr}</abbr>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {stats.map((s) => (
              <td key={s.abbr}>{s.value}</td>
            ))}
          </tr>
        </tbody>
      </table>
      {choices.length > 0 && <p>The four names were {listFormat(choices)}.</p>}
      <p>
        <strong>The answer was {name}</strong>, playing for {question.teamNames} in the{' '}
        {question.season} season ({positionLabel(question.positionCode)}). {name} put up{' '}
        {question.goals} goals and {question.assists} assists for {question.points} points in{' '}
        {question.gamesPlayed} games.
      </p>
    </section>
  )
}

function listFormat(items: string[]): string {
  if (items.length < 2) return items.join('')
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}

function positionLabel(code: string): string {
  switch (code) {
    case 'C':
      return 'centre'
    case 'L':
      return 'left wing'
    case 'R':
      return 'right wing'
    case 'D':
      return 'defence'
    default:
      return code
  }
}
