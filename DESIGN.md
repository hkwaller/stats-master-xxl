# Center Ice

The source of truth is the **Stats Master** design system artifact (README, tokens, component guidelines) and the reference screens on the **Stats Master redesign** canvas. This file is the short version for working in the code.

The shared screen is the dark arena, the phone is bright ice, and a faint rink is painted under every page.

## Surfaces

- `data-theme="arena"`: shared screen, host setup, the landing hero. Anything read from across a room.
- `data-theme="ice"`: phones, join, the daily page body, legal pages.
- Both themes use the same token names (`--color-ground`, `--color-panel`, `--color-text`, `--color-lamp`, …), so every component works on either. Tokens live in `app/center-ice.css`; never hardcode a colour that has a token.
- The shared screen is a fixed 1920 × 1080 stage scaled to the window (`TvStage` in `components/ice/game.tsx`). Phones are 390 wide with 16px gutters (`.sm-phone`).

## The rink

- `RinkBackground` (`components/ice/RinkBackground.tsx`) draws the real markings at low strength: lying down on landscape, standing up on portrait. Use `fixed` on pages that scroll.
- The page root gets `sm-has-rink` (relative + isolate); the rink sits behind at `z-index: -1`. It is texture, never information. Leave it off the full-lamp GOAL result.
- Top bars end on the red line: `border-redline` in `color-rink-red-strong`.

## Colour

- `color-lamp` is the goal lamp and always means something: GOAL, the key stat (PTS), the clock ring, the primary button, the leader, the picked mode or tier. White text on it only at 24px+ or 19px bold.
- `color-blue` is the blue line: switches that are on, picked decades, armed powerups, locked-in answers.
- `color-blue-tint` + `color-on-tint` for announcements (Ticker, reconnecting).
- `color-warn` only with an icon or a word (offline, rank down).
- Text steps: `color-text`, `color-text-2`, `color-text-muted` (lightest live text), `color-text-faint` (hidden marks, struck answers only).
- Sweater colours are their own palette (`JERSEY_COLOURS` in `lib/jersey.ts`) and appear only on sweaters.
- **Never colour alone.** GOAL is a filled badge with a tick and the word; MISSED is an outline with a cross and the word. Locked in has a tick and the words. Cut answers are struck through and say Cut. Rank changes use a triangle and a number.

## Type

- Barlow Condensed 800 (`font-display`, `.sm-display`) for anything read from the sofa: names, numbers, codes, results, buttons. Uppercase.
- Inter (`font-body`) for running text, labels and tables. `sm-tnum` on every number that changes.
- Section labels: `.sm-label` (13px bold caps, tracked 2px, muted).
- Nothing on the TV smaller than 17px; nothing on the phone smaller than 12px.

## Components

| Where | What |
| --- | --- |
| `components/ice/controls.tsx` | IceButton, Toggle, Stepper, Segmented, OptionTiles, OptionCards, TierCard, EraTimeline |
| `components/ice/game.tsx` | Wordmark, CaptainBadge, ResultBadge, StatLine (TV tiles), StatStrip (5-cell strip), HintSlot, FaceoffClock, TimerBar, AnswerButton, PowerupTile, Ticker, RankMove, ResultRow, Standings, PlayerChip, RoomCode, TvTopBar, TvStage |
| `components/ice/tv.tsx`, `tv-modes.tsx` | Shared-screen side column, countdown, Timeout, results list, final standings; Career, Head-to-Head and Higher / Lower boards |
| `components/ice/phone.tsx` | PhoneHeader, PhoneHints, ChoiceList, PowerupTray, CaptainBar, LockedIn, Timeout, BackOnTheIce, RoundResult, BigPick, BuzzButton, InTheBox, FinalBoard |
| `components/ice/career.tsx` | CareerTable (folds the oldest seasons past 12), WorthBands |
| `components/ice/solo.tsx` | Daily helpers: next-puck countdown, leaderboard tabs, today's date |
| `components/ice/preview.tsx` | Scaled TV and phone previews for the landing page |
| `components/game/Jersey.tsx`, `SweaterPicker.tsx` | The sweater and its builder |
| `lib/room-view.ts` | Pure helpers: captain, mode names, settings chips, ranking, round results, career worth |

Class-level styles (`sm-btn`, `sm-stat`, `sm-answer`, …) are in `app/center-ice.css`, ported from the system's `bundle.css`.

## Sweaters

- Long-sleeved sweater: pattern (plain, hoops, yoke, sleeves, sash, chevron), body, trim (never the body colour), number 1–99 unique in the room. Nine colours for both body and trim.
- The sweater is the player everywhere. No photo avatars. The captain's C sits next to the name, never on the sweater.
- The room server still accepts the Cards on Ice colours so older rooms and saved sweaters stay valid; `toCurrentPalette` maps them for display.

## Words

GOAL, MISSED, Locked in, Drop the puck, Take the ice, On the bench, Captain (the C), Timeout, In the box, "Sofie has the floor", Back on the ice, Full time. Join label and value with a middle dot. No em dashes, no exclamation marks, no emoji.

## Motion

The faceoff ring empties with the seconds, stat tiles come in left to right 60ms apart, rows and tickers slide in under 300ms. With `prefers-reduced-motion` all of it is off and the numbers carry the meaning. Nothing shakes or flashes.
