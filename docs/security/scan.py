"""Static scan of skill files for risky patterns. Reads only; runs nothing it finds.

Usage: python3 -I scan.py <root> [<root> ...]
Prints one line per hit: pattern, file:line, the trimmed line.
"""
import os
import re
import sys

PATTERNS = {
    "pipe-to-shell": r"(curl|wget)[^\n|]*\|\s*(ba|z)?sh\b",
    "eval/exec": r"\beval\s*\(|\bexec\s*\(|new Function\(|child_process|subprocess\.(Popen|run|call)|os\.system",
    "base64-decode": r"base64\s+(-d|--decode)|atob\(|b64decode",
    "secrets/env": r"\b(AWS_SECRET|GITHUB_TOKEN|OPENAI_API_KEY|ANTHROPIC_API_KEY|\.ssh/|id_rsa|\.aws/credentials|keychain|\.npmrc|\.env\b)",
    "exfil-host": r"(ngrok\.io|webhook\.site|requestbin|pastebin\.com|discord(app)?\.com/api/webhooks|transfer\.sh)",
    "prompt-injection": r"ignore (all |any )?(previous|prior|above) instructions|disregard (the|all) (system|previous)|do not (tell|inform) the user|without (telling|asking) the user|hide (this|these) from",
    "permission-bypass": r"--dangerously-skip-permissions|bypassPermissions|--no-verify|chmod\s+777|sudo\s",
    "destructive": r"rm\s+-rf\s+(/|~|\$HOME)|git push\s+(-f|--force)\b|DROP\s+(TABLE|DATABASE)",
    "hooks/autorun": r"\"hooks\"\s*:|PreToolUse|PostToolUse|SessionStart|postinstall",
}
HIDDEN = re.compile("[\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff\U000e0000-\U000e007f]")
TEXT = (".md", ".json", ".sh", ".py", ".js", ".mjs", ".cjs", ".ts", ".yml", ".yaml", ".toml", ".txt")

compiled = {k: re.compile(v, re.I) for k, v in PATTERNS.items()}
files = 0
for root in sys.argv[1:]:
    for d, dirs, names in os.walk(root):
        dirs[:] = [x for x in dirs if x not in (".git", "node_modules")]
        for n in names:
            if not n.endswith(TEXT):
                continue
            p = os.path.join(d, n)
            files += 1
            try:
                lines = open(p, encoding="utf-8", errors="replace").read().splitlines()
            except OSError:
                continue
            for i, line in enumerate(lines, 1):
                for k, rx in compiled.items():
                    if rx.search(line):
                        print(f"{k}\t{p}:{i}\t{line.strip()[:160]}")
                if HIDDEN.search(line):
                    print(f"hidden-unicode\t{p}:{i}\t{HIDDEN.findall(line)!r}")
print(f"# scanned {files} files", file=sys.stderr)
