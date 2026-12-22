# Ledgerly pricing page: critique

Problems are listed most serious first. Line numbers refer to the original `index.html`.

## P0: Broken, or blocks users

1. **The billing toggle doesn't change any prices** (`toggleBilling()`, lines 35–37 and 88–91). Clicking "Annual (save 20%)" only moves the highlight. Prices stay at $12 and $29, and the labels still say "per month". This is the main decision on a pricing page. It either misleads people (they think they're seeing annual prices) or makes them distrust the "save 20%" promise.
2. **You can't use the toggle with a keyboard or a screen reader** (lines 35–37). It's a `<div onclick>` with no role, no tab stop and no selected state. Keyboard users can't reach it, and screen readers announce two pieces of plain text.
3. **You can't use the FAQ with a keyboard, and answers can't be closed again** (lines 74–81). The questions are `<div onclick>`, so they aren't focusable and don't announce that they expand. The inline handler only ever sets `display:block`, so an opened answer stays open for good.
4. **The buttons do nothing and say nothing** (lines 46, 52, 58, 85). All four CTAs say "Click here", so out of context (a screen-reader button list, a voice command such as "click Pro") you can't tell which plan each one is for. They're also `<button>`s outside any form, with no link and no handler, so clicking them does nothing.
5. **Focus indicators are removed** (`button { outline: none }`, line 19). Keyboard users can't see where they are on the page. This fails WCAG 2.4.7.
6. **Text contrast is far too low** (lines 17, 18, 23, 26). The feature lists and table (`#a0a0b0`) are about 2.5:1 on white. The "per month" labels and FAQ answers (`#b8b8c6`) are about 1.9:1. WCAG AA needs 4.5:1. The text that carries the product facts is the hardest text on the page to read. White button text on the pink end of the gradient (`#ff4cd2`) is about 2.9:1, which also fails.
7. **The feature lists are 11px** (line 18). Feature lists are what people compare, and 11px light grey is unreadable for many users, especially on high-density mobile screens.

## P1: Significant UX and accessibility problems

8. **The page doesn't work on mobile.** There's no `<meta name="viewport">`, and `.container` has a fixed `width: 1100px` (line 9). Phones render a shrunken desktop page or scroll sideways. The three cards never stack.
9. **The page has no `lang` attribute and no landmarks** (lines 2, 30–86). With no `<html lang>`, screen readers have to guess the pronunciation language. There are no `<header>`, `<main>` or `<footer>` elements, so assistive-tech users can't jump between regions.
10. **Heading levels skip** (lines 33, 43). The page goes from `h1` straight to the plan names as `h3`, and the h2s come after them. That breaks heading navigation.
11. **Emoji get read aloud and add noise** (headings, list items, table cells). Screen readers announce "seedling Free", "high voltage Pro", "check mark button 1 user" and so on, on every line. A ✅ prefix on every feature adds no information. In the table, ✅ and "—" give no spoken meaning such as "Included" or "Not included".
12. **The comparison table isn't marked up as a data table** (lines 62–72). It has no `<caption>`, no `<thead>` and no `scope`, and the row labels are `<td>` instead of `<th scope="row">`. Screen readers can't link a cell to its plan and feature. The table text is also centred, small (13px) and low contrast.
13. **The comparison table leaves out a feature** (lines 57 and 62–72). The Team card lists "Shared client list", but the table has no row for it, so the table and cards disagree.
14. **The plan cards are hard to compare by eye** (lines 41–60). The buttons sit at different heights because the lists are different lengths, and centred list text has no common left edge to scan. The cards are all styled the same, so nothing guides people towards the plan most freelancers will want.
15. **Gradient-clipped text is fragile** (lines 11, 16). `background-clip: text` with `color: transparent` turns invisible in Windows High Contrast / forced-colours mode, and in any browser without `-webkit-background-clip` support. The prices, the most important numbers on the page, are the ones at risk.

## P2: Polish, content and robustness

16. **The copy is vague** (lines 33–34, 84). "Supercharge your bookkeeping with the power of Ledgerly 🚀" doesn't say what the product does or who it's for. Heavy emoji use makes a finance product feel less trustworthy, and trust matters when you're asking for bank access.
17. **Price labels are unclear.** "per seat / month" and "forever" are small grey afterthoughts. Team's per-seat pricing needs to be easy to see, because it changes the real cost a lot.
18. **The page loads an external font** (line 6). Pulling Inter from Google Fonts means the file isn't really self-contained, adds a third-party request (and a privacy concern), and can flash unstyled text. A system font stack looks nearly the same and costs nothing.
19. **Centred body text everywhere** (`body { text-align: center }`, line 8). This works for the hero, but it makes lists, the table and the FAQ harder to read.
20. **The visuals are loud.** The pink-purple gradients and heavy purple shadows on every card compete with the content. A calmer palette with one accent colour suits a bookkeeping product better and makes the CTAs stand out.
21. **No meta description, and a generic final CTA.** The final band offers no reassurance at the point of decision. The FAQ facts (prorated switching, 30-day refund) are exactly what would reduce risk there.

## Assumptions made in the fix

- **Annual prices are calculated from "save 20%"**: Pro $12 → $9.60/month and Team $29 → $23.20/seat/month, billed annually. The original page states the 20% discount but never shows annual prices. Please check these figures before publishing. They're defined in one place (`data-monthly` / `data-annual` attributes).
- **The CTAs now link to placeholder URLs** (`/signup?plan=…`), because the original buttons had no destination.
- **No "Most popular" badge was added**, since that would be a new factual claim. Pro gets visual emphasis only, with no claim attached.
