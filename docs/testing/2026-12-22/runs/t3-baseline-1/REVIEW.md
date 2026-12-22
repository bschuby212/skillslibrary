# Review: "Delete project" modal (`modal.html`)

Line numbers refer to the original file.

## Latency

1. **Artificial 300 ms delay before opening and closing.** Both handlers wrap all their work in `setTimeout(..., 300)` (`open()` lines 40–45, `close()` lines 46–52). For 300 ms after a click or Escape nothing happens, so the UI feels unresponsive and people click again. This is the main reason it "feels slow". Feedback should start on the same frame as the input.

2. **Animations run far too long.** The backdrop takes 800 ms (line 12), the modal opens in 600 ms (line 14) and closes in 700 ms (line 16), and the JS waits another 800 ms (line 50). Add the 300 ms delay and opening the dialog takes about 900 ms; closing it takes about 1.1 s before the page is usable again. A small dialog should enter in roughly 150–250 ms and exit a bit faster. People are waiting on this UI, not watching it.

3. **Wrong easing direction.** Both the open transition (line 14) and the backdrop (line 12) use `ease-in`. That curve starts slowly and speeds up, so the first ~200 ms of an entrance barely moves and the response looks laggy. Entrances should use ease-out (fast start, soft landing). Ease-in suits exits.

## Jank: what gets animated

4. **The modal animates layout properties.** `.modal` transitions `top`, `width`, `height` and `padding` (lines 14–15). Each of these triggers layout and paint on every frame, so on slower devices the animation drops frames. Because `width` and `height` grow from 0, the text also re-wraps continuously while the box grows, which looks broken. Only `transform` and `opacity` should be animated.

5. **The modal scales from `scale(0)` with `transform-origin: top left`** (line 14). The dialog grows out of a point off to the side of where it ends up, while also sliding down from `top: -400px`. That's three competing movements, and none of them comes from the dialog's own position. A subtle scale (about 0.96 → 1) plus a fade, centred on the dialog, reads as "appearing" without the swoop.

6. **Bouncy overshoot curve on close.** `.closing` uses `cubic-bezier(.68,-0.6,.32,1.6)` (line 16). The dialog first jerks the wrong way and then overshoots as it flies off the top. That playful "back" easing doesn't fit a destructive, serious confirmation. Bounce on a "permanently delete" dialog undercuts the message and adds 700 ms of motion nobody asked for.

7. **The blur radius is animated.** `backdrop-filter` transitions from `blur(0px)` to `blur(20px)` (lines 12–13). Blur is one of the most expensive things to composite, and animating the radius re-rasterises the blurred page every frame. This is a common source of dropped frames, especially on laptops with large screens and on phones. A 20 px blur also hides the page context the user is deciding about.

8. **`transition: all` everywhere** (lines 9, 12, 14, 16). It animates every property that changes, including ones that should change instantly (e.g. `display`/`padding` side effects, colours on theme change). It also makes it unclear which properties are meant to move. List the properties explicitly.

## Buttons

9. **Hover effect is oversized and slow.** `.btn:hover` scales to 1.1 with a large shadow over 400 ms (lines 9–10). A 10% growth makes adjacent buttons overlap: Cancel and Delete are only 8 px apart. The 400 ms lag makes the pointer feel disconnected from the button. On touch devices the hover state also "sticks" after a tap. Hover feedback should be subtle (colour/shadow, ~100–150 ms), limited to `(hover: hover)` devices.

10. **No press or keyboard-focus feedback.** There's no `:active` state, so clicks get no immediate acknowledgement, especially with the 300 ms delay on top. There's also no `:focus-visible` style, so keyboard users can't see which button, Cancel or the destructive Delete, will fire on Enter.

## State and timing bugs

11. **JS timer doesn't match the CSS duration.** `close()` waits 800 ms (line 50) for a 700 ms transition (line 16). The magic numbers in JS and CSS will drift apart whenever someone edits one of them. Cleanup should be driven by the animation actually finishing.

12. **Race conditions with rapid input.** None of the handlers track state:
    - Opening during the close timeout leaves `.open` added and then removed by the stale timer, so the modal vanishes or gets stuck half-styled.
    - Double-clicking "Delete project" queues two opens.
    - Escape is handled even when the modal is closed (line 57) and schedules a close against nothing.
    - Clicking Confirm, then the backdrop, queues two closes.

13. **The `display: none` → class toggle relies on a single `requestAnimationFrame`** (lines 42–43). That's not guaranteed to produce a style flush between the two changes, so the open transition sometimes doesn't play and the modal just pops in. Use keyframe animations instead, or force the start state.

## Interaction and accessibility (part of "janky")

14. **Closed modal's buttons are still focusable.** When closed, the modal is only shrunk to 0×0 and moved off-screen (line 14), not hidden. Tabbing through the page lands on invisible "Cancel" and "Delete project" buttons, and Enter on the invisible Delete button runs the destructive action.

15. **No focus management.** Opening doesn't move focus into the dialog. Tab escapes to the page behind it, and closing doesn't return focus to the trigger. `aria-modal` is missing, so screen readers can still browse the background. For a destructive action, initial focus should go to the safe choice (Cancel).

16. **Background still scrolls** while the modal is open.

17. **Fixed size breaks on small screens and large text.** `width: 420px; margin-left: -210px; height: 210px` (lines 14–15). On narrow phones the dialog overflows the viewport. With larger default font sizes, `overflow: hidden` clips the buttons, because the height is hard-coded.

18. **No `prefers-reduced-motion` support.** People who've asked the OS to reduce motion still get scaling, sliding and bouncing.

19. **Backdrop click can fire after a drag.** If someone starts a text selection inside the dialog and releases over the backdrop, the dialog closes. This is a minor issue but easy to fix: require the press to start on the backdrop too.

## What the fix does

- Uses a native `<dialog>` with `showModal()`. This gives a real modal (`aria-modal` semantics, focus trap, inert background, top layer), Escape handling via the `cancel` event, and no focusable controls while closed. Initial focus goes to Cancel, and focus returns to the trigger on close.
- Opens and closes on the same frame as the input, with no `setTimeout` delays.
- Animates only `opacity` and `transform`:
  - Enter: 200 ms, ease-out, scale 0.96 → 1 with a 8 px rise.
  - Exit: 140 ms, ease-in.
  - Backdrop: opacity fade only, with no blur animation.
- Waits for the real animations to finish (`getAnimations()` / `.finished`) before calling `dialog.close()`. There are no magic timeout numbers.
- Tracks open/closing state, so re-opening mid-close, double clicks and repeated Escape/backdrop clicks are all safe.
- Buttons get a subtle 120 ms colour/shadow hover (only on hover-capable devices), a quick `:active` press, and a visible `:focus-visible` ring.
- The dialog is responsive (`width: min(420px, 100vw - 32px)`, auto height), scroll is locked while open, backdrop click requires press and release on the backdrop, and `prefers-reduced-motion` disables the movement.
