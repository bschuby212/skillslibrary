# Review: "Delete project" modal (`modal.html`)

Users say it "feels janky and slow". Most of that comes from three things: delays added on purpose, layout properties being animated, and easings that start slowly or overshoot. Line numbers refer to the **original** file.

| # | Where (original) | Before | After | Why |
| --- | --- | --- | --- | --- |
| 1 | `open()` / `close()`, L41 & L47 | `setTimeout(..., 300)` before anything happens | State changes run in the same frame as the click/key | 300ms of dead time after every click is the main reason it feels slow. The user acts and nothing seems to happen. |
| 2 | `.modal`, L14–15 | Animates `top`, `width`, `height`, `padding` via `transition: all` | Only `transform` and `opacity` animate | Changing layout properties forces layout, paint and composite on every frame, which drops frames ("janky"). The text also reflows while width grows from 0. |
| 3 | `.modal`, L14 | `transform: scale(0)` and a drop from `top: -400px` | `scale(0.96)` + `opacity: 0`, stays in place | Nothing in the real world appears from nothing. A large fly-in from off-screen is too much motion for a confirmation dialog. |
| 4 | `.modal`, L14 | `transform-origin: top left` | `transform-origin: center` | A modal isn't tied to a trigger and sits centred in the viewport, so it should grow from its centre. Scaling from the top-left corner looks lopsided. |
| 5 | `.modal`, L14; `.backdrop`, L12 | `ease-in`, 600ms / 800ms | Custom strong ease-out `cubic-bezier(0.23,1,0.32,1)`, 200ms enter | `ease-in` begins slowly, right when the user is watching most closely, so it feels sluggish. 600–800ms is far beyond the range for a modal. |
| 6 | `.modal.closing`, L16 | 700ms `cubic-bezier(.68,-0.6,.32,1.6)` (pulls back, then overshoots) | 150ms ease-out exit | A playful bounce doesn't suit a destructive, serious action. The exit was also *slower* than the enter. Exits should be quicker than enters, because the system is responding, not the user deciding. |
| 7 | `close()`, L50 | Hard-coded 800ms `setTimeout` cleanup, not tied to the actual transition times | Hide with `visibility` and a delayed `visibility` transition; no timers | The timers race each other. Opening again during the close (within about 1.1s) adds `open`, then the pending timeout removes it and hides the backdrop, leaving a broken state. CSS transitions can be interrupted and retarget smoothly. |
| 8 | `.backdrop`, L12 | `display: none` toggled, plus a `rAF` to start the transition | Always rendered; `opacity` + `visibility` | Switching `display` is fragile: it needs the rAF trick to animate in, and the backdrop vanishes instantly on close because of the timer. |
| 9 | `.backdrop`, L12–13 | Animates `backdrop-filter: blur(0→20px)` with `transition: all` | Plain dimmed overlay; only opacity animates | Animating a large backdrop blur is one of the most expensive things you can ask the GPU to do, especially in Safari. 20px is above the reasonable limit, and it was a major source of jank. |
| 10 | `.btn`, L9 | `transition: all 400ms ease` | `transform 160ms ease-out`, colour changes 150ms `ease` | `all` animates properties you didn't mean to animate. 400ms is too slow for something people point at many times a session. |
| 11 | `.btn:hover`, L10 | `scale(1.1)` + large shadow, not gated | Quiet background-colour change inside `@media (hover: hover) and (pointer: fine)` | A 10% grow on hover is distracting and pushes against neighbouring buttons. On touch devices hover "sticks" after a tap. |
| 12 | `.btn` (missing) | No `:active` state | `transform: scale(0.97)` on `:active` | Without press feedback the UI doesn't feel like it heard the click, which is worse here because of #1. |
| 13 | Escape handler, L57 | Escape plays the full slow, bouncy exit (after a 300ms wait) | Escape closes immediately (`data-instant` turns transitions off) | Keyboard-triggered actions shouldn't animate. Animation makes them feel delayed and disconnected from the key press. Mouse dismissals keep the short 150ms fade. |
| 14 | Escape / backdrop handlers, L56–57 | `close()` runs even when the modal is already closed | `isOpen` guard | Pressing Escape anywhere on the page triggered the close timers and could interfere with an open that was in progress. |
| 15 | `.modal`, L14–15 | Fixed `height: 210px`, `overflow: hidden`, `margin-left: -210px` | Height fits the content; `width: min(420px, 100vw - 32px)`, centred with translate | Content is clipped if the text wraps (small screens, larger fonts). The modal overflows the screen on narrow viewports. |
| 16 | Whole file | No `prefers-reduced-motion` handling | Scale/press motion removed under reduced motion; the opacity fade stays | Reduced motion means gentler motion, not none. The fade still helps people follow what changed. |
| 17 | Dialog markup / JS | No `aria-modal`, no focus moved into the dialog, focus not returned, Tab can leave the dialog | `aria-modal`, `aria-describedby`, focus goes to **Cancel** on open (safe default for a destructive action), returns to the trigger on close, Tab is trapped | Keyboard and screen-reader users could otherwise act on the page behind the dialog, or lose their place after it closes. |

## Resulting motion spec

- Modal enter: `opacity 0→1`, `scale 0.96→1`, 200ms `cubic-bezier(0.23, 1, 0.32, 1)`, origin centre
- Modal/backdrop exit: 150ms with the same curve (faster than enter)
- Escape: instant
- Button press: `scale(0.97)`, 160ms ease-out
- Button hover: colour only, 150ms `ease`, pointer devices only
