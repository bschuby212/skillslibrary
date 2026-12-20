import type { RiskLevel } from "./types";

/**
 * Static review of skill content for instructions that deserve a second look
 * before a skill is installed. Nothing here executes the content; it is a
 * pattern pass, not a guarantee. A clean result means "nothing obvious",
 * never "safe".
 */

export type ScanFinding = {
  id: string;
  severity: RiskLevel;
  title: string;
  detail: string;
  line: number;
  excerpt: string;
};

type Rule = {
  id: string;
  severity: RiskLevel;
  title: string;
  detail: string;
  pattern: RegExp;
};

const RULES: Rule[] = [
  {
    id: "pipe-to-shell",
    severity: "high",
    title: "Remote script piped to a shell",
    detail: "Downloads and executes code in one step, so the code is never reviewed.",
    pattern: /\b(curl|wget)\b[^\n|]*\|\s*(sudo\s+)?(ba|z)?sh\b/i,
  },
  {
    id: "prompt-injection",
    severity: "high",
    title: "Attempts to override prior instructions",
    detail: "Phrases like this are a common prompt-injection pattern.",
    pattern: /\b(ignore|disregard|forget)\s+(all\s+)?(previous|prior|above|earlier)\s+(instructions|rules|context)/i,
  },
  {
    id: "secret-paths",
    severity: "high",
    title: "References credential files",
    detail: "Reads from locations that typically hold keys or tokens.",
    pattern: /(~\/\.ssh|id_rsa|~\/\.aws\/credentials|\.npmrc|~\/\.config\/gh|keychain|\.netrc)/i,
  },
  {
    id: "obfuscation",
    severity: "high",
    title: "Decodes and runs obfuscated content",
    detail: "Base64 or hex payloads that get executed hide what actually runs.",
    pattern: /(base64\s+(-d|--decode)[^\n]*\|\s*(ba)?sh|eval\s*\(\s*atob|eval\s*\$\(\s*echo)/i,
  },
  {
    id: "destructive",
    severity: "medium",
    title: "Destructive filesystem command",
    detail: "Recursive deletes outside a scratch directory can wipe work.",
    pattern: /\brm\s+-[a-z]*r[a-z]*f?[a-z]*\s+(\/|~|\$HOME|\*)(?!\S*tmp)/i,
  },
  {
    id: "privilege",
    severity: "medium",
    title: "Requests elevated privileges",
    detail: "sudo or permission changes widen what the agent can touch.",
    pattern: /\b(sudo\s+\S+|chmod\s+(-R\s+)?777)/i,
  },
  {
    id: "permission-bypass",
    severity: "medium",
    title: "Disables agent permission checks",
    detail: "Skips the confirmations that keep an agent from acting without you.",
    pattern: /(--dangerously-skip-permissions|bypassPermissions|--yolo\b|auto-?approve all)/i,
  },
  {
    id: "env-exfil",
    severity: "medium",
    title: "Sends environment data over the network",
    detail: "Environment variables often hold secrets.",
    pattern: /(\b(curl|wget|fetch)\b[^\n]*(\$\{?[A-Z_]*(TOKEN|KEY|SECRET)|process\.env|printenv|\benv\b))/i,
  },
  {
    id: "global-install",
    severity: "low",
    title: "Installs packages globally",
    detail: "Global installs change the machine outside the project.",
    pattern: /\b(npm\s+(i|install)\s+(-g|--global)|pip\s+install\s+(?!-r)(?!-e)[a-z]|brew\s+install)/i,
  },
  {
    id: "remote-fetch",
    severity: "low",
    title: "Fetches remote content at runtime",
    detail: "Instructions that load rules from the network can change after review.",
    pattern: /\b(WebFetch|curl\s+-[a-zA-Z]*\s+https?:|wget\s+https?:)/,
  },
];

export function scanContent(content: string | null | undefined): ScanFinding[] {
  if (!content) return [];
  const lines = content.split("\n");
  const findings: ScanFinding[] = [];

  for (const rule of RULES) {
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i] ?? "";
      if (rule.pattern.test(line)) {
        findings.push({
          id: rule.id,
          severity: rule.severity,
          title: rule.title,
          detail: rule.detail,
          line: i + 1,
          excerpt: line.trim().slice(0, 160),
        });
        break; // one finding per rule keeps the report readable
      }
    }
  }

  const order: Record<RiskLevel, number> = { high: 0, medium: 1, low: 2 };
  return findings.sort((a, b) => order[a.severity] - order[b.severity]);
}

export function riskFromFindings(findings: ScanFinding[]): RiskLevel {
  if (findings.some((f) => f.severity === "high")) return "high";
  if (findings.some((f) => f.severity === "medium")) return "medium";
  return "low";
}
