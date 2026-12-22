# Ledgerly pricing page: critique

Problems are ordered by impact, starting with the most severe. Each one says where it is and why it matters.

## P0: Broken or blocking

1. **The billing toggle doesn't change anything.** (Hero, `.toggle` + `toggleBilling()`)
   Clicking "Annual (save 20%)" only moves the highlight. The prices stay at the monthly figures. The page promises a discount and then doesn't show it, which damages trust on a page whose headline says "transparent".

2. **The billing toggle can't be used with a keyboard or screen reader.** (Hero, `<div class="toggle" onclick>`)
   It's built from `div`s with a click handler. It has no focusability, no role and no selected state (`aria-pressed`/`aria-checked`). Keyboard and assistive-technology users can't pick annual billing, and they can't even tell which option is active.

3. **FAQ answers can't be reached with a keyboard, and they can't be closed.** (FAQ, `.faq-q` divs with inline `onclick`)
   The questions are non-focusable `div`s, so keyboard users can never open an answer. Screen readers aren't told the questions expand. Once an answer is open, it stays open.

4. **Text contrast fails WCAG AA across the page.**
   - Feature lists: `#a0a0b0` on white is about 2.5:1, at **11px**.
   - Comparison table: `#a0a0b0` at 13px, about 2.5:1.
   - `.muted` ("forever", "per month") and FAQ answers: `#b8b8c6`, about 1.9:1.
   - Hero subtitle: white at 85% opacity over the pink end of the gradient, about 2.5–3:1.

   The most important content on the page (what you get, the billing period, the FAQ answers) is the hardest to read. The minimum for body text is 4.5:1.

5. **Focus indicators are removed.** (`button { outline: none }`)
   Keyboard users can't see which CTA has focus. This fails WCAG 2.4.7.

6. **The page isn't responsive.** (`<head>` has no viewport meta; `.container { width: 1100px }`; `.cards` is a fixed flex row)
   On phones and narrow windows the page scrolls sideways and the three cards squash together. A lot of freelancers will be comparing plans on their phone.

## P1: Conversion and clarity

7. **Every CTA says "Click here".** (All four `<button>`s)
   The label doesn't say what happens or which plan you're choosing. Screen-reader users who list the buttons hear "Click here" four times. The buttons also aren't links and go nowhere, so even the hint of navigation is missing.

8. **Prices and the headline are gradient-clipped text.** (`.hero h1`, `.price`)
   With `color: transparent` + `background-clip:text`, the text vanishes if clipping isn't supported, in forced-colours/high-contrast mode, or when text is selected. Contrast can't be guaranteed along the gradient either. These are the two most important pieces of text on the page.

9. **The plans aren't differentiated, and the hierarchy is weak.** (`.cards`)
   All three cards look the same, the plan names are small (22px), and the features are tiny. Nothing helps a visitor pick a plan. (I haven't added a "Most popular" badge, because that's a business claim. Ledgerly should decide whether to highlight a plan.)

10. **The cards and the table don't match.** ("Shared client list" is in the Team card but missing from the Compare table)
    An incomplete comparison table makes people wonder what else has been left out.

11. **Team pricing per seat is easy to miss.** (Team card)
    "$29" sits in the same big gradient style as the per-user prices, and "per seat / month" is in the low-contrast muted style. Teams could misread the total cost.

## P2: Semantics and accessibility polish

12. **The page has no landmarks or document language.** (`<html>` has no `lang`; there's no `header`/`main`/`footer`)
    Screen readers may mispronounce the content, and their users can't jump between regions.

13. **The heading structure is broken.** (Cards use `h3` straight after the `h1`, with no `h2` above them)
    Heading navigation skips a level, and the plans aren't grouped under a heading.

14. **The comparison table has no semantics.** (`<table>`)
    It has no `<caption>`, `<thead>` or `scope`. Row labels are `<td>`, not `<th>`. "—" and "✅" are read as "em dash" and "check mark button" (or not read at all) instead of "Not included" and "Included". The table also has no horizontal-scroll fallback on small screens.

15. **Emoji are used as content and decoration.** (Headings, list bullets, CTAs)
    Screen readers announce "seedling Free", "high voltage Pro", and "check mark button" before every feature. It's noisy and makes the page feel less trustworthy for a finance product.

16. **Everything is centre-aligned.** (`body { text-align:center }`)
    Centred feature lists, table cells and FAQ answers are hard to scan, especially lists, where the eye has to find a new starting point on every line.

## P3: Copy, performance, consistency

17. **The hero copy is generic.** ("Supercharge your bookkeeping with the power of Ledgerly 🚀")
    It's buzzwordy filler that clashes with the "simple, transparent" promise. The subtitle should tell people what they're choosing between.

18. **The page loads an external, render-blocking font.** (Google Fonts `<link>`)
    The page isn't fully self-contained, it flashes or shifts while the font loads, and it sends visitor IPs to a third party. A system font stack looks just as clean.

19. **The final CTA section has no context.** (`.final`)
    It's just "Ready to get started? 🎉" and another "Click here", with no reassurance (for example, that the Free plan is free forever and there's a 30-day refund on paid plans).

20. **There's no `prefers-reduced-motion` or forced-colours consideration, and the shadows are heavy.**
    These are minor polish items. The heavy purple shadows make the cards look blurry on low-DPI screens.
