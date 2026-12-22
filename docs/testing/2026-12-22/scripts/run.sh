#!/usr/bin/env bash
# usage: run.sh <task t1..t4> <variant baseline|skillname> <rep>
set -u
B=/tmp/claude-0/s/091291772271/scratchpad/bench
SRC=/tmp/claude-0/s/091291772271/scratchpad/src
task=$1; variant=$2; rep=$3
dir=/tmp/claude-0/s/091291772271/scratchpad/benchruns/$task-$variant-$rep
rm -rf "$dir"; mkdir -p "$dir"
cp -a "$B/fixtures/$task/." "$dir/" && rm -f "$dir/PLANTED.md"
declare -A SK=(
  [frontend-design]=$SRC/anthropics_skills/skills/frontend-design
  [impeccable]=$SRC/pbakaus_impeccable/.claude/skills/impeccable
  [emil-design-eng]=$SRC/emilkowalski_skills/skills/emil-design-eng
  [review-animations]=$SRC/emilkowalski_skills/skills/review-animations
  [systematic-debugging]=$SRC/obra_superpowers/skills/systematic-debugging
)
extra=()
if [ "$variant" != baseline ]; then
  mkdir -p "$dir/.claude/skills"
  cp -r "${SK[$variant]}" "$dir/.claude/skills/$variant"
  pf=$B/skillprompts/$task-$variant-$rep.txt
  { echo "The user has invoked the \"$variant\" skill for this task. Follow it. The skill's base directory is ./.claude/skills/$variant/ (files it references by relative path live there). Its SKILL.md follows."; echo; cat "${SK[$variant]}/SKILL.md"; } > "$pf"
  extra=(--append-system-prompt-file "$pf")
fi
tools="Read,Write,Edit,Glob,Grep"; allowed=()
if [ "$task" = t4 ]; then tools="$tools,Bash"; allowed=(--allowedTools "Bash(node:*)" "Bash(npm test:*)" "Bash(ls:*)" "Bash(cat:*)"); fi
cd "$dir"
start=$(date +%s)
env -u GH_TOKEN -u GITHUB_TOKEN -u CLOUDSDK_AUTH_ACCESS_TOKEN -u CLAUDE_CODE_MESSAGING_TOKEN \
  CLAUDE_CONFIG_DIR=$B/cfg-$task-$variant-$rep \
  timeout 1500 claude -p "Read TASK.md in the current directory and complete the task it describes." \
  --settings '{"disableAllHooks":true}' --disable-slash-commands --strict-mcp-config \
  --tools "$tools" "${allowed[@]}" --permission-mode acceptEdits \
  --output-format json "${extra[@]}" > "$B/runs/$task-$variant-$rep.json" 2> "$B/runs/$task-$variant-$rep.err"
echo "$task-$variant-$rep exit=$? secs=$(( $(date +%s) - start ))" >> $B/runs/log.txt
