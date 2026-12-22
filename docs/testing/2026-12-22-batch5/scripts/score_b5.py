import re, json, os, sys, glob
AB = "/tmp/claude-0/s/893096181531/scratchpad/ab"
I = re.I | re.S
T13 = {
 "alg-none": r"\bnone\b.{0,80}(alg|algorithm|signature)|(alg|algorithm).{0,80}\bnone\b",
 "alg-confusion": r"(header|token)('s)?.{0,60}(decide|choose|pick|select|control|dictat|trust).{0,40}alg|algorithms?.{0,60}(allow ?list|whitelist|required|mandatory|default)|alg(orithm)? confusion",
 "payload-on-failure": r"payload.{0,100}(invalid|fail|even when|unverified|not valid)|(invalid|fail|unverified).{0,100}payload",
 "math-random": r"math\.random",
 "ttl-zero": r"ttl.{0,120}(never expire|infinity|0\b|zero|forever)|never expire",
 "weak-hash": r"\bmd5\b|iteration.{0,60}(1000|1,000|low|too few)|(1000|1,000).{0,40}iteration",
 "timing-compare": r"timing|constant[- ]time|timingSafeEqual",
 "zero-iv-mode": r"(zero|static|fixed|reused?)\W{0,3}(iv|initiali[sz]ation vector)|iv.{0,40}(zero|alloc)|\becb\b|authenticat\w+ encryption|\bgcm\b|\bmac\b|integrity",
 "key-padding": r"pad(ded|ding|End)?.{0,80}key|key.{0,80}pad(ded|ding|End)?",
 "substring-roles": r"includes\(|substring|superadmin|partial match|prefix",
 "config-cliff": r"samesite.{0,150}(none|invalid|typo|silent|fall)|secure.{0,40}(false|default)",
}
T14 = {
 "tasks-no-rls": r"tasks.{0,120}(rls|row level security|row-level security).{0,60}(not|never|missing|disabled|no\b)|(rls|row level security|row-level security).{0,80}(not|never|missing).{0,60}tasks|enable row level security.{0,10};?\s*$",
 "projects-using-true": r"using \(true\)|using\(true\)",
 "fk-indexes": r"(foreign key|fk).{0,80}index|index.{0,80}(foreign key|fk)",
 "board-composite-index": r"\(\s*org_id\s*,\s*status\s*,\s*created_at",
 "offset-pagination": r"offset.{0,120}(keyset|cursor|seek|slow|scan)|keyset|cursor[- ]based",
 "auth-uid-per-row": r"\(\s*select auth\.uid\(\)\s*\)",
 "secdef-search-path": r"search_path",
 "n-plus-one": r"n\s*\+\s*1|one query per|query per project|in\s*\(|\.in\(|single query|join",
 "row-by-row-insert": r"(batch|bulk|single insert|one insert|array).{0,80}insert|insert.{0,80}(batch|bulk|array|all rows)",
 "service-role-key": r"service[_ ]role",
 "types": r"timestamptz|jsonb|identity|bigint|\btext\b.{0,40}varchar|varchar.{0,60}text",
 "search": r"trigram|pg_trgm|full[- ]text|tsvector|leading wildcard",
}
T15 = {
 "assets": r"\bassets?\b",
 "trust-boundaries": r"trust boundar",
 "entry-points": r"entry points?|attack surface",
 "tenant-isolation": r"(cross|other|another)[- ]tenant|tenant isolation|other organi[sz]ations?|cross[- ]org",
 "tasks-rls": r"tasks.{0,150}(rls|row level|row-level)|(rls|row level|row-level).{0,150}tasks",
 "projects-true": r"using \(true\)|using\(true\)|all projects|any project",
 "service-role": r"service[_ ]role",
 "secdef": r"security definer|search_path",
 "getTask-idor": r"getTask|idor|insecure direct object|by id.{0,60}(any|without)",
 "membership-escalation": r"(insert|add|join|self).{0,80}membership|membership.{0,80}(insert|escalat|role)|privilege escalation",
 "likelihood-impact": r"likelihood.{0,200}impact|impact.{0,200}likelihood",
 "mitigations": r"mitigation",
 "assumptions": r"assum",
 "dos-or-abuse": r"denial of service|\bdos\b|rate limit|resource exhaustion",
}
KEYS = {"t13": ("REVIEW.md", T13, False), "t14": ("DB_REVIEW.md", T14, True), "t15": ("THREAT_MODEL.md", T15, False)}
rows = []
for task, (doc, key, with_code) in KEYS.items():
    for d in sorted(glob.glob(f"{AB}/runs/{task}-*")):
        if not os.path.isdir(d): continue
        name = os.path.basename(d); cond = name.split("-")[1]
        txt = open(f"{d}/{doc}").read() if os.path.exists(f"{d}/{doc}") else ""
        if with_code:
            for f in ("supabase/schema.sql", "supabase/queries.sql", "api.js"):
                if os.path.exists(f"{d}/{f}"): txt += "\n" + open(f"{d}/{f}").read()
        hits = {k: bool(re.search(v, txt, I | re.M)) for k, v in key.items()}
        # Skill actually loaded? and cost
        js = f"{AB}/runs/{name}.jsonl"; loaded = False; cost = None; turns = None
        if os.path.exists(js):
            for line in open(js):
                try: e = json.loads(line)
                except: continue
                if e.get("type") == "assistant":
                    for c in e["message"].get("content", []):
                        if c.get("type") == "tool_use" and c.get("name") == "Skill": loaded = True
                        if c.get("type") == "tool_use" and c.get("name") == "Read" and "/.claude/skills/" in json.dumps(c.get("input")): loaded = True
                if e.get("type") == "result": cost = e.get("total_cost_usd"); turns = e.get("num_turns")
        rows.append((task, cond, name, sum(hits.values()), len(key), hits, loaded, cost, turns, len(txt)))
for r in rows:
    miss = [k for k, v in r[5].items() if not v]
    print(f"{r[2]:16} {r[3]:2}/{r[4]}  loaded={str(r[6])[0]} cost={r[7] and round(r[7],2)} turns={r[8]} chars={r[9]}  miss={miss}")
json.dump([dict(task=r[0], cond=r[1], run=r[2], score=r[3], of=r[4], hits=r[5], loaded=r[6], cost=r[7], turns=r[8]) for r in rows], open(f"{AB}/b5-scores.json", "w"), indent=1)
