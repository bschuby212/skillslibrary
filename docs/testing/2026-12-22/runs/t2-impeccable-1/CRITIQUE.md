⚠️ DEGRADED: single-context (no shell or sub-agent tool in this session, so the `impeccable` launcher, `detect` scan and browser screenshots could not run; this is a source-only review)

# Ledgerly pricing page: critique

**Target:** `index.html` · **Mode:** Persuade (the visitor picks a plan and signs up)

## Design specificity verdict

**Interchangeable.** A purple-to-pink gradient hero, gradient text, rocket and sparkle emoji, "Supercharge your… with the power of…" and three identical soft-shadow cards: you could swap in any SaaS name and nothing would change. Nothing on the page suggests bookkeeping, accuracy or calm, which is what a freelancer handing over their bank data wants to feel. Bookkeeping already has a strong visual language of its own (ruled ledger paper, right-aligned figures, the double rule under a total), and the page uses none of it.

## Design health score

| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | Visibility of system status | 1 | Billing toggle changes its highlight but never the prices (F1); FAQ items give no open/closed cue (F7) |
| 2 | Match system / real world | 2 | Hype copy and emoji, not how a bookkeeper talks (F12, F13) |
| 3 | User control and freedom | 1 | FAQ answers can be opened but never closed (F7) |
| 4 | Consistency and standards | 2 | Clickable `div`s instead of controls; every CTA says the same thing (F3, F6, F7) |
| 5 | Error prevention | 2 | "Annual (save 20%)" says one thing while the prices say another, so people can commit to the wrong amount (F1) |
| 6 | Recognition rather than recall | 2 | No recommended plan; the same headline appears for each plan with no "who is this for" (F9) |
| 7 | Flexibility and efficiency | n/a | Single-decision marketing page |
| 8 | Aesthetic and minimalist design | 1 | Gradients everywhere, emoji, centred everything, and the content people need (features, answers) is the faintest text on the page (F2, F10, F11) |
| 9 | Error recovery | n/a | No error states on this surface |
| 10 | Help and documentation | 2 | FAQ exists but is hidden behind broken toggles; no reassurance next to the buttons (F7, F14) |
| **Total** | | **13/32** | **Poor (41%)** |

## Prioritised problems

Severity: **P0** blocks the task · **P1** causes real difficulty or exclusion · **P2** friction · **P3** polish.

### P0: blocks choosing or paying

**F1 · The billing toggle doesn't change any prices.**
*Where:* hero `.toggle` and `toggleBilling()`.
*Why:* The control says "Annual (save 20%)", but clicking it only moves the white pill. $12 and $29 never change, so a visitor can't see what annual billing costs. Worse, the page appears to promise a discount it never shows. On a pricing page this is the main interaction, and it does nothing.

**F2 · Most of the text a buyer actually reads fails contrast.**
*Where:* `.card ul` (#a0a0b0 at **11px**, about 2.4:1), `.muted` "per month" / "forever" (#b8b8c6, about 1.9:1), the whole comparison `table` (#a0a0b0 at 13px), `.faq-a` answers (#b8b8c6).
*Why:* Feature lists, billing units, the comparison table and the FAQ answers are what the visitor is comparing, and they're all well below the WCAG AA 4.5:1 minimum. The 11px feature text is also too small to read comfortably for anyone. "per seat / month" is the most important detail on the Team card, and it's nearly invisible.

### P1: excludes people or causes confusion

**F3 · Keyboard and screen-reader users can't use the billing toggle.**
*Where:* `.toggle` is a `div` with `onclick`.
*Why:* It can't receive focus, has no role, and doesn't announce its state. Keyboard-only and assistive-tech users can't switch periods at all.

**F4 · Focus is invisible on every button.**
*Where:* `button { outline: none; }` with no replacement.
*Why:* Keyboard users can't tell which plan they're about to choose (WCAG 2.4.7).

**F5 · The layout is fixed at 1100px with no viewport meta tag.**
*Where:* `.container { width: 1100px }`, `<head>`.
*Why:* On a phone the page renders zoomed out at desktop width and forces horizontal scrolling. The three cards never stack and the table can't scroll on its own. Many freelancers compare tools on their phone.

**F6 · Every call to action says "Click here".**
*Where:* all four `<button>`s.
*Why:* The label doesn't say what happens or which plan you're getting. Screen-reader link and button lists end up as four identical "Click here" items. The buttons also aren't wired to anything: they're `<button>`s with no form or handler, when navigation calls for links.

**F7 · The FAQ is a set of clickable divs that only open.**
*Where:* `.faq-q` with an inline `onclick` that sets `display:block`.
*Why:* Answers can't be closed again. The questions aren't focusable, there's no `aria-expanded`, and nothing visible suggests they expand. Native `<details>`/`<summary>` gives you all of this for free.

**F8 · The comparison table has no structure for assistive tech.**
*Where:* `<table>`: no `<thead>`, no `scope`, row labels are `<td>`, no caption. ✅ and — are the only content in cells.
*Why:* Screen readers can't link a cell to its plan and feature, so "check mark" and "dash" are read with no context. With no responsive wrapper, the table also overflows on small screens.

**F9 · Nothing helps you choose.**
*Where:* `.cards`, three equal cards.
*Why:* No plan is highlighted and nothing says who each plan is for. The visitor has to diff six-item lists in faint 11px type. Pro is clearly the plan for the typical solo freelancer, and the layout should say so.

### P2: friction and weak craft

**F10 · Gradient text on the headline and prices.**
*Where:* `.hero h1`, `.price` (`background-clip:text; color:transparent`).
*Why:* White-to-pink on a purple-to-pink gradient has poor, uneven contrast. It disappears in forced-colours / high-contrast mode, and it's the most generic SaaS trope available. Prices are facts and should read as plainly as possible.

**F11 · Everything is centred.**
*Where:* `body { text-align:center }`.
*Why:* Centred feature lists, table cells and FAQ questions break the left edge people scan down, which makes comparing items slower.

**F12 · Emoji used as icons and decoration.**
*Where:* the ✨ and 🚀 in the hero, 🌱⚡🚀 plan names, ✅ bullets, 🎉 in the closing CTA.
*Why:* They render differently on every OS, get read aloud ("rocket", "white heavy check mark") before each feature, and undercut trust on a finance product.

**F13 · Hype copy.**
*Where:* hero subtitle "Supercharge your bookkeeping with the power of Ledgerly 🚀".
*Why:* It says nothing about the offer. A pricing page subtitle should help people decide: start free, upgrade when you need to.

**F14 · Reassurance is buried in the FAQ.**
*Where:* the refund and read-only bank access answers only appear inside collapsed FAQ items.
*Why:* Letting a bookkeeping app see your bank is the riskiest step, and the page says nothing reassuring at the point of decision.

**F15 · The closing CTA is ambiguous.**
*Where:* `.final` with a single "Click here".
*Why:* It doesn't say which plan it starts, so the page ends weakly with no clear action.

**F16 · Heading levels are out of order and there are no landmarks.**
*Where:* plan names are `h3` with no `h2` above them; no `<main>`, `<header>` or `<footer>`; no `lang` attribute; generic `<title>`.
*Why:* Screen-reader navigation by heading or landmark doesn't work, and missing `lang` can make screen readers use the wrong pronunciation.

### P3: polish

**F17** No brand presence at all: no wordmark, no way back to the product, no log-in link.
**F18** Coloured zero-offset glow shadows (`0 10px 40px rgba(106,92,255,.25)`) on every card read as decoration, not depth.
**F19** Inter 800 at every size gives no typographic voice. Prices don't use tabular figures, so digits don't line up.
**F20** No hover states on buttons, and no `prefers-reduced-motion` handling.

## What changed in `index.html`

- **New visual direction: the ledger sheet.** Warm paper background, ink-navy text, and one ledger-green accent. Newsreader for headings, Public Sans for body text, tabular numerals throughout. The three plans now sit as columns on one ruled sheet instead of three floating cards, and each price sits on an accounting double rule, like a ledger total. (F9, F10, F12, F18, F19)
- **The billing control works (F1, F3).** It's now a real `fieldset` with radio inputs, so it's keyboard operable and announces its state. Choosing Annual updates the Pro and Team prices and the "billed yearly" line, adds `&billing=` to the sign-up links, and announces the change through a polite live region. The control stays hidden until the script runs, so without JavaScript it never appears as a dead switch.
  - ⚠️ **Please confirm:** the annual figures ($9.60/mo or $115.20/yr for Pro; $23.20/seat/mo or $278.40/seat/yr for Team) are 20% off the listed monthly prices, worked out by me. The original page didn't state them. Check them against billing before shipping.
- **Contrast fixed (F2).** All body and secondary text is at least 4.5:1 (secondary ink #4d5663 is about 7:1). Features are 15px instead of 11px.
- **Focus and states (F4, F20).** There's a visible focus ring on everything, plus hover states. The only motion is short ease-out transitions, and they're switched off under `prefers-reduced-motion`.
- **Responsive (F5).** Added the viewport meta tag and a fluid max-width container. Plans stack below 56rem, and the table scrolls inside a labelled, focusable region.
- **CTAs (F6, F15).** "Start for free", "Start with Pro" and "Start with Team" are links with a plan parameter. The closing band offers Free and Pro side by side.
- **FAQ (F7).** Native `<details>`/`<summary>`: keyboard accessible, closes again, with a plus/cross indicator.
- **Table (F8).** `<thead>`, `scope="col"` and `scope="row"`, a visually hidden caption, "Included" / "Not included" text for screen readers, and the Pro column tinted to match its plan column.
- **Choosing (F9).** Pro is raised and labelled "Recommended". Each plan has a one-line "who it's for".
- **Copy and trust (F13, F14).** New hero subtitle. The refund and read-only bank access facts from the FAQ are repeated under the plans.
- **Structure (F16, F17).** `lang="en"`, a skip link, `header`/`main`/`footer`, correct heading order, a descriptive title and meta description, and a wordmark with a log-in link.

**Product facts are unchanged:** plan names, $0 / $12 / $29, every feature line, the comparison table values and all four FAQ answers are word for word as before. New copy is limited to the hero subtitle, the per-plan "who it's for" lines, button labels, the "Recommended" tag and the closing line. Please review it for tone. The `/signup?plan=…` and `/login` URLs are placeholders for the real routes.

## Run notes

- The launcher (`impeccable context`), `impeccable detect` and screenshots weren't run because this session had no shell tool. The review was done from the source only, and the rendered page has **not** been checked in a browser.
- No snapshot was saved to `.impeccable/critique/`, for the same reason.
- Questions skipped: the task asked for the fixes to be applied directly.
