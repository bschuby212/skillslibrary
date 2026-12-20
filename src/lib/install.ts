import { AGENT_LABELS, type Agent, type InstallStep } from "./types";

/**
 * Agent IDs and install folders for the `skills` CLI, from its README and
 * docs/agents.md (github.com/vercel-labs/skills, checked 2026-12-20):
 * `npx skills add <repo> --skill <name> -a <agent-id>`.
 */
const SKILLS_CLI: Partial<Record<Agent, { id: string; dir: string }>> = {
  "claude-code": { id: "claude-code", dir: ".claude/skills/" },
  cursor: { id: "cursor", dir: ".agents/skills/" },
  codex: { id: "codex", dir: ".agents/skills/" },
  "gemini-cli": { id: "gemini-cli", dir: ".agents/skills/" },
  copilot: { id: "github-copilot", dir: ".agents/skills/" },
};

const AGENT_ORDER: Agent[] = ["claude-code", "cursor", "codex", "gemini-cli", "copilot"];

export type InstallTab = { label: string; command: string; hint: string };

function hintFor(command: string, fallback: string): string {
  return command.trim().startsWith("/") ? "Run inside Claude Code." : fallback;
}

/**
 * One tab per supported agent. A recorded agent-specific command (a Claude
 * Code or Codex plugin) wins; otherwise the recorded `skills` CLI command is
 * targeted at that agent with `-a`. Other recorded steps keep their labels.
 */
export function installTabs(steps: InstallStep[], agents: Agent[]): InstallTab[] {
  const cli = steps.find((s) => /^npx skills add\s/.test(s.command.trim()) && !/\s(-a|--agent)\s/.test(s.command));
  const tabs: InstallTab[] = [];
  const used = new Set<InstallStep>();

  for (const agent of AGENT_ORDER) {
    if (!agents.includes(agent)) continue;
    const native = steps.filter((s) => s.agent === agent);
    if (native.length) {
      native.forEach((s, i) => {
        used.add(s);
        tabs.push({ label: i === 0 ? AGENT_LABELS[agent] : s.label, command: s.command, hint: hintFor(s.command, "Run in a terminal.") });
      });
    } else if (cli && SKILLS_CLI[agent]) {
      const target = SKILLS_CLI[agent]!;
      tabs.push({ label: AGENT_LABELS[agent], command: `${cli.command.trim()} -a ${target.id}`, hint: `Run in a terminal. Installs into ${target.dir} in the current project.` });
    }
  }

  for (const s of steps) {
    if (used.has(s) || s === cli) continue;
    tabs.push({ label: s.label, command: s.command, hint: hintFor(s.command, "Run in a terminal.") });
  }
  if (cli) tabs.push({ label: "Other agents", command: cli.command.trim(), hint: "Run in a terminal. The skills CLI asks which of its 50+ supported agents to install into." });
  return tabs;
}
