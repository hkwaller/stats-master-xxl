# NHL Stats Master

Multiplayer trivia game where players guess NHL players from revealed statistics.

## Data Source

Player-season data lives in the **Supabase `nhl_player_seasons` table** - 47,644 records covering the complete NHL history (1917-18 → 2025-26, all scoring levels).

- All data access goes through `lib/data/database.ts` (server-only, async functions)
- Classic mode queries rows with `points >= 70` (2,182 records)
- Career mode queries all seasons per player (full careers)
- To refresh data: `node scripts/scrape-nhl.mjs` then `node scripts/load-to-supabase.mjs` then `node scripts/generate-player-names.mjs`
- Player autocomplete uses `lib/data/player-names.json` (7,745 unique players) - regenerate with the script above after a data refresh

`lib/data/database.ts` is marked `server-only` - never import it in client components. Client-side player search uses the API route `/api/players/search`.

## Difficulty Tiers

| Tier   | Points  |
| ------ | ------- |
| easy   | 140+    |
| medium | 120–139 |
| hard   | 100–119 |
| expert | 70–99   |

## Game State Machine

```
idle → starting → question → answering → revealing → next → (loop or finished) → rematch
```

## Multiplayer rooms

PartyServer runs one Cloudflare Durable Object per room. Plain JSON game state is
persisted and broadcast after validated actions. `lib/party/rules.ts` holds game
rules, `reducer.ts` enforces signed identities and phases, and `protocol.ts` validates
socket payloads. Components use the existing hooks in `lib/party/mutations.ts`
and selectors in `client.tsx`. See `party/README.md` for local setup and deployment.

Room Worker deploys are deferred (`code_update_strategy` in `party/wrangler.jsonc`, up to 2 h): a room can
load state saved by the previous version, and old pages can talk to the new Worker. So room protocol and game
state changes must be additive for one release: a new field gets a default and new code copes with it missing
from a saved room, and old action shapes stay accepted. Urgent deploys pass
`--durable-objects-code-update-mode immediate` to `wrangler deploy`.

## Scoring

- Correct answer: 100 pts base
- Speed bonus: 0–50 pts (linear over 40s window)
- Hint penalty: -10 pts per hint used (min 0 earned)
- Double Down powerup: 2× if correct, -50 if wrong
- Wrong/no answer: 0 pts

## Answer Correctness (freetext)

Normalize: lowercase + trim + collapse spaces. Accept full name OR last name only.

## Design System - "Center Ice"

The shared screen is the dark arena, the phone is bright ice, and a faint rink sits under every page. Source of truth: the **Stats Master** design system artifact (README + component guidelines) and the **Stats Master redesign** canvas. `DESIGN.md` is the short version for the code.

- **Two themes, one set of tokens.** `data-theme="arena"` on the shared screen, host setup and the landing hero; `data-theme="ice"` on phones, join, solo and legal pages. Tokens (`--color-ground`, `--color-panel`, `--color-text`, `--color-lamp`, `--color-blue`, …) and all `sm-*` component classes live in `app/center-ice.css`. Never hardcode a colour that has a token.
- **The rink.** `RinkBackground` (`components/ice/RinkBackground.tsx`) behind every page: root `sm-has-rink`, rink at `z-index: -1`, `fixed` on scrolling pages. Texture only; off the full-lamp GOAL screen.
- **The TV is a stage.** `TvStage` renders a 1920 × 1080 board scaled to the window. Top bars end on the red line.
- **Colour means something.** `color-lamp`: GOAL, PTS, the clock, the primary button, the leader. `color-blue`: on, picked, armed, locked in. Never colour alone: GOAL has a tick and the word, MISSED an outline, a cross and the word; Cut is struck through; rank changes use a triangle and a number.
- **Type.** Barlow Condensed 800 (`font-display` / `.sm-display`, uppercase) for names, numbers, codes, results and buttons; Inter for everything else, `sm-tnum` on changing numbers. No emoji; Lucide icons at 2–2.6 stroke.
- **Sweaters identify players.** Every `Player` has a `jersey`, validated by the room server; `components/game/Jersey.tsx` draws the long-sleeved sweater, `SweaterPicker` builds it, nine colours in `lib/jersey.ts`. The captain's C (`CaptainBadge`) sits beside the name, never on the sweater.
- **Words.** GOAL / MISSED, Locked in, Drop the puck, Take the ice, On the bench, Captain, Timeout, In the box, Back on the ice, Full time. Middle dots, no em dashes, no exclamation marks.
- **Motion.** Clock ring empties, stats come in left to right, rows slide in under 300ms. Respect `prefers-reduced-motion`.

Building blocks: `components/ice/` (`controls.tsx`, `game.tsx`, `tv.tsx`, `tv-modes.tsx`, `phone.tsx`, `career.tsx`, `solo.tsx`, `preview.tsx`, `Modal.tsx`, `RinkBackground.tsx`), `components/game/` (Jersey, SweaterPicker, PlayerNameInput, DailyChallenge), and pure view helpers in `lib/room-view.ts` (captain, mode names, settings chips, ranking, round results).

## Route Structure

```
/                             Landing - create or join room
/daily                        Public daily challenge + yesterday's answer
/[roomId]/setup               Host configures game
/[roomId]/lobby               Players wait + QR code
/[roomId]/connect             Mobile join page (no ads)
/[roomId]/game                Shared host screen (no ads)
/[roomId]/player/[id]         Individual player device (no ads)
```

## Env Vars

See `.env.example`. Copy to `.env.local` and fill in values.

## Dev

```bash
npm install
npm run party:dev # separate terminal
npm run dev
```
