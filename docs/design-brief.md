# Stats Master: functional brief for a full redesign

This brief describes what the game does: who plays it, on which screens, and the rules each screen has to show. It says nothing on purpose about how it looks. The current visual direction, names of UI pieces and metaphors are all open. Design from the functions below.

---

## 1. The game in one paragraph

Stats Master is a hockey trivia party game. Players see a real NHL player's statistics (one season, or a whole career) and race to name the player, or compare two players' numbers. It works like a living-room quiz: one shared screen (a TV or laptop) shows the game to the room, and each player answers on their own phone. You can also play alone: a daily challenge and a 10-round practice run.

The data covers every NHL skater season from 1917–18 to 2024–25 (about 46,700 seasons and 7,700 players). The game is not affiliated with any league.

---

## 2. Surfaces and roles

### Devices
| Surface | Who looks at it | Where |
|---|---|---|
| **Shared screen** | The whole room | TV, laptop or tablet, landscape, viewed from a few metres away |
| **Player device** | One player | Phone, portrait, held in hand, used in short bursts |
| **Solo** | One person | Phone first (also web), no room |

The shared screen and the phones show the same game at the same moment, but they do different jobs. The shared screen is the show (the question, the clock, the reveal, the standings). The phone is the controller (answering, hints, powerups, your own score).

### Roles in a room
- **Host**: creates the room and picks the settings. Controls the game: start, pause and resume, skip, reveal, next round, end the game, rematch. The host either plays too ("this device plays") or only runs the screen as a spectator or presenter.
- **Boss** (optional): a player the host gives the controls to, so someone holding a phone can run the game. A host who does not play has to assign a boss before starting. The host can also share a private link that makes whoever opens it the boss. The host can clear or change the boss in the lobby.
- **Player**: joins with a name and a personal sweater, answers, uses hints and powerups.

The design needs to show who holds the controls, both on the shared screen and on that person's phone.

### Player identity
Each player picks a **sweater**: a pattern (plain, hoops, yoke, sleeves, sash, chevron), a body colour, a trim colour (different from the body) and a number from 1 to 99. The number is unique in the room; if it clashes, the next free number is assigned. The phone remembers the sweater for future games. The sweater is how players are recognised everywhere: lobby, scoreboard, results. There are no photo avatars. The redesign can keep, change or replace this, but players need a self-chosen visual identity that tells them apart at a glance.

---

## 3. Flows

### 3.1 Entry
- **Landing / home**: explains the game briefly and offers two paths:
  - **With friends**: *Host a game* (opens a new room) or *Join a game* (type a 6-character room code).
  - **On your own**: *Daily challenge* and *Practice*.
- Optional sign-in. It is needed only for the daily challenge leaderboard; everything else works as a guest.
- Footer: privacy, terms, a link to the Playam platform.

### 3.2 Host: set up the game
The host picks a **mode**, then the settings for that mode:

| Setting | Options | Applies to |
|---|---|---|
| Mode | Classic, Career, Head-to-Head, Higher / Lower | all |
| Number of rounds | 1–50 (default 10) | all |
| Difficulty (pick any combination) | Easy, Medium, Hard, Expert | Classic (and the pools of other modes) |
| Eras | Decades: 1910s … 2020s, any combination, or all | all |
| Answer format | Multiple choice (4 options) or Type it | Classic |
| Stats reveal | All at once, or column by column | Classic |
| Hints | on / off | Classic, Career |
| Powerups | on / off | Classic |
| Rookies only | on / off | Classic |
| Minimum seasons | number | Career (only players with at least N seasons) |
| Season years | Show or hide the year on each season | Career |
| Compare stat | Points, Goals, Assists, PIM, Games played | Higher / Lower |
| This device plays | yes / no | all |

Each mode needs a short "how to play" explanation during setup. The setup can show a live count of how many players or seasons match the current filters, so the host can see when the filters are too narrow.

Difficulty is defined by the season's point total:

| Tier | Points in the season |
|---|---|
| Easy | 140+ |
| Medium | 120–139 |
| Hard | 100–119 |
| Expert | 70–99 |

### 3.3 Lobby
- **Shared screen**: room code shown large, a QR code that opens the join page on a phone, a copy-link option, the list of joined players (with sweaters and a connected/offline status), the chosen mode and settings, and a Start button.
- Host actions in the lobby: assign or clear the boss, change settings, start the game.
- **Phone, joining**: enter the room code (or arrive by QR), type a name (up to 40 characters), pick a sweater, join. Then a waiting state ("waiting for host") that shows who else is in.
- A phone that reconnects (screen lock, app switch, reload) returns to the same seat with the same score. Design a calm "reconnecting" state; do not make it look like an error.

### 3.4 Game loop (all modes)
States: **starting** (a 3-2-1 countdown) → **answering** → **revealing** (the answer and each player's result for the round) → **between rounds** → repeat → **finished** → optionally **rematch** (same room, same players, scores reset, back to setup or lobby).

At any point during play the controller can **pause**. A paused game freezes clocks and inputs for everyone and needs an obvious paused state on every device. The controller can also **skip** a round or **reveal** early. At the end of a round the controller moves on with **Next**.

The shared screen always shows: the round number out of the total, the mode, the timer, how many players have answered (without giving away what they answered), and a compact live standings view.

### 3.5 Finished
- Final standings: rank, name, sweater, total score, number correct and wrong, and current or best streak.
- A clear winner moment.
- Host actions: **Rematch** or end.
- Phones show each player's own placing and stats, and wait for a rematch.

---

## 4. Modes

### 4.1 Classic: "Name the player"
A single season's stat line: season (for example 1985–86), team(s), position, and five stats: **GP, G, A, PTS, PIM**. Players name the player.

- **Reveal**: either all five stats at once, or one column at a time on a timer, with Points as the key stat.
- **Answering**: multiple choice (4 names) or free text. Free text accepts the full name or the last name only (not case sensitive, extra spaces ignored). Free text needs player-name autocomplete on the phone (about 7,700 names).
- Answer window: about 30 seconds on a visible clock. One answer per player, and it cannot be changed after submitting. The phone needs a "locked in" state.
- **Scoring**: base points by tier (Easy 80, Medium 100, Hard 130, Expert 160) plus a speed bonus of 0–50 that drops linearly over the first 40 seconds. Wrong or no answer: 0.
- **Hints** (when on): three hint types are each revealed once per round, room-wide: **era**, **team**, **position**. Once a hint is used, everyone sees it.
- **Powerups** (when on): each player gets one of each per game, used during answering:
  - **Cut**: removes two wrong options, for you only (multiple choice only).
  - **Double down**: double points if correct, −50 if wrong.
  - **Freeze**: stops further stat columns revealing for everyone; the answer clock keeps running (column reveal only).
  - **Rush**: reveals the next stat column immediately for everyone (column reveal only).
  - Powerups that affect everyone need to be announced on the shared screen ("X used Freeze").
  - Unavailable powerups must say why, for example "multiple choice only".
- **Reveal**: the player's name, optionally a photo (with attribution), and per player: correct or wrong, the points earned, and their answer.

### 4.2 Career: "Recognise the career"
A player's whole career unfolds one season at a time (one new season about every 3 seconds, earliest first). Each season row has the same stats as Classic. Years can be shown or hidden.

- **Buzz in**: the first player to buzz pauses the reveal and gets to type one answer. Only one player can buzz at a time, and the other phones see who has the floor. The player who buzzed can cancel.
- **Correct**: that player scores, and the round ends. Points depend on how early they buzzed (share of the career revealed so far): first 25% → 150, up to 50% → 100, up to 75% → 75, the rest → 50.
- **Wrong**: that player is locked out for 10 seconds (show a countdown on their phone, and their locked state to everyone), and the reveal resumes.
- If no one gets it, the controller reveals the answer; no one scores.
- Hints: team and position (era too, when years are hidden).
- A career can have 20+ seasons, so the layout has to handle long careers on both the TV and the phone.

### 4.3 Head-to-Head: "Which one is him?"
Two stat lines side by side and one name: "Which is *Wayne Gretzky*?" Players pick left or right.

- Scoring: 100 for correct + speed bonus 0–50. Wrong: 0.
- The reveal shows which side was right, and who picked what.

### 4.4 Higher / Lower
One reference player-season with a known value for the chosen stat (for example Points), and a second player-season with that stat hidden. Players pick **higher** or **lower**.

- Scoring: 75 for correct + speed bonus 0–25.
- The reveal shows the hidden number, which answer was right, and who picked what.

---

## 5. Solo

### 5.1 Daily challenge
- One season stat line per day, the same for everyone. Multiple choice. **One attempt.**
- After answering: the result, the correct player, and a come-back-tomorrow state that also covers returning to the page later the same day.
- **Leaderboard** with period tabs: today, and longer periods. Needs sign-in. Signed-out players can still play and see their result; they get a prompt to sign in to rank.
- Room for a shareable result is welcome; it does not exist today.

### 5.2 Practice
- 10 rounds of Classic, multiple choice, works offline.
- Each round: stat line, speed bonus ticking down, hints (era, team, position) that cost points, rising each time you use the same type.
- A shot tracker across the 10 rounds (goal or miss per round) and streak call-outs (3 in a row, 4 in a row, …).
- End screen: total score, personal best, a "new best" moment, play again.

---

## 6. Information each screen must carry (checklist)

**Shared screen, during a round**
- Round x of N, mode, timer
- The question content (stat line, career, pair)
- Answered count (who has answered, not what)
- Hints revealed so far, and powerups just used
- Compact standings
- Controller actions (when the shared screen is the controller): pause, skip, reveal, next

**Phone, during a round**
- Own sweater, name, score, rank
- The answer input for the mode (4 choices, text with autocomplete, buzz button, left/right, higher/lower)
- Timer
- Hints and powerups with remaining charges and availability
- States: waiting, answering, locked in, locked out (Career penalty), paused, reconnecting, round result (correct or wrong, plus points), between rounds
- Boss controls when this player is the boss

**Reveal**
- The correct answer
- Per player: correct or wrong, points this round, new total, rank change
- Streaks

---

## 7. Constraints and non-negotiables

- **Two distances**: the shared screen is read from a sofa; the phone is used one-handed under time pressure. The answer buttons need to be big and quick to hit.
- **Never show right or wrong by colour alone.** Use a shape, a word or an icon as well.
- **Respect reduced motion.** Countdowns and reveals still have to work without animation.
- **Long names and long careers**: names up to 40 characters for room players; real player names can be long; careers can be 20+ seasons; rooms can have many players (design for 2–12, and check that 20 still works).
- **Stat legibility**: tabular numbers that line up in columns, with the key stat easy to find.
- **No ads** on the shared game screen, the phone game screen or the join page. Ads may appear elsewhere (home, solo end screens).
- Runs inside the **Playam** platform and as a standalone website, so the brand needs to work with and without a surrounding shell.
- Player photos are optional and need attribution (photographer and source link).
- No league logos or team logos. Team names and abbreviations as text only.

## 8. Open for design to decide
- The overall concept, metaphor, tone and name treatment
- What a "question" looks like in each mode
- How the room code and QR code read from across a room
- How the reveal moment feels and how standings changes are shown
- Whether the sweater is the right identity system, or something else
- Navigation between home, setup and lobby, and how setup shows mode-specific settings
