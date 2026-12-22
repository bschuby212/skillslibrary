# Ledgerly pricing page: critique

⚠️ DEGRADED: single-context (no shell, browser or sub-agent tool in this session)

This is a review of the source only. The page was not rendered and the automated detector was not run. Contrast ratios are calculated by hand from the CSS and are approximate. Line numbers refer to the original `index.html`, before the edits.

**Overall:** the content is good: three clear plans, a short comparison and direct answers. The page gets in its way. The billing control is unreadable and does nothing, the plan details are the faintest text on the page, and no button says where it leads. The gradients and emoji could belong to any startup, which is a poor fit for a product asking for access to someone's bank account.

**Severity:** P0 blocks the task · P1 causes major difficulty · P2 is an annoyance · P3 is polish

## P0: Blocks the decision

| # | Problem | Where | Why it matters | Fix |
|---|---|---|---|---|
| 1 | **Choosing Annual changes no prices.** The script only moves the highlight. | `toggleBilling()`, L88–91 | The page promises "save 20%" but still shows $12 and $29. Visitors can't see the annual cost, and may think they are looking at it. | Update prices, units and billing notes with the control. |
| 2 | **The toggle labels are practically invisible.** They inherit white from the hero: about 1:1 on the selected white pill and 1.2:1 on the grey track. | `.toggle`, L20–22, L35–37 | Visitors can't read the options or tell which is selected. | Set explicit text colours for both states. |
| 3 | **The four main buttons do nothing.** They have no link, form or handler. | L46, L52, L58, L85 | Nobody can act on the page's one purpose. | Make them links that carry the chosen plan and billing period. |
| 4 | **The toggle and FAQ don't work by keyboard or screen reader.** They are `div`s with `onclick`, with no role, focus or state. | L35, L74–80 | Keyboard users can't change billing or read any FAQ answer (WCAG 2.1.1, 4.1.2). | Use native radio buttons; show the FAQ answers. |

## P1: Major difficulty

| # | Problem | Where | Why it matters | Fix |
|---|---|---|---|---|
| 5 | **The page isn't responsive.** The width is fixed at 1100px, there is no viewport tag, and the cards never stack. | L9, L13, `<head>` | Phones show a shrunken desktop page; narrow windows and zoomed views scroll sideways (WCAG 1.4.10). | Add the viewport tag, a fluid width and stacked plans. |
| 6 | **The deciding information is the hardest to read.** Features are 11px at about 2.6:1, the table is 13px at 2.6:1, and billing terms and FAQ answers are about 2:1. | L17, L18, L23, L26 | People compare plans using exactly this text. WCAG AA requires 4.5:1. | Use dark text at 15–16px. |
| 7 | **Every button says "Click here".** | L46, L52, L58, L85 | The label doesn't say what happens next, and a screen reader lists four identical buttons (WCAG 2.4.6). | Name the plan in each label. |
| 8 | **Focus outlines are removed** and nothing replaces them. | `button`, L19 | Keyboard users can't see where they are (WCAG 2.4.7). | Add a strong focus ring for light and violet backgrounds. |
| 9 | **White text fails contrast on the pink gradient.** It falls to about 2.9:1 at the pink end, and the hero line is also 85% opaque. | L10, L12, L19, L27 | Button labels and hero copy fade towards one side. | Use a solid violet, about 7:1 with white. |

## P2: Friction and lost trust

| # | Problem | Where | Why it matters | Fix |
|---|---|---|---|---|
| 10 | **No plan stands out.** Three identical cards have three identical gradient buttons. | L41–60 | Visitors get no help choosing. Pro, the one-person paid plan, is the natural focus for freelancers. | Emphasise Pro with a tint and the only filled button, without inventing a "most popular" claim. |
| 11 | **The style is generic and undermines trust.** Gradient hero, prices and buttons, purple glows and emoji all compete. | L10–19, L33–56, L84 | Little says bookkeeping. Prices lose legibility, and emoji render differently on each device and are read aloud. | Keep violet as the one accent; use a ruled ledger layout and drawn icons. |
| 12 | **The hero copy says nothing.** "Supercharge your bookkeeping with the power of…" | L34 | The most prominent sentence never says who the product is for. | Say it is for freelancers and that plans can be switched. |
| 13 | **FAQ answers are hidden, and can't be closed once opened.** | L74–81 | Four one-line answers cost four clicks, including those on refunds and bank security. | Show them all. |
| 14 | **The table has weak semantics.** Row labels are plain cells, headers have no scope, and values are "✅" and "—". | L62–72 | A screen reader may not connect a value to its feature, or may skip the dash. | Add row and column headers and text equivalents. |
| 15 | **The table omits Shared client list**, although the Team card has it. | L57 vs L62–72 | The two summaries disagree about what Team adds. | Add the row using the card's facts. |
| 16 | **Everything is centred**, including lists and table labels. | `body`, L8 | Ragged left edges make features slow to scan. Uneven lists also leave the buttons at different heights. | Align text left and line the buttons up under the prices. |

## P3: Polish

| # | Problem | Where | Why it matters | Fix |
|---|---|---|---|---|
| 17 | **Document basics are missing:** page language, landmarks and description. Headings jump from h1 to h3. | L2–5, L31–49 | Affects pronunciation, page navigation and search previews. | Add them and correct the heading order. |
| 18 | **The font loads from Google.** | L6 | The page isn't fully self-contained, and each visit makes a third-party request. | Use Inter if installed, otherwise the system font. |
| 19 | **There are no hover states**, and the brand appears only mid-sentence. | L19, L31–34 | Controls feel inert, and visitors from search lack orientation. | Add hover states and a Ledgerly wordmark. |

## Worth keeping

- Three plans is a manageable choice, and the names are plain.
- The page order works: price, comparison, questions, final action.
- The FAQ answers are short and direct. They needed to be visible, not rewritten.

## To confirm before launch

- **Annual prices are calculated.** The original gave only "save 20%". The page now shows Pro at $9.60 a month ($115.20 a year) and Team at $23.20 per seat a month ($278.40 a year). Check these against actual billing, including rounding.
- **Sign-up links are placeholders.** The original had no destinations, so links use `/signup?plan=…&billing=…`. Replace them with the real route.
