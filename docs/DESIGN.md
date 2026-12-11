# Design Guide

The visual language of **Avengers: Number Sorting Challenge**: a dark "Doomsday" HUD of smoky green, gunmetal iron, brass trim and stained-glass glow. Everything here is original CSS. Values below come straight from `style.css`.

## 1. Principles

1. **Readable first, then dramatic.** Glow and smoke sit behind the content and never reduce contrast on numbers or text.
2. **One accent: emerald.** Green means "the game" and "go". Lime means "correct". Red means "danger" only. Brass is for trim and coins.
3. **HUD, not cartoon.** Thin frames, corner brackets, condensed uppercase labels, tabular numbers.
4. **Original only.** No film stills, character art, official logos or lookalike costumes. Build shapes from gradients, borders, SVG data URIs and canvas. The only images are the supplied `logo.webp` and `finale.webp`.
5. **Effects must earn their place.** Every effect either tells the player something (time running out, puzzle solved, card locked in) or marks a moment (intro, warp, finale). Pure decoration stays faint and in the background.

## 2. Colour

### Tokens (`:root`)

| Token | Value | Use |
| --- | --- | --- |
| `--navy-950` | `#030604` | Page background ("void") |
| `--navy-900` | `#08100b` | Card bottom, deep fills |
| `--navy-800` | `#0e1a13` | Raised fills |
| `--navy-700` | `#1b2a21` | Iron plate, card top |
| `--ink` | `#eef5f0` | Main text |
| `--steel` | `#c3cbc6` | Secondary text, ghost buttons |
| `--steel-dim` | `#87918b` | Labels, captions |
| `--doom` | `#3ee07a` | **Main accent**, emerald glow |
| `--storm` | `#9fe8b8` | Pale mist: timer, focus rings, highlights |
| `--blue` | `#1f9e6a` | Deep jade: secondary glows |
| `--green` | `#b6ff5c` | **Correct** state only (in place, pips) |
| `--gold` | `#c8a45a` | Brass: panel corners, coin glow, trim |
| `--violet` | `#6fbf8f` | Soft sage card accent |
| `--danger` | `#ff5a4f` | Errors and destructive buttons only |
| `--panel-bg` | gradient `rgba(36,46,40,.84)` → `rgba(6,10,8,.93)` | Panels |
| `--panel-border` | `rgba(159,232,184,.2)` | Panel outlines |

System windows (sign-in) use their own brighter green set: `--sys: #3cff8f`, `--sys-soft: rgba(60,255,143,.55)`, `--sys-line: rgba(190,255,215,.4)`.

> **Naming note.** Some tokens kept their names from an older red/blue theme: `--red` and `--orange` now equal emerald `#3ee07a`, `--blue` is jade. Don't read the name as the colour. For new code use `--doom` for the accent and `--danger` for red. Don't rename the old tokens unless you update every use.

### Rules

- Glows are the accent colour at low alpha (`rgba(62,224,122,.3–.7)`) in `box-shadow` or `text-shadow`. Never a solid neon fill behind text.
- Mix tints with `color-mix(in srgb, var(--accent) 60%, transparent)` instead of new hex codes.
- Red appears **only** for `--danger`: wrong password, delete-all button. Don't use red for "time's up" or "not sorted yet".
- Add any new colour as a token in `:root` first, with a comment saying what it is for.

## 3. Typography

| Role | Font | Weight | Notes |
| --- | --- | --- | --- |
| Display (titles, numbers, buttons, timer) | **Saira** (variable width) → Eurostile → Arial Black | 700–900 | Uppercase, `letter-spacing: .1–.3em`; `font-stretch: 112%` in the theme layer |
| Body (text, hints, labels) | **Rajdhani** → Segoe UI → Roboto Condensed | 500–700 | 18 px base (17 px on phones), `line-height: 1.45` |

Both come from Google Fonts with `display=swap`. Rules:

- All numbers that change (timer, coins, cards, ranks) use `font-variant-numeric: tabular-nums` so they don't wobble.
- Labels: `0.75rem`, weight 700, `letter-spacing: .2em`, uppercase, `--steel-dim`.
- Sizes scale with `clamp()`. Reference sizes: timer `clamp(3.4rem, 13vw, 7rem)`; stat values `clamp(1.8rem, 5vw, 2.8rem)`; card numbers `clamp(1rem, 32cqi, 4rem)` (sized to the card).
- Buttons are italic in the theme layer. Don't italicise body text.
- Uppercase comes from `text-transform`, never typed in the HTML.

## 4. Space, shape, layout

- `--gap: clamp(12px, 2vw, 20px)` between blocks; panel padding `clamp(14px, 2.4vw, 22px)`.
- `--radius: 12px` for panels and cards; 10 px for buttons; **0** for system-window buttons (square, terminal look); `999px` for pills and the time bar.
- Content is capped at `max-width: 1120px`; the sign-in screen at 720 px; system windows at 640 px.
- Cards are a CSS grid: 6 columns on desktop, 3 on phones (≤ 640 px), aspect ratio 4:5 (4:3.4 on phones).
- Respect `env(safe-area-inset-*)` at the left and right edges for notched phones.

## 5. Components

### Panel
Gunmetal gradient (`--panel-bg`), 1 px `--panel-border`, deep drop shadow, faint emerald outer glow, and **brass corner brackets** (top-left and bottom-right, 18 px, `::before`/`::after`). Used for the HUD, arena, leaderboard and results.

### System window (sign-in)
Bright green 2 px border over near-black (`rgba(1,12,6,.6)`), inner and outer green glow, an extra bracketed frame (`sys-window__frame`), a "! Notification" head tag, and a large uppercase message. Opens with a short scale-and-flicker (`sysOpen`, `sysFlicker`).

### Buttons
| Class | Look | Use |
| --- | --- | --- |
| `.btn--primary` | Emerald gradient `#46b46f → #1d7442 → #0d3a21`, pale green border, glow | The one main action on a screen (Play Again) |
| `.btn--ghost` | Steel-tinted glass, steel text; turns emerald on hover | Secondary actions |
| `.btn--danger` | Red gradient `#c2453c → #6e1712` | Delete all only |
| `.sys-btn` | Square, 2 px green border, green glass | Sign-in windows |
| `.sys-btn--start` | Bigger, wider letter-spacing | Start |
| `.link-btn` | Plain text link | Rare actions (Moderator log, Clear all records, Cancel) |

All buttons: min height 50 px (52–58 px for `sys-btn`), uppercase display font, `:focus-visible` outline, pressed state nudges down 1 px, disabled at 40–45% opacity.

### Number card
Iron gradient body with a soft top sheen, 2 px accent border, accent glow, a short accent **stripe** at the top, the number in big white display type with an accent glow, and a small uppercase **code word** underneath (Seal, Ward, Rune, Crest, Sigil, Mark). Six themes set `--accent` / `--accent-2`:

| Class | Accent | Second accent | Code |
| --- | --- | --- | --- |
| `card--reactor` | emerald | brass | Seal |
| `card--shield` | jade | pale steel | Ward |
| `card--storm` | mist | white | Rune |
| `card--gamma` | lime | lime | Crest |
| `card--mystic` | emerald | brass | Sigil |
| `card--shadow` | sage | lilac | Mark |

States: hover (stronger glow), position colours from the "Swap edition: position colours" block at the end of style.css: red `#ff4d5e` (wrong place), green `#3ee07a` (`is-in-place`), yellow `#ffd23f` (`is-selected`, lifts 8 px, scales 1.06, pulses; wins over red/green), `is-in-place` (lime mark), board `is-locked` (dimmed), board `is-solved` (ring and lightning light up).

### Moderator log rows
The play log reuses the leaderboard rows (`.leaderboard-list--big` + `.mod-list`) so it reads as part of the same board. Differences: the number is a plain steel pill sized for 3 to 4 digits, with **no medal colours** (it is an order, not a place); the finish time is pale mist (`--storm`, bold) and the rest of the line stays `--steel-dim`. Its password box is the same component as the delete box, tinted emerald (`.clear-confirm--mod`) because it deletes nothing; red stays for delete.

### Coin and trophy
Pure CSS. The coin is a radial gradient `#fff6cf → #ffd75e → #e09b12 → #9c6400` with a brass glow. Keep icons like this: CSS shapes or inline SVG, never image files or emoji.

### HUD extras
Time bar (pill track, fill scaled with `transform: scaleX`), six "Locked in" pips (lime when on), and the "Live" badge with a pulsing dot.

## 6. Backgrounds and atmosphere

Layered from back to front, all with `pointer-events: none`:

1. `--navy-950` with three soft radial glows (emerald, jade, lime).
2. A faint repeating **stained-glass arch** pattern (SVG data URI) along the top, faded out with a mask.
3. Two slow **smoke** layers (blurred radial gradients, 38 s and 52 s drift).
4. **Particle canvas**: small motes in mist, emerald, brass and steel.

Keep all of these faint. If a background element draws the eye during play, turn it down.

## 7. Motion

### Timing

| Kind | Duration | Easing |
| --- | --- | --- |
| Hover, focus, small state changes | 0.15–0.2 s | default `ease` |
| Screen enter (`screenIn`) | 0.35 s | `ease` |
| Card deal (`deal`) | 0.38 s, staggered 45 ms per card via `--i` | `cubic-bezier(0.2, 0.8, 0.3, 1.2)` (slight overshoot) |
| Score bump, coin pop | 0.5 s | `ease` |
| Timer warning (`warn`) | 1 s loop | `ease-in-out` |
| Ambient (smoke, rings, aura spin) | 20–50 s loops | `ease-in-out` / linear |

### Signature moments

- **Opening:** the logo fades in on black with a soft glow, holds 3 s, then the first system window opens. Tap skips.
- **Warp:** a canvas wormhole tunnel and a white flash swap the sign-in for the game.
- **Puzzle solved:** the mystic ring brightens, lightning flickers, the board does a quick `solved` pulse.
- **Finale ("green aura"):** when time runs out, `finale.webp` rises (`figureRise`) inside a glowing emerald aura (`auraIgnite`, `auraPulse`, `auraSpin`), rune rings spin in, the eyes flash, two shockwaves roll out, embers drift up, and "Time's up" appears. Then the mission report opens on top.

### Rules

- Animate `transform`, `opacity` and `filter` only.
- One big moment at a time. Never play the warp and the finale together.
- Loops must be slow and faint, except the timer warning, which is meant to be noticed.
- No flashing faster than 3 times a second.
- Everything is switched off by the `prefers-reduced-motion` block at the end of `style.css`, and canvas effects check `prefersReducedMotion` before starting. Any new animation must be covered by both.

## 8. Imagery and IP

- Allowed: `logo.webp` ("DECE Doomsday") and `finale.webp`, supplied by the event team, and anything drawn in CSS, SVG or canvas.
- Not allowed: film posters, stills, character likenesses, official logos, the film's fonts, music or sound effects.
- The footer must keep saying this is a fan-made practice game and that the artwork was supplied by the event team.
- Name things with generic or invented words (Seal, Ward, Rune, "mission", "wormhole"). Avoid character names in the UI.

## 9. Adding something new

1. Reuse an existing component and tokens if you can.
2. If it needs a new colour, add a token. If it needs a new animation, give it a camelCase keyframe name, keep it under 0.5 s unless it is a signature moment, and check it under reduced motion.
3. Check it on a 360 px phone and a 1440 px laptop, in a dim room and a bright one.
