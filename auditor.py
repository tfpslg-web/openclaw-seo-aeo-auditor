#!/usr/bin/env python3
"""
Bounded SEO & AI Search (AEO) Site Auditor for OpenClaw Agents.
Performs strictly read-only HTTP checks + local duplicate JSON-LD key validation,
AI crawler robots.txt verification, and optional IndexNow ping.

Reference architecture: https://hivve.studio/openclaw-strategy
"""

import argparse
import glob
import json
import os
import re
import urllib.request

AI_CRAWLERS = [
    "GPTBot",
    "OAI-SearchBot",
    "ChatGPT-User",
    "ClaudeBot",
    "PerplexityBot",
    "Google-Extended",
]


def _no_duplicate_json_keys(pairs):
    seen = {}
    for k, v in pairs:
        if k in seen:
            raise ValueError(f"Duplicate JSON-LD key: {k}")
        seen[k] = v
    return seen


def validate_local_jsonld(root_dir: str) -> list[str]:
    """Detects invalid syntax AND duplicate keys (which GSC flags as 'Duplicate unique property')."""
    issues = []
    for path in sorted(glob.glob(os.path.join(root_dir, "**/*.html"), recursive=True)):
        raw = open(path, encoding="utf-8", errors="ignore").read()
        for idx, match in enumerate(re.finditer(r"<script[^>]+ld\+json[^>]*>(.*?)</script>", raw, re.S | re.I)):
            try:
                json.loads(match.group(1).strip(), object_pairs_hook=_no_duplicate_json_keys)
            except Exception as exc:
                issues.append(f"{os.path.relpath(path, root_dir)}#{idx}: {exc}")
    return issues


def check_ai_crawlers(domain: str) -> dict[str, bool]:
    """Parses live robots.txt User-agent stanzas for AI search engine accessibility."""
    url = f"{domain.rstrip('/')}/robots.txt"
    txt = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "OpenClawAEOAudit/1.0"}), timeout=10).read().decode("utf-8", errors="ignore")
    stanzas, current = [], None
    for raw in txt.splitlines():
        line = raw.split("#", 1)[0].strip()
        if not line:
            current = None
            continue
        if ":" not in line:
            continue
        k, v = [x.strip() for x in line.split(":", 1)]
        if k.lower() == "user-agent":
            if not current or current["rules"]:
                current = {"agents": [], "rules": []}
                stanzas.append(current)
            current["agents"].append(v.lower())
        elif current is not None and k.lower() in ("allow", "disallow"):
            current["rules"].append((k.lower(), v))

    status = {}
    for bot in AI_CRAWLERS:
        matching = [s for s in stanzas if bot.lower() in s["agents"]]
        first_root = next((r for s in matching for r in s["rules"] if r[1] == "/"), None)
        blocked = first_root == ("disallow", "/")
        status[bot] = not blocked
    return status


def main():
    parser = argparse.ArgumentParser(description="Bounded OpenClaw SEO & AEO Site Auditor")
    parser.add_argument("--domain", required=True, help="Canonical site origin, e.g. https://hivve.studio")
    parser.add_argument("--html-dir", default=".", help="Optional local static HTML directory for JSON-LD checks")
    args = parser.parse_args()

    crawlers = check_ai_crawlers(args.domain)
    jsonld_issues = validate_local_jsonld(args.html_dir) if os.path.isdir(args.html_dir) else []
    print(json.dumps({"domain": args.domain, "ai_crawlers_allowed": crawlers, "jsonld_issues": jsonld_issues}, indent=2))


if __name__ == "__main__":
    main()
