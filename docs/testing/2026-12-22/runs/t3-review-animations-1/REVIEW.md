# Motion review — `modal.html` ("Delete project" confirmation)

Line numbers below point to the **original** file. Values come from the review-animations standards (`--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, modals 200–500ms, button press 100–160ms).

## Part 1 — Findings

| Before | After | Why |
| --- | --- | --- |
| `setTimeout(..., 300)` before opening (L41–44) | Open on the same frame as the click | 300ms of dead time before anything moves. This is the main reason it "feels slow": the click seems to be ignored. |
| `setTimeout(..., 300)` before closing (L47–51) | Close right away | Same dead time on every dismissal. Cancel and Delete feel unresponsive. |
| `.modal { transition: all 600ms ease-in }` (L14) | `transition: opacity 200ms var(--ease-out), transform 200ms var(--ease-out)` | `ease-in` starts slowly at the moment the user is watching most. `all` animates whatever happens to change. 600ms is too long for a small confirm. |
| Modal animates `top`, `width`, `height`, `padding` (L14–15) and uses `margin-left` positioning | Fixed layout, centred with `translate(-50%, -50%)`. Only `transform` and `opacity` animate. | Layout properties re-run layout and paint on every frame, so it drops frames (the "jank"). Growing `width`/`height` from 0 also makes the text reflow and wrap again while it animates. |
| `transform: scale(0)` (L14, L16) | `scale(0.96)` + `opacity: 0` | When something grows from nothing, it looks like it came from nowhere. A small scale plus a fade is enough. |
| `transform-origin: top left` (L14) | `transform-origin: center` | A modal sits in the centre of the viewport, so it should scale from the centre. Top-left makes it look like it swings in from the corner. |
| Modal flies in from `top: -400px` (L14–15) | No vertical travel | Dropping 400px down the screen combined with a scale is far too much motion for a confirm dialog that people see often. |
| `.modal.closing { transition: all 700ms cubic-bezier(.68,-0.6,.32,1.6) }` (L16) | `opacity 150ms var(--ease-out), transform 150ms var(--ease-out)` | An overshooting back-ease on a destructive confirmation doesn't fit the tone, and the bounce reads as playful. 700ms means the exit is slower than the entrance, which is backwards: dismissal is a system response and should snap. |
| Enter 600ms / exit 700ms (L14, L16) | Enter 200ms / exit 150ms | Timing is the wrong way round. Exit should be the faster of the two. |
| `.backdrop { transition: all 800ms ease-in }` (L12) | `opacity 200ms var(--ease-out)` in, `150ms` out | 800ms with `ease-in` makes the dim lag far behind the modal. With `all`, any property change is unbounded. |
| `backdrop-filter: blur(0px → 20px)` animated (L12–13) | Removed. The backdrop is a plain `rgba` dim whose opacity animates. | Animating a full-screen 20px backdrop blur is among the most expensive things you can ask a compositor to do, especially in Safari. It's a likely source of dropped frames. |
| `display: none` → `display: block` + one rAF, then add class (L42–43) | `visibility` + `opacity` with a delayed `visibility` transition | Toggling `display` is fragile: one rAF doesn't reliably commit the start state, so the entrance sometimes skips. |
| Closing waits on a hard-coded `setTimeout(800)` (L50) while the transition lasts 700ms | No timers. `visibility` hides the dialog when the opacity transition finishes. | Timers drift out of sync with the CSS. Reopening during the 800ms window also gets its `open` class removed by the old timeout, which leaves a stuck or broken state. The fixed version can be interrupted: reopening mid-close just retargets the transition. |
| Escape runs the same 300ms delay plus 700ms animation (L57) | Escape closes instantly (`.no-motion`) | Actions started from the keyboard shouldn't animate. Someone pressing Escape wants it gone now. |
| `.btn { transition: all 400ms ease }` (L9) | `transform 160ms var(--ease-out), background-color 150ms ease, border-color 150ms ease` | `all` is unbounded and 400ms is slow for a button. Press feedback should take 100–160ms. |
| `.btn:hover { transform: scale(1.1); box-shadow: … }` (L10), not gated | Hover changes colour only, gated behind `@media (hover: hover) and (pointer: fine)` | Scaling by 1.1 on hover is a big, high-frequency movement that makes the buttons in the dialog grow into each other. Touch devices also fire it as a sticky hover on tap. Animating `box-shadow` repaints. |
| No `:active` feedback | `.btn:active { transform: scale(0.97) }` | Pressing a button should give immediate, subtle feedback. |
| No `prefers-reduced-motion` handling | Reduced-motion users get the fade only, without the scale or press transforms | Movement should be removed for people who ask for less of it, but the opacity fade still helps them understand the change, so it stays. |

## Part 2 — Verdict

**1. Feel-breaking regressions**
- The artificial 300ms `setTimeout` on both open and close (L41, L47) is the biggest cause of "slow". Combined with 600–800ms `ease-in` transitions, the dialog took close to a second to appear.
- `ease-in` on both the modal and the backdrop (L12, L14), and `scale(0)` from the top-left corner (L14), make it feel sluggish and look like it came from nowhere.
- Escape got the full slow animation (L57).

**2. Missed simplifications**
- The 400px drop from off-screen, the backdrop blur ramp, the overshoot exit, and the 1.1 hover scale all had to go. A confirm dialog needs a short fade and a slight scale, nothing more.

**3. Performance**
- The modal animated `top`/`width`/`height`/`padding` (L14–15), and the backdrop animated a 20px `backdrop-filter` (L12–13). These are the "janky" part. Now only `transform` and `opacity` animate.

**4. Interruptibility & timing**
- JS timers (L41, L47, L50) controlled the animation's lifecycle and raced each other. Reopening during a close broke the state. It is now driven by CSS transitions, so it can be interrupted and retargeted.
- Exit was slower than enter (700 vs 600ms). Enter is now 200ms and exit 150ms.

**5. Origin, physicality & cohesion**
- `transform-origin: top left` on a centred modal (L14) is now `center`.
- The bouncy back-ease (L16) clashed with a destructive, serious action. Now both directions use a crisp `ease-out`.

**6. Accessibility**
- Reduced-motion support has been added, and hover is gated to fine pointers.
- These fixes go beyond motion but are part of the interaction. When closed, the dialog used to be only `width: 0; overflow: hidden`, so its buttons could still be reached with Tab. It is now `visibility: hidden`. While open, the page behind is `inert`, focus moves to **Cancel** (the safe default), and focus returns to the trigger on close. `aria-modal` and `aria-describedby` have been added. Double-clicking Delete can no longer fire the action twice.

**Decision on the original: Block.** It had feel-breaking easing, `scale(0)`, layout-property animation with an easy GPU fix, animation on a keyboard dismissal, and artificial delays. The edited `modal.html` fixes all of these.
