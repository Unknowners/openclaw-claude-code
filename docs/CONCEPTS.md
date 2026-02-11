# ClawForge — Core Concepts

## Philosophy

ClawForge is an **OpenClaw extension**, not a standalone product. We believe OpenClaw is the best AI agent platform, and our goal is to make it even better by adding what's missing out of the box: security, orchestration, and audit.

**Principle**: OpenClaw drives, ClawForge protects. Everything we add is optional, backward-compatible, and works through the standard OpenClaw skill API.

---

## 1. Pipelines

A pipeline is a declarative description of a sequence of AI agent actions. Each step can depend on previous results, have execution conditions, and fallbacks.

### Why YAML, not code?

- **Readability**: A DevOps engineer or PM can understand what a pipeline does
- **Versioning**: Git-friendly, easy to review changes
- **Reproducibility**: same file = same result
- **Security**: YAML limits arbitrary code execution

### Pipeline Anatomy

```yaml
name: string              # Unique name
version: string           # Semantic versioning
description: string       # Human-readable description

# Global security settings
trust:
  min_score: 0.0-1.0      # Minimum trust score for execution
  sandbox: bool            # Whether to run in sandbox
  audit: bool              # Whether to keep audit log
  allowed_actions: []      # Whitelist of allowed actions

# Environment variables
env:
  KEY: value

# Pipeline steps
steps:
  - id: string             # Unique step ID
    agent: string           # claude-code | openclaw | custom
    action: string          # Agent action
    params: {}              # Action parameters
    depends_on: []          # Dependencies (other step IDs)
    condition: string       # Execution condition (expression)
    on_fail: skip|stop|retry # Failure strategy
    retry:
      max: int              # Max attempts
      delay: string         # Delay between attempts
    timeout: string         # Max execution time
```

### Example: Multi-agent Code Review

```yaml
name: multi-agent-review
version: "1.0"
trust:
  min_score: 0.8
  sandbox: true
  audit: true

steps:
  - id: lint
    agent: claude-code
    action: run-linter
    params:
      path: ./src
      config: .eslintrc.json
    on_fail: skip

  - id: security-scan
    agent: claude-code
    action: security-audit
    params:
      path: ./src
      severity: high
    on_fail: stop

  - id: review
    agent: claude-code
    action: code-review
    depends_on: [lint, security-scan]
    params:
      context: |
        Lint: ${{ steps.lint.output }}
        Security: ${{ steps.security-scan.output }}

  - id: summarize
    agent: openclaw
    action: send-message
    depends_on: [review]
    params:
      channel: telegram
      template: review-summary
      data: ${{ steps.review.output }}
```

---

## 2. Trust Scoring

Trust Scoring automatically evaluates trust in skills, MCP servers, and external dependencies before execution.

### Scoring Factors

| Factor | Weight | Description |
|---|---|---|
| Source verification | 0.3 | Whether the author is verified on ClawHub |
| Code analysis | 0.25 | Static analysis for malicious code |
| Community reputation | 0.2 | Stars, reviews, usage count |
| Dependency audit | 0.15 | Dependency analysis |
| Update recency | 0.1 | When it was last updated |

### Trust Levels

```
Score 0.0 - 0.3  →  🔴 BLOCKED   (will not execute)
Score 0.3 - 0.5  →  🟡 RISKY     (sandbox only + confirmation)
Score 0.5 - 0.7  →  🟠 MODERATE  (sandbox recommended)
Score 0.7 - 0.9  →  🟢 TRUSTED   (normal execution)
Score 0.9 - 1.0  →  ✅ VERIFIED  (verified publisher)
```

### Configuration

```yaml
# clawforge.yaml
trust:
  default_min_score: 0.5
  auto_block_below: 0.3
  require_sandbox_below: 0.7
  sources:
    - clawhub          # ClawHub reputation data
    - virustotal       # VirusTotal scan results
    - snyk             # Snyk vulnerability DB
    - community        # Community voting/reports
  custom_rules:
    - pattern: "file:*"       # Anything file-related
      min_score: 0.8          # Higher trust threshold
    - pattern: "network:*"    # Network operations
      min_score: 0.9          # Highest threshold
```

---

## 3. Sandbox Runtime

Each pipeline step can run in an isolated sandbox environment with controlled resource access.

### Isolation Levels

```
Level 0: NONE       — Full access (verified skills only)
Level 1: BASIC      — Restricted filesystem, no network
Level 2: STANDARD   — Docker container, controlled network
Level 3: STRICT     — gVisor/Firecracker microVM, minimal access
```

### Capabilities Model

```yaml
# Per-step sandbox config
steps:
  - id: analyze
    sandbox:
      level: 2
      capabilities:
        filesystem:
          read: [./src, ./docs]
          write: [./reports]
          deny: [~/.ssh, ~/.aws, .env*]
        network:
          allow: [api.anthropic.com, api.github.com]
          deny: ["*"]  # everything else blocked
        process:
          max_cpu: "2"
          max_memory: "512Mi"
          max_time: "5m"
```

---

## 4. Audit Trail

Every agent action is logged in a structured format for compliance, debugging, and analysis.

### Entry Structure

```json
{
  "timestamp": "2026-02-11T18:30:00Z",
  "pipeline": "secure-code-review",
  "step_id": "analyze",
  "agent": "claude-code",
  "action": "analyze-repo",
  "trust_score": 0.85,
  "sandbox_level": 2,
  "input_hash": "sha256:abc123...",
  "output_hash": "sha256:def456...",
  "duration_ms": 3420,
  "status": "success",
  "tokens_used": {
    "input": 1523,
    "output": 892
  },
  "cost_usd": 0.0067
}
```

### Audit Queries

```bash
# All actions in the last hour
clawforge audit --since 1h

# High-cost actions
clawforge audit --min-cost 0.10

# Actions blocked by trust scoring
clawforge audit --status blocked

# Export for compliance
clawforge audit export --format csv --since 7d
```

---

## 5. MCP Bridge

MCP Bridge is a unified interface for communication between Claude Code, OpenClaw, and external MCP servers.

### Supported Backends

```yaml
# clawforge.yaml
mcp:
  servers:
    - name: claude-code
      type: builtin
      config:
        model: claude-sonnet-4-5-20250929
        max_tokens: 8192

    - name: github-mcp
      type: external
      url: npx @modelcontextprotocol/server-github
      config:
        token: ${{ env.GITHUB_TOKEN }}

    - name: postgres-mcp
      type: external
      url: npx @modelcontextprotocol/server-postgres
      config:
        connection: ${{ env.DATABASE_URL }}

    - name: custom-api
      type: http
      url: https://my-api.example.com/mcp
      auth:
        type: bearer
        token: ${{ env.API_TOKEN }}
```

### Tool Discovery

ClawForge automatically discovers and registers all available MCP tools:

```bash
# Show all available tools
clawforge tools list

# Tools from a specific server
clawforge tools list --server github-mcp

# Verify a tool before use
clawforge tools verify github-mcp/create-issue
```

---

## 6. Expression Language

Inside YAML pipelines, a simple expression language is used for referencing previous step results and variables:

```yaml
# Reference step output
${{ steps.analyze.output }}

# Reference specific field
${{ steps.analyze.output.issues_count }}

# Environment variables
${{ env.GITHUB_TOKEN }}

# Built-in functions
${{ date }}                    # Current date
${{ uuid }}                    # Unique ID
${{ hash(steps.analyze.output) }}  # SHA256 hash

# Conditions
condition: ${{ steps.lint.output.errors_count > 0 }}
condition: ${{ env.CI == 'true' }}
```

---

## What ClawForge Adds to OpenClaw

ClawForge doesn't compete with other tools — it lives **inside** OpenClaw as an extension. Here's what your OpenClaw gets after `openclaw install clawforge`:

| Capability | OpenClaw without ClawForge | OpenClaw + ClawForge |
|---|---|---|
| Running skills | ✅ Works | ✅ Works + trust check before execution |
| Multi-step tasks | ❌ Manual | ✅ Declarative YAML pipelines |
| Skill security | ⚠️ Basic (VirusTotal post-factum) | ✅ Trust scoring + sandbox + pre-check |
| Action audit | ❌ None | ✅ Full JSON audit trail |
| Isolation | ❌ None | ✅ 4 levels (process → docker → microVM) |
| Cost tracking | ❌ None | ✅ Per-step cost monitoring |
| MCP servers | ✅ Native support | ✅ + Trust verification + fallback routing |
| Messaging | ✅ TG, Slack, etc. | ✅ Unchanged (ClawForge doesn't touch it) |
| ClawHub | ✅ Skill installation | ✅ + Trust badge "ClawForge Verified" |

**Everything that worked before still works. ClawForge only adds, never breaks.**
