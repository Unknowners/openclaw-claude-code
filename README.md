<p align="center">
  <img src="docs/assets/clawforge-logo.svg" width="200" alt="ClawForge Logo"/>
</p>

<h1 align="center">ClawForge</h1>
<h3 align="center">The missing safety layer for OpenClaw</h3>

<p align="center">
  <em>Trust scoring · YAML pipelines · Sandbox isolation · Audit trail</em>
  <br/>
  <em>One command to install. Zero config to start. Extends OpenClaw, never replaces it.</em>
</p>

<p align="center">
  <a href="#install">Install</a> •
  <a href="#what-it-adds">What It Adds</a> •
  <a href="#how-it-works">How It Works</a> •
  <a href="docs/CONCEPTS.md">Concepts</a> •
  <a href="docs/ROADMAP.md">Roadmap</a> •
  <a href="#contributing">Contributing</a>
</p>

<p align="center">
  <code>openclaw install clawforge</code>
</p>

---

## What is ClawForge?

OpenClaw is the most powerful AI agent platform on the market. But 12% of skills on ClawHub are malicious (Snyk ToxicSkills, Feb 2026), multi-step tasks require manual chaining, and if your agent does something wrong — you won't even know.

**ClawForge** is an OpenClaw extension that closes these gaps:

1. **Trust Scoring** — verifies skills and MCP servers *before* execution
2. **YAML Pipelines** — declarative multi-step pipelines with `depends_on`, conditions, fallbacks
3. **Sandbox Isolation** — 4 levels of isolation (process → docker → microVM)
4. **Audit Trail** — full action log with cost tracking

Installs as a regular OpenClaw skill. Runs on top of the standard API. Breaks nothing.

## Install

```bash
# As OpenClaw skill (recommended)
openclaw install clawforge

# Or via npm (for developers)
npm install -g clawforge
```

**Requirements**: OpenClaw >= 0.5.0, Node.js >= 20

## What It Adds

ClawForge installs as a regular OpenClaw skill and adds new capabilities without breaking existing ones:

### For OpenClaw Users

| You already have | ClawForge adds |
|---|---|
| OpenClaw runs skills | + Verifies skill trust before execution |
| One-shot agent commands | + Multi-step pipelines with conditions & fallbacks |
| No action log | + Full audit trail with cost tracking |
| Blind trust in ClawHub | + Trust scoring via VirusTotal, Snyk, community data |
| Single AI backend | + Fallback across Claude, GPT, local models |

### For Skill Developers

| Without ClawForge | With ClawForge |
|---|---|
| Ship skills without security testing | Sandbox development with capability model |
| Users afraid to install unknown skills | Trust badge "ClawForge Verified" |
| Hard to debug multi-step flows | YAML pipelines with `--dry-run` and visualization |
| Each skill is an isolated utility | Skill composition via `depends_on` |

## How It Works

ClawForge is a **middleware layer** between OpenClaw and execution:

```
                    ┌─────────────────────┐
                    │     Your OpenClaw    │
                    │   (unchanged)        │
                    └──────────┬──────────┘
                               │
                    ┌──────────▼──────────┐
                    │   ClawForge Layer    │
                    │                     │
                    │  ✓ Trust check      │
                    │  ✓ Sandbox wrap     │
                    │  ✓ Audit log        │
                    │  ✓ Pipeline route   │
                    └──────────┬──────────┘
                               │
              ┌────────────────┼────────────────┐
              ▼                ▼                ▼
      ┌──────────┐    ┌──────────┐    ┌──────────────┐
      │ Claude   │    │ OpenClaw │    │ External MCP │
      │ Code     │    │ Skills   │    │ Servers      │
      └──────────┘    └──────────┘    └──────────────┘
```

**Key principle**: ClawForge does not intercept or restrict OpenClaw. It adds an optional safety layer that you control via `clawforge.yaml`.

## Quick Examples

### 1. Protect existing skills (zero-config)

Just install ClawForge — it automatically adds trust scoring to skills:

```bash
# Before: OpenClaw runs anything
openclaw run some-unknown-skill

# After: ClawForge verifies trust
openclaw run some-unknown-skill
# → ⚠️  Trust score: 0.3 (RISKY)
# → Skill blocked. Run with --force to override.
```

### 2. Multi-step Pipeline

```yaml
# my-pipeline.yaml
name: daily-code-review
version: "1.0"
trust:
  min_score: 0.7
  sandbox: true
  audit: true

steps:
  - id: analyze
    agent: claude-code
    action: analyze-repo
    params:
      path: ./src
      depth: full
    on_fail: skip

  - id: review
    agent: claude-code
    action: code-review
    depends_on: [analyze]
    params:
      context: ${{ steps.analyze.output }}
      rules: .clawforge/review-rules.yaml

  - id: notify
    agent: openclaw
    action: send-message
    depends_on: [review]
    params:
      channel: telegram
      message: "Review done: ${{ steps.review.output.summary }}"
```

```bash
# Run via OpenClaw
openclaw run clawforge -- run my-pipeline.yaml

# Or directly via CLI
clawforge run my-pipeline.yaml
```

### 3. Audit actions

```bash
# What did my agent do in the last hour?
clawforge audit --since 1h

# How much did actions cost this week?
clawforge audit --since 7d --format cost-summary

# Which skills were blocked?
clawforge audit --status blocked
```

## Where ClawForge Fits

```
┌────────────────────────────────────────────────────────────┐
│                    OpenClaw Ecosystem                        │
│                                                              │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌────────────┐ │
│  │ ClawHub  │  │ Skills   │  │ MCP      │  │ Messaging  │ │
│  │ Registry │  │ Runtime  │  │ Protocol │  │ (TG, etc.) │ │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └─────┬──────┘ │
│       │              │              │               │        │
│       └──────────────┼──────────────┼───────────────┘        │
│                      │              │                         │
│              ┌───────▼──────────────▼────────┐               │
│              │       ClawForge Extension      │               │
│              │                                │               │
│              │  • Trust scoring for skills    │               │
│              │  • Pipeline orchestration      │               │
│              │  • Sandbox isolation           │               │
│              │  • Audit & cost tracking       │               │
│              │                                │               │
│              │  Installed as: openclaw skill  │               │
│              │  Config: clawforge.yaml        │               │
│              └────────────────────────────────┘               │
│                                                              │
│  Other OpenClaw skills work as before.                       │
│  ClawForge only adds, never breaks.                          │
└────────────────────────────────────────────────────────────┘
```

## Configuration

```yaml
# clawforge.yaml — single config, everything optional
trust:
  default_min_score: 0.5          # Minimum trust score
  auto_block_below: 0.3           # Auto-block malicious skills
  sources: [clawhub, virustotal]  # Trust data sources

sandbox:
  default_level: 1                # 0=none, 1=basic, 2=docker, 3=microvm
  defaults:
    filesystem:
      deny: ["~/.ssh/**", "~/.aws/**", "**/.env*"]
    network:
      deny: ["*"]                 # Block all by default

audit:
  enabled: true
  backend: file                   # file | sqlite | postgresql
```

**Everything is optional.** Without config, ClawForge works with sensible defaults.

## Core Concepts

See [docs/CONCEPTS.md](docs/CONCEPTS.md) for full documentation.

- **Trust Scoring** — pre-execution verification (author, code, dependencies, reputation)
- **Pipelines** — YAML-defined multi-step tasks with `depends_on`, conditions, fallbacks
- **Sandbox** — 4 isolation levels (process → docker → microVM)
- **Audit Trail** — JSON action log with cost tracking
- **MCP Bridge** — unified access to Claude Code, OpenClaw, and external MCP servers

## Compatibility

| OpenClaw Version | Status |
|---|---|
| 0.5.x | ✅ Supported |
| 0.6.x | ✅ Supported |
| 0.7.x (dev) | 🔄 In progress |

**Does not break**: existing skills, configurations, MCP servers, messaging integrations.

## Project Structure

```
clawforge/
├── src/
│   ├── core/           # Pipeline engine, types, config
│   ├── trust/          # Trust scoring engine
│   ├── sandbox/        # Sandbox isolation runtime
│   ├── mcp-bridge/     # Bridge to Claude Code & MCP servers
│   ├── pipelines/      # Built-in pipeline templates
│   └── cli/            # CLI (also serves as OpenClaw skill entry)
├── docs/               # Documentation
├── examples/           # Example pipelines
├── openclaw.json       # OpenClaw skill manifest
└── clawforge.schema.json  # YAML schema for IDE autocomplete
```

## Contributing

ClawForge is a community-driven extension. We welcome any contribution:

1. Fork → Branch → Commit → PR
2. See [CONTRIBUTING.md](docs/CONTRIBUTING.md) for details

**Priority areas**: Trust sources (VirusTotal, Snyk), Sandbox (Docker integration), MCP adapters, Tests.

## License

MIT — see [LICENSE](LICENSE)

---

<p align="center">
  <strong>ClawForge: Your OpenClaw, but safer.</strong>
  <br/>
  <em>Extends OpenClaw. Never replaces it.</em>
</p>
