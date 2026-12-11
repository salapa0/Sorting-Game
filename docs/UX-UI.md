# UX / UI Guide

How **Avengers: Number Sorting Challenge** should feel and behave for players. Read this before changing a screen, a message or a control.

## 1. Who plays, and where

- **Teams of 1 to 6 people at an event**, crowding around one laptop, tablet or phone, often in a noisy room, often for the first time.
- They get **one minute**. Every second spent reading or hunting for a button is a second not sorting.
- A second screen may show `index.html#leaderboard` for the crowd.

So the game must be **understood at a glance, playable by touch, and readable from a step back**.

## 2. Flow

```
Opening logo (3 s, tap to skip)
  → Window 1: team name
  → Window 2: player names (1 to 6) + rules + record to beat
  → Wormhole warp
  → Game: sort 6 cards, as many puzzles as possible in 60 s
  → Finale artwork ("Time's up", tap to continue)
  → Mission report (coins, puzzles, pace, rank, top 5)
  → Play Again / New team / Leaderboard

Leaderboard → Moderator log (password) → Play log: every finished game, first to latest
```

Rules for the flow:

- **Never more than one decision per screen.** The team name and players are two windows on purpose.
- **Every step can be skipped or undone.** The intro and finale skip on tap or key press; Window 2 has Back; the game has Restart and Quit.
- **The game never starts without warning.** Pressing Start is the only way in.
- **No reloads.** All screens live on one page. The URL hash changes only for the leaderboard, so it can be bookmarked. The play log keeps `#leaderboard`, so a reload lands on the board, never on the log.
- Keep intro, warp and finale **short** (intro hold 3 s, finale 3.6 s, both in `CONFIG`). If you add a transition, it must be skippable and under 1.5 s.

## 3. The game screen

Priority, top to bottom:

1. **Timer**: the biggest thing on the screen. It turns to the warning style in the last 10 seconds.
2. **Puzzle number and coins**, either side of the timer (below it on phones).
3. **Time bar**: a second, wordless reading of the time left.
4. **Team, solved count, and "Locked in" pips**: one pip lights for each card already in its final spot.
5. **Status line**: one sentence telling the player what is happening now.
6. **The six cards**, with a "Smallest → Largest" scale under them.
7. **Restart / Quit**, small and out of the way at the bottom.

Rules:

- Cards are **big touch targets**: three per row on phones, six per row on wide screens.
- Card colour comes from its **deal position, not its value**, so colour never hints at the answer.
- **Tap one card, then another, and the two swap places** with a short glide. The first card shows a clear selected state (lifted, brass border, pulsing glow) and the status line names it. Tapping the selected card again deselects it.
- **Position colours (Boonchai's rule):** a card in the wrong position is **red**, a card in its correct final position is **green**, and the card picked for a swap is **yellow** (yellow wins until the swap or cancel). Colours update after every swap.
- When a puzzle is solved: board locks, coins bump, "+100" pops, a short celebration, and the next puzzle deals after 0.65 s. Don't make this longer; it eats playing time.
- When time is up, input stops at once. Any selected card is cleared.

## 4. Feedback and messages

The game always answers the player. Every action gets a visible response within 100 ms.

| Moment | What the player sees |
| --- | --- |
| Puzzle starts | "Puzzle 3: tap two cards to swap them, smallest to largest." |
| First card picked | "042 selected. Tap another card to swap them, or tap it again to cancel." |
| Move, not solved | "Not in order yet. 4 of 6 cards locked in. Keep sorting!" (bad tone) |
| Puzzle solved | "Puzzle 3 solved! +100 coins" (good tone) |
| Last 10 seconds | Timer pulses in warning style |
| Time up | Finale, then mission report |
| Score couldn't save | "Could not save your score. Check your connection." |
| Team name taken | Hint under the input explains; Confirm stays put |

Writing rules:

- **Short, plain, friendly.** One sentence. Say what happened and what to do next.
- Use the game's words consistently: **puzzle** (not round or level), **coins** (not points), **team**, **players**, **leaderboard**, **mission report**.
- Numbers on cards are 3 digits (`007`) so they line up; coins use thousands separators (`1,200`).
- Theme words ("mission", "sigil", "ward") are fine as flavour on labels, but **instructions use everyday words**.
- Error messages never blame the player and always say how to fix it.
- Nothing is written in all caps in the HTML; uppercase is done in CSS so screen readers read normal words.

## 5. Forms

- Team and player names: up to **12 characters**, trimmed, `<` and `>` and control characters removed.
- Team names are **unique, ignoring case** ("Thor" and "THOR" are the same). Check while the player types and say so in the hint, not after they press Confirm.
- At least one player is required. Empty player slots are simply skipped.
- **Enter** moves to the next field and submits on the last one (`enterkeyhint` is set to match).
- No spellcheck, no autocomplete: these are names, not words.
- The current team name is remembered for this browser tab, so Play Again doesn't ask for it again.

## 6. Leaderboard

- Top 10, highest coins first. On a tie, **the earlier score keeps the higher place**.
- **One row per team.** A lower score never replaces a higher one.
- Updates live: new rows slide in, moved rows show "▲ 2" / "▼ 1" / "NEW" briefly, and the "Live" badge pulses.
- The mission report shows the team's rank and the top 5, with the team's own row highlighted.
- "Clear all records" is a small text link, needs a password, and has a clear Cancel. Destructive actions are never one tap.

### Moderator log

- For event staff, not players. A small "Moderator log" text link under the leaderboard opens a green password box (green because it deletes nothing). The password is asked **every time**, so players can't wander in after a moderator has looked.
- The **Play log** screen looks like the leaderboard but lists **every finished game, first to latest** (number 1 is the first game played). Coins never reorder it, and the same team can appear many times.
- Each row: order number, team name with all player names, "Finished 27 Nov, 9:42:07 PM · 12 min ago · played 1:00 · 5 puzzles", and the coins that game earned (0 included). Dates and times use the device's own format.
- The header counts games and teams. It updates live like the leaderboard; a moderator watching the bottom of the list is kept on the newest game. "12 min ago" refreshes every 30 s (`CONFIG.LOG_REFRESH_MS`).
- Only games that run until time is up are logged. Quit and Restart are not finishes.
- "Clear play log" works like "Clear all records" (password, Cancel) and doesn't touch the leaderboard. Escape cancels the moderator password boxes.
- The password keeps players out of the screen; it does not make the log secret (see [CODING.md](CODING.md)).

## 7. Accessibility (required, not optional)

- **Keyboard:** everything works without a mouse. Tab reaches every control; arrow keys move the focused card; Enter, Space or Escape skips the finale; any key or tap skips the intro. New overlays should close with Escape.
- **Focus** is always visible (`:focus-visible` outline in the pale mist colour) and moves sensibly: into a window when it opens, back to the trigger when it closes, to Play Again when results show.
- **Screen readers:** status line and hints are `aria-live="polite"`; the timer bar is a `progressbar` with `aria-valuenow`; results are a `dialog` with `aria-modal`; decorative layers are `aria-hidden`.
- **Reduced motion:** with the OS setting on, animations are cut to near zero and background particles don't run. The game must be fully playable that way.
- **Colour is never the only signal.** "In place" also has a mark and the pips; good/bad status also has words.
- **Contrast:** body text at least 4.5:1 on the panel background; large numbers at least 3:1.
- **Touch targets** at least 44 × 44 px (buttons are 50 px tall).
- **Zoom:** the page works at 200% zoom and at 360 px width with no sideways scrolling.

## 8. Performance

- Must stay smooth (60 fps) on a mid-range phone while swapping cards.
- Background effects (particles, smoke) pause when the tab is hidden and never run under reduced motion.
- Never block the main thread during play: no heavy work in `pointermove` or the timer tick.
- Images keep their width and height so the layout doesn't jump while they load.

## 9. Checklist for any UI change

- [ ] Can a first-time player tell what to do in 3 seconds?
- [ ] Does it cost playing time? If yes, cut it.
- [ ] Works with mouse, touch and keyboard?
- [ ] Readable at arm's length on a phone, and from a step back on a laptop?
- [ ] Still fine with reduced motion and at 360 px wide?
- [ ] Words match the vocabulary in section 4?
