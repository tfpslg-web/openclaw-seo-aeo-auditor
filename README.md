# OpenClaw Bounded SEO & AEO Site Auditor (Plugin)

Native read-only **OpenClaw tool plugin** (`openclaw/plugin-sdk/tool-plugin`) plus standalone Python CLI (`auditor.py`) for catching AI crawler blocks and duplicate JSON-LD schema keys before deploys — without granting write or deploy credentials to the agent.

## Registered OpenClaw Tools

- **`seo_aeo_check_ai_crawlers`**: Fetches live `<domain>/robots.txt` and reports `Allow`/`Disallow` status for `GPTBot`, `OAI-SearchBot`, `ChatGPT-User`, `ClaudeBot`, `PerplexityBot`, and `Google-Extended`.
- **`seo_aeo_validate_jsonld`**: Scans a local static HTML directory (`html_dir`) for invalid JSON-LD blocks and duplicate object keys (which standard `JSON.parse()` / `json.loads()` silently drop and Google Search Console rejects as `Duplicate unique property`).

## OpenClaw Installation & Validation

```bash
# Install directly from GitHub
openclaw plugins install https://github.com/tfpslg-web/openclaw-seo-aeo-auditor

# Or validate a local clone against OpenClaw's plugin metadata contract
git clone https://github.com/tfpslg-web/openclaw-seo-aeo-auditor
cd openclaw-seo-aeo-auditor
openclaw plugins validate --entry ./index.js
```

Once enabled, OpenClaw agents can invoke `seo_aeo_check_ai_crawlers` (`{ "domain": "https://example.com" }`) and `seo_aeo_validate_jsonld` (`{ "html_dir": "./dist" }`) directly on a cron schedule or pre-deploy check, keeping production writes behind human approval gates.

## Standalone CLI Fallback (`auditor.py`)

```bash
python3 auditor.py --domain https://example.com --html-dir ./dist
```

## Architecture & Guides

- Production OpenClaw + n8n Approval-Gate Architecture: [OpenClaw Strategy Guide (Hivve Studio)](https://hivve.studio/openclaw-strategy)
- AI Search & Answer Engine (AEO/GEO) Blueprint: [AI Search Optimization Playbook](https://hivve.studio/ai-search-aeo-agency)
- Deterministic Workflows vs. Autonomous Agents: [AI Automation Agency vs. DIY Workflows](https://hivve.studio/ai-automation-agency-vs-diy-workflows)
