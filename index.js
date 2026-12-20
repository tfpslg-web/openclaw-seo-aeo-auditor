import fs from "node:fs";
import path from "node:path";
import { defineToolPlugin } from "openclaw/plugin-sdk/tool-plugin";

export const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "PerplexityBot",
  "Google-Extended",
];

function normalizeOrigin(rawDomain) {
  const parsed = new URL(rawDomain);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  return parsed.origin;
}

export async function checkAiCrawlers(rawDomain) {
  const origin = normalizeOrigin(rawDomain);
  const robotsUrl = `${origin}/robots.txt`;
  const resp = await fetch(robotsUrl, {
    headers: { "User-Agent": "OpenClawAEOAudit/1.0" },
    signal: AbortSignal.timeout(10000),
  });
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status} fetching ${robotsUrl}`);
  }
  const text = await resp.text();
  const stanzas = [];
  let current = null;

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.split("#", 1)[0].trim();
    if (!line) {
      current = null;
      continue;
    }
    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).trim().toLowerCase();
    const val = line.slice(colonIdx + 1).trim();
    if (key === "user-agent") {
      if (!current || current.rules.length > 0) {
        current = { agents: [], rules: [] };
        stanzas.push(current);
      }
      current.agents.push(val.toLowerCase());
    } else if (current && (key === "allow" || key === "disallow")) {
      current.rules.push([key, val]);
    }
  }

  const results = {};
  for (const bot of AI_CRAWLERS) {
    const matching = stanzas.filter((s) => s.agents.includes(bot.toLowerCase()));
    let firstRoot = null;
    for (const s of matching) {
      const hit = s.rules.find((r) => r[1] === "/");
      if (hit) {
        firstRoot = hit;
        break;
      }
    }
    results[bot] = !(firstRoot && firstRoot[0] === "disallow");
  }

  const blocked = Object.entries(results)
    .filter(([, allowed]) => !allowed)
    .map(([bot]) => bot);

  return {
    domain: origin,
    robots_url: robotsUrl,
    ai_crawlers_allowed: results,
    blocked_crawlers: blocked,
    all_allowed: blocked.length === 0,
  };
}

function findDuplicateJsonKeys(jsonStr) {
  const issues = [];
  const stack = [];
  let i = 0;

  while (i < jsonStr.length) {
    const ch = jsonStr[i];
    if (ch === " " || ch === "\t" || ch === "\n" || ch === "\r") {
      i += 1;
      continue;
    }
    if (ch === "{") {
      stack.push({ type: "object", seen: new Set(), expectKey: true });
      i += 1;
      continue;
    }
    if (ch === "[") {
      stack.push({ type: "array" });
      i += 1;
      continue;
    }
    if (ch === "}" || ch === "]") {
      stack.pop();
      i += 1;
      continue;
    }
    if (ch === ",") {
      const top = stack[stack.length - 1];
      if (top && top.type === "object") top.expectKey = true;
      i += 1;
      continue;
    }
    if (ch === ":") {
      const top = stack[stack.length - 1];
      if (top && top.type === "object") top.expectKey = false;
      i += 1;
      continue;
    }
    if (ch === '"') {
      let j = i + 1;
      while (j < jsonStr.length) {
        if (jsonStr[j] === "\\") {
          j += 2;
        } else if (jsonStr[j] === '"') {
          break;
        } else {
          j += 1;
        }
      }
      const token = JSON.parse(jsonStr.slice(i, j + 1));
      const top = stack[stack.length - 1];
      if (top && top.type === "object" && top.expectKey) {
        if (top.seen.has(token)) {
          issues.push(`Duplicate JSON-LD key: ${token}`);
        } else {
          top.seen.add(token);
        }
        top.expectKey = false;
      }
      i = j + 1;
      continue;
    }
    i += 1;
  }

  return issues;
}

function collectHtmlFiles(dirPath) {
  const out = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectHtmlFiles(full));
    } else if (entry.isFile() && entry.name.endsWith(".html")) {
      out.push(full);
    }
  }
  return out.sort();
}

export function validateLocalJsonLd(htmlDir) {
  const resolved = path.resolve(htmlDir);
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
    throw new Error(`Directory not found: ${resolved}`);
  }
  const files = collectHtmlFiles(resolved);
  const issues = [];
  const blockRe = /<script[^>]+ld\+json[^>]*>([\s\S]*?)<\/script>/gi;

  for (const filePath of files) {
    const raw = fs.readFileSync(filePath, "utf8");
    const rel = path.relative(resolved, filePath);
    let idx = 0;
    let match;
    while ((match = blockRe.exec(raw)) !== null) {
      const block = match[1].trim();
      try {
        JSON.parse(block);
        for (const dup of findDuplicateJsonKeys(block)) {
          issues.push(`${rel}#${idx}: ${dup}`);
        }
      } catch (err) {
        issues.push(`${rel}#${idx}: ${err instanceof Error ? err.message : String(err)}`);
      }
      idx += 1;
    }
  }

  return {
    html_dir: resolved,
    files_scanned: files.length,
    issues,
    ok: issues.length === 0,
  };
}

export default defineToolPlugin({
  id: "seo-aeo-auditor",
  name: "SEO & AEO Site Auditor",
  description:
    "Read-only OpenClaw plugin tools to verify AI crawler permissions in robots.txt and detect duplicate JSON-LD keys in static HTML before deploy.",
  activation: {
    onStartup: true,
    onCapabilities: ["tool"],
  },
  tools: (tool) => [
    tool({
      name: "seo_aeo_check_ai_crawlers",
      label: "Check AI Crawlers (robots.txt)",
      description:
        "Fetch a site's live robots.txt (read-only) and report Allow/Disallow status for GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, PerplexityBot, and Google-Extended.",
      parameters: {
        type: "object",
        additionalProperties: false,
        required: ["domain"],
        properties: {
          domain: {
            type: "string",
            description: "Canonical http(s) origin, e.g. https://hivve.studio",
          },
        },
      },
      execute: async ({ domain }) => checkAiCrawlers(domain),
    }),
    tool({
      name: "seo_aeo_validate_jsonld",
      label: "Validate Local JSON-LD",
      description:
        "Scan local HTML files (read-only) for invalid JSON-LD syntax and duplicate object keys that Google Search Console rejects as Duplicate unique property.",
      parameters: {
        type: "object",
        additionalProperties: false,
        required: ["html_dir"],
        properties: {
          html_dir: {
            type: "string",
            description: "Path to static HTML output directory, e.g. ./dist",
          },
        },
      },
      execute: async ({ html_dir }) => validateLocalJsonLd(html_dir),
    }),
  ],
});
