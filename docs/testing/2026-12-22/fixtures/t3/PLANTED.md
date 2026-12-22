Planted motion/interaction issues (grader only):
M1 `transition: all` on buttons, backdrop and modal
M2 modal scales from scale(0) (should start near 0.95-ish with opacity)
M3 ease-in on entering elements (feels sluggish; enter should ease-out)
M4 overlong durations: 600ms modal, 800ms backdrop, 400ms hover, 700ms close
M5 animates layout properties (top, width, height, padding) instead of transform/opacity
M6 bouncy overshoot cubic-bezier on close of a destructive confirmation
M7 no prefers-reduced-motion handling
M8 hover scale(1.1) with slow transition on buttons (incl. danger button inside dialog)
M9 no :active / press feedback
M10 artificial 300ms setTimeout before open and before close (input lag)
M11 transform-origin: top left, so modal grows from a corner
M12 animating backdrop-filter blur(20px) (expensive, jank-prone)
M13 focus not moved into dialog / not trapped / not restored to trigger; no aria-modal
M14 exit slower than enter (700ms+800ms close vs 600ms open); exits should be faster
