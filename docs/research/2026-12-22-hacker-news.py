import json, sys
TODAY = "2026-12-22"
U = lambda i: f"https://news.ycombinator.com/item?id={i}"
def c(i, author, date, sentiment, summary, title=None):
    return {"title": title or f"Hacker News comment by {author}", "url": U(i), "platform": "hacker-news", "sentiment": sentiment, "summary": summary, "byAuthor": False, "date": date}
SP = "Superpowers"
DATA = {
 "brainstorming": {
  "community": [
   c(47624894, "tao_oat", "2026-04-03", "positive", "Calls the brainstorming skill great for fleshing out a rough idea, and says its subagent review of its own spec caught things they would have missed. Dislikes Superpowers splitting spec and plan into separate steps."),
   c(48508445, "spgorbatiuk", "2026-06-12", "positive", "Recommends /brainstorming in particular: it makes Claude ask thoughtful questions before it gets to a solution."),
   c(48846955, "CharlesW", "2026-07-09", "positive", "With current models the brainstorming skill is \"incredibly helpful\"; the results become thorough specs, plans and ADRs."),
   c(49840282, "s-macke", "2026-09-25", "positive", "Used the brainstorming skill to plan a large video-generation project; having the AI ask the questions made the process much easier."),
   c(49856911, "teliskr", "2026-09-26", "positive", "Feeds 10-30 minutes of requirements into brainstorming, which asks questions to fill the gaps; consistently happy with the results."),
   c(49090482, "troupo", "2026-07-28", "mixed", "Names brainstorming as one of the few prompts that are genuinely useful, while calling most agent skills \"lucky charms\"."),
  ],
  "pros": [{"text": "Several Hacker News users single out its up-front questions as the part of Superpowers that most improves results", "source": {"label": "HN discussion", "url": U(48846955)}}],
 },
 "writing-plans": {
  "community": [
   c(47035495, "Jeremy1026", "2026-02-16", "neutral", "Walkthrough: Claude asked clarifying questions, used writing-plans to produce a plan document, and the user edited it before implementation."),
   c(50719385, "dimator", "2026-12-01", "positive", "Superpowers' checkpoints with clear specs and plans remove much of the flailing, churn and repeated prompting."),
   c(47715804, "vanillameow", "2026-04-10", "mixed", "Burned $50 in a day with Superpowers' plan-and-review workflow: \"burns tokens like crazy\", but with very good results."),
   c(47655974, "prpl", "2026-04-06", "mixed", "Gets close, but over-indexes on testing and doesn't go far enough on design templates, planning, style guides and reviews."),
   c(47663672, "egeozcan", "2026-04-06", "negative", "Even with Superpowers, Opus leaves things dangling after many review rounds; they use a second model to catch the gaps."),
   c(47661215, "StanAngeloff", "2026-04-06", "negative", "Lately has to name a Superpowers skill explicitly before Claude will use it."),
   c(49960854, "kaydub", "2026-10-05", "negative", "Argues current models no longer need skill suites: \"superpowers are dead these days, stop using them\"."),
  ],
  "cons": [{"text": "Hacker News users report the Superpowers plan-and-review loop uses a lot of tokens", "source": {"label": "HN discussion", "url": U(47715804)}}],
 },
 "systematic-debugging": {
  "community": [
   c(48704351, "james_ross", "2026-06-28", "positive", "Used the Superpowers debugging skill on their flakiest Playwright test; it found a race condition, then a dozen similar ones, and the e2e failures stopped."),
  ],
 },
 "test-driven-development": {
  "community": [
   c(47945141, "creesch", "2026-04-29", "positive", "Agents don't follow good practice by default; Superpowers \"makes a world of difference\", and having them follow TDD helps a lot."),
   c(47782107, "mschwarz", "2026-04-15", "positive", "Ran a multi-day agent session executing a large spec with Superpowers' TDD approach plus milestone reviews."),
   c(49609031, "throwatdem12311", "2026-09-08", "negative", "A single CLAUDE.md line asking for TDD works for them; finds skills like Superpowers don't really help."),
  ],
 },
 "requesting-code-review": {
  "community": [
   c(50784696, "NinjaTrance", "2026-12-06", "positive", "Recommends Superpowers for its testing and code review when reviewing C++/CUDA output."),
   c(49852894, "Nursie", "2026-09-26", "negative", "Gets review results as good as or better than colleagues using Superpowers just by asking Claude to review a PR and rank findings by severity."),
  ],
 },
 "impeccable": {
  "community": [
   c(46987538, "mr_mitm", "2026-02-12", "positive", "Found Impeccable very useful for visual design and UI/UX on a personal finance app."),
   c(50381456, "siliconc0w", "2026-11-05", "positive", "Still uses a few skills even as models improve; \"impeccable is great for de-sloping design\"."),
   c(50933685, "atraac", "2026-12-17", "positive", "Removed every other skill and kept only Impeccable; it redesigned a large part of the project and argued well for its changes."),
   c(50397728, "jjcm", "2026-11-06", "mixed", "Compared Impeccable with Flawless and their own Diffui on one prompt: Impeccable steered furthest from AI tells (eyebrows, circle indicators) but used the most tokens (6.5M) and wasn't necessarily the best starting point. The commenter builds a competing skill."),
   c(47739625, "chandureddyvari", "2026-04-12", "mixed", "Uses Impeccable in Codex to make up for weaker UI taste, but says it still doesn't match Claude Code's polish."),
   c(49059235, "mstkllah", "2026-07-26", "mixed", "Impeccable, ui-ux-pro-max and similar skills help with inconsistencies, accessibility and streamlining, but the designs converge unless you are very explicit."),
   c(49533455, "bargainbin", "2026-09-02", "negative", "Impeccable only catches eyebrow chips, not the plain eyebrow labels Claude adds to every section."),
   c(49059109, "aleksiy123", "2026-07-26", "negative", "Asks whether anyone has got Hallmark or Impeccable to work: \"it still pretty much looks like slop\"."),
  ],
  "cons": [{"text": "Hacker News users say designs from it and similar skills still converge on the same look unless you direct them closely", "source": {"label": "HN discussion", "url": U(49059235)}}],
 },
 "hallmark": {
  "community": [
   c(49085262, "opwizardx", "2026-07-28", "mixed", "Hallmark tackles sameness directly by logging past builds and failing a run that repeats recent structures, though its own docs admit the nav-rotation rule is the one most often broken."),
   c(49058918, "loopmonster", "2026-07-26", "negative", "Most screenshots in the README look like typical AI-generated sites; only two stand apart."),
   c(49059109, "aleksiy123", "2026-07-26", "negative", "On the Hallmark launch thread: results \"still pretty much look like slop\"."),
  ],
 },
 "ui-ux-pro-max": {
  "community": [
   c(49059235, "mstkllah", "2026-07-26", "mixed", "ui-ux-pro-max and similar skills help with inconsistencies and accessibility, but the designs converge unless you are very explicit."),
  ],
 },
 "design-taste-frontend": {
  "community": [
   c(49294522, "Wpnx330", "2026-08-14", "positive", "Uses Taste Skill as the preventive half of a two-tool setup (with Impeccable as the detector) on their own sites."),
  ],
 },
 "grilling": {
  "community": [
   c(48012581, "pbowyer", "2026-05-04", "positive", "Calls /grill-me and /grill-with-docs \"excellent\"; working out what's needed is about 5x faster."),
   c(48277956, "HyperL0gi", "2026-05-26", "positive", "grill-me produces a detailed spec that's easier to review than a large PR."),
   c(49060902, "theptip", "2026-07-26", "positive", "Uses grill-me \"with great success\" for lightweight up-front planning."),
   c(49853409, "valzam", "2026-09-26", "positive", "A step change in output quality: 10+ questions on complex features, and Claude then follows every decision."),
   c(49851420, "diegof79", "2026-09-25", "positive", "Now prefers grill-me to plan mode for reviewing and clarifying choices; forked it to use Claude's question tool."),
   c(50499326, "0xbadcafebee", "2026-11-14", "positive", "grill-with-docs is great for deep alignment; long sessions reveal more uncertainty than expected."),
   c(49594642, "matsemann", "2026-09-07", "mixed", "The idea of forcing clarifying questions is good, but finds the public version \"very mumbo-jumbo\"."),
   c(50123445, "AlexErrant", "2026-10-16", "negative", "A manually invoked /grill-me must come first in the prompt, and the rest of the prompt is injected twice, wasting context."),
   c(50992969, "mjmvisser", "2026-12-21", "negative", "The skill is only a few sentences; had Claude write their own rather than install untrusted text."),
  ],
  "pros": [{"text": "Widely praised on Hacker News for turning a vague request into a reviewable spec before any code", "source": {"label": "HN discussion", "url": U(49853409)}}],
 },
 "frontend-design": {
  "community": [
   c(46254183, "simonw", "2025-12-13", "positive", "The frontend-design skill \"seems pretty good\" for getting better HTML and CSS."),
   c(47074167, "sama004", "2026-02-19", "positive", "For Claude Code, the frontend-design skill \"helps a lot\"."),
   c(48507451, "lherron", "2026-06-12", "positive", "Decent design results need Opus plus the frontend-design skill."),
   c(48475829, "ageitgey", "2026-06-10", "mixed", "The skill tries to avoid the default look, but pointing Claude at a real design system's documentation works better."),
   c(49330455, "rafram", "2026-08-17", "negative", "\"Placebo at best\": very short and barely focused on design."),
   c(49651296, "cat-whisperer", "2026-09-10", "negative", "frontend-design and Impeccable \"ship someone else's taste\" and hand you a 95% website that isn't yours."),
  ],
  "cons": [{"text": "Some Hacker News users find it too short to matter", "source": {"label": "HN discussion", "url": U(49330455)}}],
 },
 "skill-creator": {
  "community": [
   c(48048455, "ChairmanLmao", "2026-05-07", "positive", "skill-creator spins up about six subagents with and without the new skill and judges the difference."),
   c(48436793, "threecheese", "2026-06-07", "positive", "Gives skill-creator an outline and refines until the output is right instead of writing skills by hand."),
   c(49598091, "pglevy", "2026-09-07", "positive", "Uses the evaluation method from skill-creator for their team's skill collection."),
  ],
 },
 "agent-browser": {
  "community": [
   c(47210372, "ejholmes", "2026-03-01", "positive", "\"Much better than the Playwright MCP\"; also handles persistent sessions as a CLI."),
   c(49347126, "esafak", "2026-08-18", "positive", "\"agent-browser works fine\" and can use Browser Use as a provider."),
   c(50385555, "mschwarz", "2026-11-05", "positive", "Its skill is good for exploratory testing and finds things they would never have thought to test."),
   c(50504605, "snake_doc", "2026-11-15", "positive", "Lists agent-browser among browser harnesses that are battle-tested in production."),
  ],
 },
 "web-design-guidelines": {
  "community": [
   c(46877112, "bazhand", "2026-02-03", "negative", "Points out this popular skill mostly tells the agent to download its rules from a URL at run time, and calls that pattern \"quite dangerous\"."),
  ],
 },
 "planning-with-files": {
  "community": [
   c(48624230, "dlahoda", "2026-06-22", "neutral", "Loads planning-with-files into every subagent in a parallel-agent setup."),
  ],
 },
 "emil-design-eng": {
  "community": [
   c(48873546, "sixtyj", "2026-07-11", "positive", "\"emilkowalski/skills is good too\" for design work, with specific prompts on top."),
  ],
 },
}
root = sys.argv[1]
total = 0
for slug, add in DATA.items():
    p = f"{root}/skills/{slug}/skill.json"
    d = json.load(open(p))
    e = d["evaluation"]
    have = {x["url"] for x in e["community"]}
    new = [x for x in add.get("community", []) if x["url"] not in have]
    e["community"] += new
    for k in ("pros", "cons"):
        for pt in add.get(k, []):
            if pt["text"] not in {x["text"] for x in e[k]}:
                e[k].append(pt)
    if new:
        e["history"].append({"date": TODAY, "type": e["type"], "recommendation": e["recommendation"], "note": f"Added {len(new)} Hacker News report{'s' if len(new) != 1 else ''}; verdict unchanged."})
        e["evaluatedAt"] = TODAY
    total += len(new)
    json.dump(d, open(p, "w"), indent=2, ensure_ascii=False); open(p, "a").write("\n")
    print(slug, "+", len(new))
print("total", total)
