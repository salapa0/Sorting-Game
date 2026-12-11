# Coding Guide

How code is written in **Avengers: Number Sorting Challenge**. Follow this when you change the game by hand or with an AI coding tool.

## 1. Ground rules

1. **Plain HTML, CSS and JavaScript only.** No frameworks, no build step, no npm packages. The game must run by opening `index.html` directly from a folder.
2. **Working functionality comes before decoration.** If an effect makes the game slower, harder to read, or breaks on a phone, the effect goes.
3. **Original visuals only.** All visuals are drawn with CSS, SVG data URIs or `<canvas>`. The only images are `logo.webp` and `finale.webp`, which the event team supplied. Never add film posters, character art, official logos, sounds or fonts copied from a film.
4. **One change at a time.** Make the smallest edit that does the job, and don't rewrite working sections while you are there.

## 2. Files

| File | What it holds |
| --- | --- |
| `index.html` | Every screen and overlay, written once. Screens are shown and hidden with the `hidden` attribute. |
| `style.css` | All styles. One stylesheet. |
| `script.js` | Game logic, rendering, timer, tap-to-swap, keyboard, effects, startup. |
| `leaderboard.js` | Saving and reading scores, and the moderators' play log (`Leaderboard.plays`). Exposes `window.Leaderboard`. Loaded **before** `script.js`. |
| `logo.webp`, `finale.webp` | Supplied artwork. Keep the `width` and `height` attributes on their `<img>` tags. |
| `docs/` | These guides. |

Don't add files unless a new one clearly earns its place. If you must, add it to the table above.

## 3. JavaScript

### Structure

- Each script is wrapped in an IIFE with `'use strict'`. Nothing leaks to `window` except `window.Leaderboard`.
- `script.js` is split into numbered sections listed in its header comment (1. Config … 10. Init). New code goes into the section it belongs to. If you add a section, update the header list.
- Related behaviour lives in a named object: `GameLogic`, `UI`, `Timer`, `Swap`, `Particles`, `Intro`, `Warp`, `LeaderboardView`, `ModeratorView`. Add methods to the right object rather than loose functions.
- Game flow functions (`launchGame`, `beginPlay`, `startRound`, `evaluateBoard`, `completeRound`, `endGame`, `resetToIdle`, `restartGame`, `newTeam`) are the only places that change `state.phase`.

### Config, not magic numbers

Every tunable value is in `CONFIG` at the top of `script.js` (card count, number range, game length, delays, coins per puzzle, swap glide time). Leaderboard limits are constants at the top of `leaderboard.js`. Never hard-code `60`, `100`, `6` or a delay in ms anywhere else.

### Pure logic stays pure

`GameLogic` has **no DOM access**. Shuffling, number generation, sort checks, coin maths, formatting and verdicts go there, so they can be tested in Node:

```js
const { GameLogic, CONFIG } = require('./script.js');
console.assert(GameLogic.isAscending([1, 2, 3]));
```

Keep the `module.exports` block and the `if (typeof document === 'undefined') return;` guard. Functions that take randomness accept an `rng` argument for tests.

### State and timing

- All game state is in one `state` object. Don't store state on DOM elements or in globals.
- The phase is one of `idle`, `warping`, `playing`, `transition`, `ended`. Check it before acting: `canInteract()` before handling input, and `state.phase === 'transition'` inside the next-round timeout.
- Async callbacks (timeouts, warp, saving) capture `state.gameId` and do nothing if a new game has started since.
- The timer counts against `performance.now()` with a fixed end time (`state.endsAt`), never by adding up interval ticks. `Timer.start` always calls `Timer.stop` first so two timers can never run.
- Clear every `setTimeout`, `setInterval` and `requestAnimationFrame` you start when the game ends, restarts or quits.

### DOM

- Look up elements once, in the `ui` object, with `$('id')`. Don't call `document.getElementById` inside loops or handlers.
- Write text with **`textContent`**. Use `innerHTML` only for fixed markup we wrote ourselves, never with player names or anything from storage.
- Toggle looks with classes (`is-warning`, `is-locked`, `is-solved`, `is-in-place`, `is-good`, `is-bad`), not inline styles. Inline styles are only for values computed at runtime, such as the FLIP transform during a swap or `--i` for stagger delays.
- Show and hide screens with `UI.showScreen(name)`. Show and hide anything else with the `hidden` attribute.

### Input

- Tap-to-swap uses **Pointer Events** only (one `pointerdown` listener on the board), so mouse, touch and pen share one path. Don't add separate mouse or touch handlers. `Swap.choose(card)` holds the rules: first pick selects, same card again deselects, another card swaps.
- Every pointer action has a keyboard equivalent. Arrow keys move focus between cards, Enter or Space picks a card like a tap, Escape cancels (`onBoardKeyDown`).

### Data and the leaderboard

- Only `leaderboard.js` touches storage for scores and the play log. Call `Leaderboard.submit`, `getTop`, `getBest`, `subscribe`, `plays.add`, `plays.watch` and so on. Its public API is listed in the file header, so keep that list correct when you change it.
- Scores keep one best row per team. The play log (`Leaderboard.plays`) is separate: `endGame` adds one entry for **every** finished game, 0 coins included, and it is never pruned by score. Only the moderator screen calls `plays.watch()`, so player devices don't download the whole log.
- Everything read from storage or the shared database is untrusted: run it through `sanitizeName` / `normalizeEntry`.
- Wrap every `localStorage` call in `try/catch` and keep working from memory if storage is blocked.
- Storage keys end in a version (`-v1`). Bump it if the saved shape changes, instead of reading old data in a new shape.
- The moderator password (clear all records, open the play log, clear the play log) is checked against one SHA-256 hash with `isModeratorPassword()`. Never put the plain password in the code, the docs or project notes.
- That password is a **light gate**, not security: the page and its data are readable by anyone who can open the code, the browser's storage or the shared database. Don't store anything there that must stay secret.

### Style

- 2-space indent, single quotes, semicolons, `const` by default and `let` only when reassigned. No `var`.
- `camelCase` for functions and variables, `PascalCase` for the module objects, `UPPER_SNAKE` for constants.
- Write a short `/** comment */` above any function whose purpose isn't obvious from its name. Comments say **why**, not what.
- Template literals for strings with values. Arrow functions for callbacks.
- No `console.log` left behind. `console.error` is fine for errors that are caught.

## 4. CSS

- Use the design tokens in `:root` (see [DESIGN.md](DESIGN.md)). New colours go in as tokens first.
- Class names follow **BEM-style**: `block`, `block__element`, `block--modifier` (for example `sys-window__head`, `btn--ghost`). State classes start with `is-`.
- `style.css` is in this order: base, screens, settings, arena, results, leaderboard, animations, **Doomsday theme layer**, opening/sign-in/warp, finale, responsive, reduced motion. The theme layer (around "Doomsday theme layer") **overrides** earlier rules, so a change to `.btn--primary` or `.panel` may need to be made there, not in the first rule. Search for every rule of a selector before editing it.
- Keyframes are named in camelCase and kept with the other keyframes of their section.
- Animate only `transform`, `opacity` and `filter` where possible. Don't animate layout properties like `width`, `top` or `margin`.
- Use `rem` and `clamp()` for type and spacing, `env(safe-area-inset-*)` for edges, and container query units (`cqi`) for text inside cards.
- Mobile changes go in the `@media (max-width: 640px)` and `380px` blocks at the end of the file.
- The `prefers-reduced-motion` block must stay last.

## 5. HTML

- One `<section class="screen">` per screen; overlays (`finale`, `overlay`, `warp`) sit outside `.app`.
- Use real elements: `<button type="button">` for actions, `<form>` with `type="submit"` for sign-in steps, `<label for>` on every input, `<ol>` for ordered lists such as the leaderboard.
- Decorative elements get `aria-hidden="true"`. Live text (status, hints, leaderboard) gets `aria-live="polite"`.
- Every `<img>` has `alt`, `width`, `height` and `decoding="async"` unless it is the first thing on screen.

## 6. Before you call it done

- [ ] Open `index.html` straight from the folder, with no server: no console errors.
- [ ] Play a full minute with the mouse, on a phone (or touch emulation), and with the keyboard only.
- [ ] Solve a puzzle: coins go up by 100 and a new puzzle deals.
- [ ] Let time run out: finale plays, results show, score is saved and appears on the leaderboard.
- [ ] Restart and Quit in the middle of a game: no timer keeps running, no double scores.
- [ ] Open `index.html#leaderboard` in a second tab: it updates live when a game ends.
- [ ] Leaderboard → Moderator log, with the password: the game you just finished is the last row (team, players, finish time, coins), and it appears live in a second tab that has the log open. A wrong password opens nothing.
- [ ] Turn on "reduce motion" in the OS: everything still works and nothing flashes.
- [ ] Check a 360px-wide screen: nothing scrolls sideways and all buttons are reachable.
- [ ] If you changed `GameLogic`, run the Node check above.

## Language (swap edition)

- `i18n.js` loads before `leaderboard.js` and `script.js` and holds every player-facing string in `th` (default) and `en`.
- Static text in `index.html`: `data-i18n="key"` (text), `data-i18n-html="key"` (our own fixed markup only), `data-i18n-placeholder`, `data-i18n-aria-label`.
- Dynamic text in `script.js`: `t(key, vars)` returns a string; `say(el, key, vars)` also remembers the element so a language switch rewrites it. A var can be a function so translated parts (board name, duration) follow the switch. `UI.setStatus(key, vars, tone)` takes a key, not text.
- Don't put `data-i18n` on an element that script.js also fills, or the static key overwrites the live text on a switch.
- Data-built views (leaderboard rows, moderator log, hints) are redrawn in `onLanguageChange()`.
- Thai glyphs come from the Kanit Google font, listed after Saira/Rajdhani in the font tokens.

- Switching language plays a 0.48 s glitch (`glitch()` in i18n.js + "Language switch glitch" block at the end of style.css). It never blocks taps and is skipped with reduced motion.
