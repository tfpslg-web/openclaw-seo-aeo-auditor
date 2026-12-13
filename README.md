# OpenClaw Bounded SEO & AEO Site Auditor

Lightweight, read-only Python utility built for OpenClaw autonomous agent schedules and CI checks to catch technical search & AI citation regressions before deployment:

- **AI Crawler Verification:** Audits live `robots.txt` stanzas for `GPTBot`, `OAI-SearchBot`, `ChatGPT-User`, `ClaudeBot`, `PerplexityBot`, and `Google-Extended`.
- **Duplicate JSON-LD Property Guard:** Standard `json.loads()` silently overwrites duplicate keys inside JSON-LD blocks (which Google Search Console rejects as `Unparsable structured data — Duplicate unique property`). `auditor.py` enforces strict `object_pairs_hook` key-uniqueness checks across static HTML sites.
- **Zero-Write Safety Boundary:** Separates read-only technical telemetry from mutating webhook or deploy steps with clean approval gates.

## Usage

```bash
python3 auditor.py --domain https://example.com --html-dir ./dist
```

## Architecture & Guides

- Production OpenClaw + n8n Approval-Gate Architecture: [OpenClaw Strategy Guide (Hivve Studio)](https://hivve.studio/openclaw-strategy)
- AI Search & Answer Engine (AEO/GEO) Blueprint: [AI Search Optimization Playbook](https://hivve.studio/ai-search-aeo-agency)
- Deterministic Workflows vs. Autonomous Agents: [AI Automation Agency vs. DIY Workflows](https://hivve.studio/ai-automation-agency-vs-diy-workflows)
