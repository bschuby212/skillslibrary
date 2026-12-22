# Motion review: `modal.html` ("Delete project" confirmation)

Line numbers point to the **original** `modal.html`. The fixes are now in the file.

## Part 1: Findings

| Before | After | Why |
| --- | --- | --- |
| `setTimeout(..., 300)` around open and close (L41, L47) | Removed. Classes toggle on the click | A 300ms dead wait before anything moves. This is most of the "slow" complaint: the app looks like it ignored the click |
| `.modal` `transition: all 600ms ease-in` (L14) | `opacity, transform 200ms var(--ease-out)` on enter | `ease-in` starts slowly, right when the user is looking. 600ms is too long for a confirm dialog. `all` animates every property that changes |
| `.backdrop` `transition: all 800ms ease-in` (L12) | `opacity 200ms var(--ease-out)` on enter, `150ms` on exit | 800ms of slow-starting dimming. It also ends 200ms after the modal does, so the two drift apart |
| Animating `top`, `width`, `height`, `padding` (L14–16), with `margin-left` hard-coded to -210px | Fixed centring with `left/top: 50%` plus `translate(-50%,-50%)`. Natural height. Only `transform` and `opacity` animate | Layout properties force layout, paint and composite on every frame, which drops frames. Growing `width` from 0 inside `overflow: hidden` also re-wraps the text on every frame, which looks bad |
| `transform: scale(0)` (L14, L16) | `scale(0.96)` + `opacity: 0` | Nothing appears from nothing. `scale(0)` reads as an element coming from nowhere |
| `transform-origin: top left` (L14) | `transform-origin: center` | A modal is centred in the viewport, so it scales from its centre. Top-left makes it fly in from a corner |
| Drops in from `top: -400px` (L14–16) | Scales in place by 4% | Sliding 400px+ down the screen has no spatial reason here. It is just extra distance to watch |
| `.closing` 700ms `cubic-bezier(.68,-0.6,.32,1.6)` (L16) | Exit `150ms var(--ease-out)` | A springy overshoot is the wrong personality for a destructive, irreversible action. Exit also ran *slower* than enter. The system response should snap |
| Cleanup `setTimeout(..., 800)` vs 700ms animation (L50) | `visibility` with a delayed transition. No JS timers | Hard-coded timers drift from the CSS. If you reopen during the exit, the pending timer strips `.open` and leaves the modal broken. CSS transitions retarget from the current state, so they can be interrupted |
| `display: none` → `block` + one rAF (L12, L42–43) | `visibility` + `opacity`, always rendered | Toggling `display` with one rAF doesn't reliably start a transition. Sometimes the backdrop just pops in |
| Animated `backdrop-filter: blur(0→20px)` (L12–13) | Removed. Plain 50% dim | Animating a 20px full-screen blur is about the most expensive effect you can run, and it janks badly on mid-range and Safari devices. The dim already separates the layers |
| Escape closes with the full animation (L57) | Escape closes instantly (`.no-motion`) | Keyboard-initiated actions are never animated |
| `.btn` `transition: all 400ms ease` (L9) | `transform 160ms var(--ease-out)`, colours `150ms ease` | `all` is unbounded, and 400ms hover feedback lags behind the cursor |
| `.btn:hover { transform: scale(1.1); box-shadow }` (L10) | Hover changes colour only, gated behind `(hover: hover) and (pointer: fine)` | A 10% grow on hover is a jumpy layout-shifting effect on an action you see tens of times a day. Ungated, it also fires as a stuck hover on touch taps. On the Delete button it is decoration on a destructive control |
| No press feedback | `.btn:active { transform: scale(0.97) }` | Pressing a button should feel like it responds |
| No `prefers-reduced-motion` | Reduced motion keeps the fade and drops the scale and press transform | Movement has to respect the user's setting. Gentler doesn't have to mean zero |

## Part 2: Verdict on the original

**1. Feel-breaking regressions**
- 300ms artificial delay on open and close (L41, L47), stacked on `ease-in` (L12, L14). On open, the user waits about 300ms for nothing and then about 600–800ms for an animation that starts slowly.
- `scale(0)` from the top-left corner, dropping from off-screen (L14). It comes from nowhere and the wrong place.
- The animated close on Escape (L57) is a keyboard action.

**2. Missed simplifications**
- The off-screen drop, the 20px blur ramp, the overshoot exit and the 1.1× hover grow should all be deleted, not tuned.

**3. Performance**
- `top`/`width`/`height`/`padding` animate through `all` (L14–16), which means layout work on every frame and text reflow.
- Animated full-viewport `backdrop-filter` (L12–13).

**4. Interruptibility & timing**
- JS timers (L41, L47, L50) race the CSS. Reopening mid-close leaves the modal broken, and Confirm can be clicked again during the exit, so `deleted` gets logged more than once.
- Enter and exit timing ran the wrong way (exit 700ms was slower than enter 600ms). Now enter is 200ms and exit 150ms.

**5. Origin, physicality & cohesion**
- `transform-origin: top left` on a centred modal (L14).
- The bouncy overshoot (L16) clashes with a serious "this can't be undone" message.

**6. Accessibility**
- No reduced-motion handling. Hover motion isn't gated to fine pointers (L10).
- These are interaction issues, not motion, but I fixed them alongside: no `aria-modal`, no focus moved into the dialog, no focus trap, no focus return, and the page behind stayed interactive. The fix focuses **Cancel** (the safe default for a destructive confirm), traps Tab inside the dialog, sets `inert` on the page, and returns focus to the trigger on close.

**Decision on the original: Block.** It has `ease-in` and `scale(0)` on UI, animated layout properties with an easy GPU fix, artificial delays, and an animated keyboard action. The revised file fixes every row above while keeping the open button, Cancel, Confirm, backdrop click and Escape working as before.
