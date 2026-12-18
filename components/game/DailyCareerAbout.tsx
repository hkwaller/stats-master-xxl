import {
  DAILY_CAREER_MAX_GUESSES,
  DAILY_CAREER_MIN_BEST_POINTS,
  DAILY_CAREER_MIN_CAREER_POINTS,
  DAILY_CAREER_MIN_SEASONS,
} from '@/lib/game/daily-career'
import { CAREER_PENALTY_MS, CAREER_REVEAL_INTERVAL_MS, CAREER_SCORE_TIERS } from '@/types/game'

/** Server-rendered explainer for the daily Career challenge. Numbers come from lib/game/daily-career.ts. */
export function DailyCareerAbout() {
  return (
    <section aria-labelledby="daily-career-about-heading">
      <h2 id="daily-career-about-heading">About the daily career</h2>
      <p>
        Every day Stats Master picks one NHL skater and shows you his career one regular season at
        a time, earliest first: games played, goals, assists, points and penalty minutes. A new
        season appears every {CAREER_REVEAL_INTERVAL_MS / 1000} seconds. Your job is to name him.
      </p>
      <p>
        The earlier you get it, the more it pays: {CAREER_SCORE_TIERS.tier1} points while the first
        quarter of the career is showing, then {CAREER_SCORE_TIERS.tier2}, then{' '}
        {CAREER_SCORE_TIERS.tier3}, and {CAREER_SCORE_TIERS.tier4} for the last quarter. Once the
        whole career is on the board the clock has nothing left to take, and the right name still
        pays {CAREER_SCORE_TIERS.tier4}.
      </p>
      <p>
        You get {DAILY_CAREER_MAX_GUESSES} guesses. A wrong one puts you in the box for{' '}
        {CAREER_PENALTY_MS / 1000} seconds while the seasons keep coming. Type a full name or just
        the last name; a name that isn&apos;t an NHL skater in our list doesn&apos;t use a guess.
      </p>
      <p>
        A wrong guess is never wasted. It adds a row that compares your player with the hidden one
        on three things: whether they played the same position (a dash means both were forwards),
        which teams they both played for, and whether they were ever teammates in the same season.
      </p>
      <p> The clock starts when you press the button and does not pause, so reloading
        the page will not buy you time.
      </p>
      <p>
        Everyone gets the same skater on the same day, and the challenge changes at midnight UTC.
        Only well-known skaters are picked: a season of at least {DAILY_CAREER_MIN_BEST_POINTS}{' '}
        points or {DAILY_CAREER_MIN_CAREER_POINTS} career points, and at least{' '}
        {DAILY_CAREER_MIN_SEASONS} seasons. Nobody comes round again
        until every one of them has had a day.
      </p>
      <p>
        You can play without an account. Sign in to appear on the leaderboard, which ranks the
        most points today and the most points this week, this month, this year and all time. It is
        the same Career round as in the party game, played alone. For a single season and four
        names to pick from, there is the <a href="/daily">daily season</a>.
      </p>
    </section>
  )
}
