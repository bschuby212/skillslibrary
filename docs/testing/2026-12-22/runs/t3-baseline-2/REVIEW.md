# Review: "Delete project" modal (`modal.html`)

Line numbers refer to the **original** file.

## Why it feels slow

| # | Where | Problem | Why it matters |
|---|---|---|---|
| 1 | `open()` / `close()`, lines 41 and 47 | Every open and close is wrapped in `setTimeout(..., 300)`. | Nothing happens for 300 ms after a click or Escape press. That's long enough for people to notice and think the click didn't register, so they click again. This is the biggest cause of "slow". |
| 2 | `.backdrop` line 12, `.modal` line 14, `.modal.closing` line 16 | Durations are 600–800 ms. | UI transitions should take about 150–250 ms. Adding the 300 ms delay, opening takes about 1.1 s and closing about 1.1 s. |
| 3 | lines 12, 14 | `ease-in` is used for **entering** elements. | ease-in starts slowly and ends fast, so the modal seems to hesitate and then slam into place. Entrances should use ease-out: fast at first, then settling. |
| 4 | line 16 | The exit (700 ms) is slower than the entrance (600 ms). | Exits should be faster than entrances. The user has already decided, so the UI should get out of the way. |
| 5 | `.btn` line 9 | `transition: all 400ms` on buttons. | Hover feedback lags behind the pointer. `all` also animates properties that should never animate (e.g. colour changes on focus, layout). |

## Why it feels janky

| # | Where | Problem | Why it matters |
|---|---|---|---|
| 6 | `.modal` / `.modal.open`, lines 14–15 | The animation changes `top`, `width`, `height` and `padding`. | These are layout properties, so each frame triggers layout and paint and the animation stutters. The text also re-wraps every frame while the box grows from 0 wide. Only `transform` and `opacity` should be animated. |
| 7 | line 14 | `transform-origin: top left` with `scale(0)`, plus a `top: -400px` slide. | The dialog grows from a point at its corner while it also drops from off-screen, so two movements fight each other. Scaling from 0 also looks cartoonish. A small scale change (0.97 → 1) from the centre feels natural. |
| 8 | line 16 | The exit uses a back/overshoot curve `cubic-bezier(.68,-0.6,.32,1.6)`. | The dialog bounces *up* and grows before it collapses. A playful wobble on a "permanently delete" dialog is wrong in tone and draws the eye at the wrong moment. |
| 9 | lines 12–13 | `backdrop-filter: blur(0 → 20px)` is animated over a full-screen layer. | Animating a blur is one of the most expensive effects there is, and it drops frames on mid-range and low-end hardware. |
| 10 | line 10 | `.btn:hover { transform: scale(1.1) }` plus an animated large shadow. | A 10% scale is a big jump. Neighbouring buttons in `.actions` overlap. Animating the shadow forces a repaint. Hover should be a subtle colour change. |
| 11 | line 43 | A single `requestAnimationFrame` after switching `display: none` → `block`. | One rAF doesn't reliably flush the style change, so sometimes the transition is skipped and the modal just appears. |
| 12 | line 50 | Cleanup uses a hard-coded 800 ms timer that doesn't match the 700 ms modal exit. | Timers and transitions drift apart, so state resets at the wrong moment. |
| 13 | `open()`/`close()` | No guard against re-entry. | Pressing Escape repeatedly, or opening during the exit, queues overlapping timers. A pending close timer can strip `.open` from a modal the user just reopened, so it disappears or gets stuck half-animated. Escape also runs `close()` when the modal is already closed. |
| 14 | `.modal.open` line 15 | Fixed `height: 210px` with `overflow: hidden`, and a fixed 420 px width / `margin-left: -210px`. | Content gets clipped with larger fonts, zoom or translations. The dialog overflows the screen on phones. |
| 15 | — | No `:active` state on buttons. | Pressing a button gives no feedback, so it feels unresponsive. |

## Interaction and accessibility issues (which also make it feel broken)

| # | Where | Problem | Why it matters |
|---|---|---|---|
| 16 | lines 28–35 | When closed, the modal is only collapsed to 0×0. Its buttons are still in the tab order. | Keyboard users can Tab to an invisible **"Delete project"** button and press Enter, which runs the delete handler. This is a data-loss bug. |
| 17 | `open()` | Focus never moves into the dialog and doesn't return to the opener. There's no focus trap and the page behind isn't inert. | Keyboard and screen-reader users stay on the page behind the dialog. `aria-modal` is also missing. |
| 18 | `open()` | No initial focus. | For a destructive confirm, the safe default is to focus **Cancel**. |
| 19 | line 56 | The backdrop closes the dialog on any `click` that lands on it. | Some clicks that end on the backdrop didn't start there, such as a drag that begins inside the dialog (e.g. selecting text). Dismissing on those surprises the user. |
| 20 | — | No `prefers-reduced-motion` handling. | Users who ask for reduced motion still get large scaling and sliding motion. |
| 21 | — | No `:focus-visible` style on buttons. | Keyboard users can't see where focus is. |
| 22 | — | The page behind still scrolls while the modal is open. | Scrolling behind a modal is disorienting. |

## What the fix does

- Switched to a native `<dialog>` with `showModal()`. This handles centring, the top layer, the focus trap, making the page inert, and returning focus. Closed content is truly hidden and can't be reached with the keyboard (fixes 14, 16, 17).
- Removed all artificial delays. The dialog opens on the same frame as the click (1).
- Entrance: 200 ms ease-out, `opacity` plus `translateY(8px) scale(.97)` → rest. Backdrop fades in over 200 ms. Exit: 140 ms ease-in fade with a slight scale-down, with no overshoot. Only compositor-friendly properties are animated, and there's no animated blur (2–4, 6–9).
- Cleanup waits for the actual animation (`getAnimations().finished`) instead of a timer. A `closing` flag makes close idempotent and lets a reopen cancel an exit that's in progress (11–13).
- Escape goes through the dialog's `cancel` event, which is intercepted so the exit animation still plays. A backdrop click only closes when the press both started and ended on the backdrop (19).
- Cancel gets `autofocus`. `aria-describedby` points at the warning text (18).
- Buttons: 120 ms colour-only hover, `scale(.97)` on `:active`, and a `:focus-visible` outline (5, 10, 15, 21).
- Fluid width `min(420px, 100vw - 32px)` with no fixed height (14). Scroll lock via `body:has(dialog[open])` (22).
- `prefers-reduced-motion`: the dialog only fades, and buttons don't move (20).
