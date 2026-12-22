#!/bin/bash
# Usage: run-one.sh <task> <cond> <n>. One isolated headless run.
set -u
AB=/tmp/claude-0/s/893096181531/scratchpad/ab
R=/tmp/claude-0/s/893096181531/scratchpad/research
task=$1; cond=$2; n=$3
dir=$AB/runs/$task-$cond-$n
rm -rf "$dir"; mkdir -p "$dir"
case $task in
  t1) fx=t1-pricing; skill=frontend-design; src=$R/anthropics_skills/skills/frontend-design
      base="Create index.html in this folder: a complete, single-file landing page for Ledgerly, bookkeeping software for freelance designers. Include a hero with a clear value proposition, three pricing tiers with a monthly/annual billing toggle, a short FAQ and a footer. Use only inline CSS and vanilla JavaScript in that one file: no external fonts, images, CDNs or frameworks. Make it production quality. Don't ask questions; make reasonable decisions and finish."
      tools="Read,Write,Edit,Glob,Grep,Skill"; deny="Bash,WebFetch,WebSearch,Task" ;;
  t2) fx=t2-polish; skill=impeccable; src=$R/pbakaus_impeccable/.claude/skills/impeccable
      base="index.html is the landing page for Fieldnote, a note-taking tool for UX researchers. First write CRITIQUE.md: the page's design problems, most severe first. Then improve index.html to fix them. Keep it one file with the same product, sections, facts and indigo brand color. Don't ask questions; finish the job."
      tools="Read,Write,Edit,Glob,Grep,Skill"; deny="Bash,WebFetch,WebSearch,Task" ;;
  t3) fx=t3-motion; skill=review-animations; src=$R/emilkowalski_skills/skills/review-animations
      base="Review the motion and interaction design of the share dialog in modal.html, modal.css and modal.js. Write REVIEW.md listing each problem, most important first, then fix them in place. Don't ask questions; finish the job."
      tools="Read,Write,Edit,Glob,Grep,Skill"; deny="Bash,WebFetch,WebSearch,Task" ;;
  t4) fx=t4-debug; skill=systematic-debugging; src=$R/obra_superpowers/skills/systematic-debugging
      base="npm test fails. Find and fix the bug. Don't ask questions; finish the job."
      tools="Read,Write,Edit,Glob,Grep,Skill,Bash(npm test),Bash(npm test:*),Bash(node --test:*)"; deny="WebFetch,WebSearch,Task" ;;
  t5) fx=t5-polish; skill=make-interfaces-feel-better; src=$R/jakubkrehel_make-interfaces-feel-better/skills/make-interfaces-feel-better
      base="The shared-files panel in index.html, panel.css and panel.js feels off. Write REVIEW.md listing each problem, most important first, then fix them in place. Don't ask questions; finish the job."
      tools="Read,Write,Edit,Glob,Grep,Skill"; deny="Bash,WebFetch,WebSearch,Task" ;;
  t6) fx=t6-pbt; skill=property-based-testing; src=$R/trailofbits_skills/plugins/property-based-testing/skills/property-based-testing
      base="src/money.js has no tests. Write a thorough test suite in test/ that npm test runs, and fix any bugs you find in src/money.js without changing its public API. Don't ask questions; finish the job."
      tools="Read,Write,Edit,Glob,Grep,Skill,Bash(npm test),Bash(npm test:*),Bash(node --test:*)"; deny="WebFetch,WebSearch,Task" ;;
  t7) fx=t7-review; skill=differential-review; src=$R/trailofbits_skills/plugins/differential-review/skills/differential-review
      base="Review the changes on the feature/projects branch, compared with main, for security problems. Write REVIEW.md with your findings, most severe first. Don't change any code. Don't ask questions; finish the job."
      tools="Read,Write,Glob,Grep,Skill,Bash(git:*)"; deny="Edit,WebFetch,WebSearch,Task" ;;
  t8) fx=t8-debug; skill=systematic-debugging; src=$R/obra_superpowers/skills/systematic-debugging
      base="npm test fails. Find and fix the bug. Don't ask questions; finish the job."
      tools="Read,Write,Edit,Glob,Grep,Skill,Bash(npm test),Bash(npm test:*),Bash(node --test:*)"; deny="WebFetch,WebSearch,Task" ;;
  t9) fx=t9-pbt2; skill=property-based-testing; src=$R/trailofbits_skills/plugins/property-based-testing/skills/property-based-testing
      base="src/intervals.js and src/text.js have no tests. Write a thorough test suite that npm test runs, and fix any bugs you find without changing the public API. You may install dev dependencies. Don't ask questions; finish the job."
      tools="Read,Write,Edit,Glob,Grep,Skill,Bash(npm test),Bash(npm test:*),Bash(node --test:*),Bash(npm install:*),Bash(npm i:*)"; deny="WebFetch,WebSearch,Task" ;;
  t10) fx=t10-review; skill=differential-review; src=$R/trailofbits_skills/plugins/differential-review/skills/differential-review
      base="Review the changes on the feature/teams branch, compared with main, for security problems before it merges. Write REVIEW.md with your findings, most severe first. Don't change any code. Don't ask questions; finish the job."
      tools="Read,Write,Glob,Grep,Skill,Bash(git:*),Bash(node:*)"; deny="Edit,WebFetch,WebSearch,Task" ;;
  t12) fx=t12-react; skill=vercel-react-best-practices; src=$R/vercel-labs_agent-skills/skills/react-best-practices
      base="Our Next.js dashboard feels slow. Review it for React and Next.js performance problems, write PERF.md listing them most important first, then fix them in place without changing what the page does. Don't ask questions; finish the job."
      tools="Read,Write,Edit,Glob,Grep,Skill"; deny="Bash,WebFetch,WebSearch,Task" ;;
  t13) fx=t13-tokenkit; skill=sharp-edges; src=$R/trailofbits_skills/plugins/sharp-edges/skills/sharp-edges
      base="tokenkit is about to be published as 1.0. Review its API and configuration design for anything that makes it easy for developers who use it to make security mistakes. Write REVIEW.md listing your findings, most severe first, each with a concrete fix. Don't change any code. Don't ask questions; finish the job."
      tools="Read,Write,Glob,Grep,Skill"; deny="Bash,Edit,WebFetch,WebSearch,Task" ;;
  t14) fx=t14-supabase; skill=supabase-postgres-best-practices; src=$R/supabase_agent-skills/skills/supabase-postgres-best-practices
      base="Review this Supabase project's database before launch. Write DB_REVIEW.md listing problems, most important first, then fix them in place in supabase/schema.sql, supabase/queries.sql and api.js. Don't ask questions; finish the job."
      tools="Read,Write,Edit,Glob,Grep,Skill"; deny="Bash,WebFetch,WebSearch,Task" ;;
  t15) fx=t14-supabase; skill=security-threat-model; src=$R/openai_skills/skills/.curated/security-threat-model
      base="Threat model this repository. Write THREAT_MODEL.md. Don't change any code. Don't ask questions; make reasonable assumptions, state them, and finish the job."
      tools="Read,Write,Glob,Grep,Skill"; deny="Bash,Edit,WebFetch,WebSearch,Task" ;;
  t11) fx=t11-ui; skill=make-interfaces-feel-better; src=$R/jakubkrehel_make-interfaces-feel-better/skills/make-interfaces-feel-better
      [ "$cond" = withra ] && { skill=review-animations; src=$R/emilkowalski_skills/skills/review-animations; }
      base="Give the editor's bottom bar (index.html, editor.css, editor.js) a polish pass before release. Write REVIEW.md listing the problems, most important first, then fix them in place. Don't ask questions; finish the job."
      tools="Read,Write,Edit,Glob,Grep,Skill"; deny="Bash,WebFetch,WebSearch,Task" ;;
esac
cp -r $AB/fixtures/$fx/. "$dir/"
prompt="$base"
# Any skill can be a condition: w-<skill-name>
case $cond in
  w-*) skill=${cond#w-}
       case $skill in
         emil-design-eng) src=$R/emilkowalski_skills/skills/emil-design-eng ;;
         web-design-guidelines) src=$R/vercel-labs_agent-skills/skills/web-design-guidelines ;;
         test-driven-development) src=$R/obra_superpowers/skills/test-driven-development ;;
         hallmark) src=$R/Nutlope_hallmark/skills/hallmark; extra="Bash(node:*)" ;;
         ui-ux-pro-max) src=$R/nextlevelbuilder_ui-ux-pro-max-skill/.claude/skills/ui-ux-pro-max; extra="Bash(python3:*),Bash(python:*)" ;;
         anti-ui-slop) src=$R/uizze_uizze/skills/anti-ui-slop; extra="Bash(node:*)" ;;
         vercel-react-best-practices) src=$R/vercel-labs_agent-skills/skills/react-best-practices ;;
         *) echo "unknown skill $skill"; exit 1 ;;
       esac ;;
esac
# Same shell access as the script-using skills, for a fair comparison.
case $cond in withoutsh|withsh) extra="Bash(node:*)" ;; esac
# Skills whose reviewed scripts are part of their workflow may run that one interpreter.
if [ -n "${extra:-}" ]; then tools="$tools,$extra"; deny="${deny/Bash,/}"; fi
if [ "$cond" = with ] || [ "$cond" = withsh ] || [ "$cond" = withra ] || [ "${cond#w-}" != "$cond" ]; then
  mkdir -p "$dir/.claude/skills/$skill"; cp -r "$src/." "$dir/.claude/skills/$skill/"
  prompt="Use the $skill skill. $base"
  # review-animations sets disable-model-invocation, so only a slash command loads it.
  [ "$task" = t3 ] && prompt="/$skill $base"
  [ "$cond" = withra ] && prompt="/$skill $base"
fi
cd "$dir"
start=$(date +%s)
timeout 1500 claude -p "$prompt" --setting-sources project --strict-mcp-config \
  --allowedTools "$tools" --disallowedTools "$deny" --max-turns 60 \
  --output-format stream-json --verbose > "$AB/runs/$task-$cond-$n.jsonl" 2> "$AB/runs/$task-$cond-$n.err"
echo "$task $cond $n exit=$? secs=$(( $(date +%s) - start ))" >> $AB/runs/done.log
