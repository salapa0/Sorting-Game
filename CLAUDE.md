# Avengers: Number Sorting Challenge (tap-to-swap edition)

This is a copy of `avengers-sorting-game/` where cards are sorted by tapping two to swap them instead of dragging. Everything else matches the original. Its scores, play log and team sign-in use their own storage keys (`avengers-sorting-swap-…`), so they never mix with the drag version.

It also has a **Thai / English switch** (top-right, Thai by default, choice kept in localStorage `avengers-sorting-swap-lang-v1`). All player-facing text lives in `i18n.js`: add every new string there in both languages, never as a literal in `script.js` or `index.html`.

Single-page vanilla HTML/CSS/JS event game. Teams sign in, then put six numbered cards into ascending order by tapping two cards at a time to swap them, as many times as they can in one minute (100 coins per puzzle). Scores go to a live leaderboard, and moderators can open a password-locked play log of every finished game.

Open `index.html` directly to run it. There is no build step and no dependencies.

## Read before changing anything

- [docs/CODING.md](docs/CODING.md): file layout, JS/CSS/HTML conventions, and the test checklist.
- [docs/UX-UI.md](docs/UX-UI.md): player flow, screen priorities, messages, accessibility.
- [docs/DESIGN.md](docs/DESIGN.md): colours, type, components, motion, and image rules.

## Non-negotiables

- Plain HTML, CSS and JS only. No frameworks, libraries or build tools.
- Working gameplay beats decorative effects. Never trade playing time or smoothness for an effect.
- Original visuals only. No copyrighted film art, logos, fonts or sounds. The only images are the supplied `logo.webp` and `finale.webp`.
- Tunable numbers live in `CONFIG` (`script.js`). Pure logic stays in `GameLogic` with no DOM access.
- Text from players or storage is set with `textContent`, never `innerHTML`.
- Everything works with touch, mouse and keyboard, and with reduced motion on.
- `style.css` has a "Doomsday theme layer" that overrides earlier rules: search all rules for a selector before editing it.
