/** Server-rendered explainer for the daily challenge. Kept in step with lib/data/daily-challenge.ts. */
export function DailyAbout() {
  return (
    <section aria-labelledby="daily-about-heading">
      <h2 id="daily-about-heading">About the daily challenge</h2>
      <p>
        Every day Stats Master picks one real NHL season from a single skater and shows you the stat
        line: games played, goals, assists, points and penalty minutes. Your job is to name the
        player. You get four names to choose from and one guess.
      </p>
      <p>
        Everyone gets the same skater and the same four names on the same day. The challenge
        changes at midnight UTC. The skater is drawn in a fixed rotation from every skater season
        with at least 70 points in our database, so a season will not come round again for years.
      </p>
      <p>
        The difficulty tier on the card tells you how big the season was: Easy for 140 points or
        more, Medium for 120 to 139, Hard for 100 to 119 and Expert for 70 to 99. The three wrong
        names come from other skaters in the same tier, so you can&apos;t rule anyone out on points
        alone.
      </p>
      <p>
        You can play without an account. Sign in to save your answer and appear on the daily
        leaderboard, which ranks the fastest correct answers today and the most correct answers
        this week, this month, this year and all time.
      </p>
      <p>
        Want more than one season to go on? The <a href="/daily/career">daily career</a> shows a
        skater&apos;s whole career, one season at a time, and pays more the earlier you name him.
      </p>
    </section>
  )
}
