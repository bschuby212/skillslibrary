/**
 * Refreshes GitHub statistics for every GitHub-sourced skill using the REST API.
 * Repository-level numbers (stars, forks, issues) plus activity scoped to the
 * skill's own folder. Run on demand; nothing schedules this.
 *
 *   GITHUB_TOKEN=... npm run refresh:stats     # token optional, raises rate limit
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import { skillMetaSchema, type RepoStats } from "../src/lib/types";

const token = process.env.GITHUB_TOKEN;
const headers: Record<string, string> = { Accept: "application/vnd.github+json", "User-Agent": "quiver-skills-library" };
if (token) headers.Authorization = `Bearer ${token}`;

async function gh(url: string) {
  const res = await fetch(`https://api.github.com${url}`, { headers });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
  return res;
}

/** Count items in a paginated list by reading the last page number. */
async function countPages(url: string): Promise<number> {
  const res = await gh(`${url}${url.includes("?") ? "&" : "?"}per_page=1`);
  const last = res.headers.get("link")?.match(/[?&]page=(\d+)>; rel="last"/)?.[1];
  if (last) return Number(last);
  return ((await res.json()) as unknown[]).length;
}

async function main() {
  const root = path.join(process.cwd(), "skills");
  const today = new Date().toISOString().slice(0, 10);
  const dirs = (await fs.readdir(root, { withFileTypes: true })).filter((d) => d.isDirectory());
  const repoCache = new Map<string, Partial<RepoStats>>();

  for (const dir of dirs) {
    const file = path.join(root, dir.name, "skill.json");
    const meta = skillMetaSchema.parse(JSON.parse(await fs.readFile(file, "utf8")));
    const repo = meta.source.repo;
    if (meta.source.type !== "github" || !repo) continue;

    try {
      if (!repoCache.has(repo)) {
        const info = (await (await gh(`/repos/${repo}`)).json()) as Record<string, unknown>;
        repoCache.set(repo, {
          stars: info.stargazers_count as number,
          forks: info.forks_count as number,
          // open_issues_count includes PRs; subtract open PRs for a true issue count.
          openIssues: (info.open_issues_count as number) - (await countPages(`/repos/${repo}/pulls?state=open`)),
          archived: info.archived as boolean,
          repoCreatedAt: String(info.created_at).slice(0, 10),
          repoUpdatedAt: String(info.pushed_at).slice(0, 10),
          repoContributors: await countPages(`/repos/${repo}/contributors?anon=1`),
        });
      }
      const p = meta.source.path ? `&path=${encodeURIComponent(meta.source.path)}` : "";
      const latest = ((await (await gh(`/repos/${repo}/commits?per_page=1${p}`)).json()) as Array<{ sha: string; commit: { committer: { date: string } } }>)[0];

      const stats: RepoStats = {
        ...meta.repo,
        ...repoCache.get(repo),
        method: "github-api",
        fetchedAt: today,
        ...(latest ? { skillUpdatedAt: latest.commit.committer.date.slice(0, 10), commit: latest.sha.slice(0, 7) } : {}),
        skillCommits: await countPages(`/repos/${repo}/commits?${p.slice(1)}`),
      };
      if (stats.archived && !meta.flags.includes("outdated")) meta.flags.push("outdated");
      await fs.writeFile(file, `${JSON.stringify({ ...meta, repo: stats }, null, 2)}\n`);
      console.log(`ok    ${dir.name}: ${stats.stars}★, skill updated ${stats.skillUpdatedAt}`);
    } catch (err) {
      console.log(`fail  ${dir.name}: ${(err as Error).message}`);
    }
  }
}

main();
