# ClawForge — Roadmap

## Vision

Become the **standard security extension** for OpenClaw — as essential as ESLint for JavaScript or Snyk for npm. Not a separate product, but a **must-have addon** that every OpenClaw user installs first.

---

## Phase 0: Foundation (v0.1) — NOW

**Goal**: MVP with basic pipeline engine and trust scoring.

- [x] Project structure & manifests
- [x] Architecture documentation
- [x] YAML schema definition
- [ ] Pipeline YAML parser
- [ ] Basic DAG scheduler (sequential + parallel)
- [ ] Expression evaluator (${{ }})
- [ ] Claude Code MCP adapter
- [ ] Basic trust scoring (source verification + code analysis)
- [ ] Process-level sandbox (Level 1)
- [ ] JSON audit logger (local file)
- [ ] CLI: `init`, `run`, `validate`
- [ ] First 3 example pipelines
- [ ] OpenClaw skill packaging

**KPI**: One complete pipeline runs end-to-end.

---

## Phase 1: Security Layer (v0.3)

**Goal**: Production-ready security for enterprise adoption.

- [ ] VirusTotal integration for trust scoring
- [ ] Snyk vulnerability DB integration
- [ ] ClawHub reputation API integration
- [ ] Docker-based sandbox (Level 2)
- [ ] Filesystem capability model (read/write/deny paths)
- [ ] Network capability model (allow/deny hosts)
- [ ] Trust score caching with TTL
- [ ] Custom trust rules (YAML config)
- [ ] `clawforge trust` CLI commands
- [ ] Security audit report generation

**KPI**: Trust scoring blocks known malicious skills from ClawHub.

---

## Phase 2: Developer Experience (v0.5)

**Goal**: Make ClawForge pleasant to use.

- [ ] JSON Schema for YAML autocomplete in IDEs
- [ ] VS Code extension (syntax highlighting, validation, run)
- [ ] `clawforge dev` — hot-reload pipelines on change
- [ ] Interactive pipeline builder (TUI)
- [ ] Pipeline templates gallery (built-in)
- [ ] Detailed error messages with fix suggestions
- [ ] Pipeline visualization (Mermaid export)
- [ ] Cost estimation before run (`clawforge estimate`)
- [ ] `clawforge doctor` — setup diagnostics

**KPI**: From `npm install` to first working pipeline in < 5 minutes.

---

## Phase 3: Multi-Model & Fallbacks (v0.7)

**Goal**: Not depend on a single provider.

- [ ] OpenAI-compatible API adapter
- [ ] Ollama local model adapter
- [ ] Model fallback chains (Claude → GPT → local)
- [ ] Cost-based model routing (cheaper models for simple tasks)
- [ ] Latency-based routing
- [ ] Model capability matching (selecting model for task)
- [ ] A/B testing between models
- [ ] Token budget per pipeline

**KPI**: Pipeline automatically falls back to GPT-4o when Claude is rate limited.

---

## Phase 4: Team & Enterprise (v1.0)

**Goal**: Ready for teams and enterprise.

- [ ] PostgreSQL audit backend
- [ ] Team-wide trust policies
- [ ] Role-based access control (RBAC)
- [ ] Shared pipeline registry
- [ ] Centralized audit dashboard (web UI)
- [ ] SSO integration
- [ ] Compliance reports (SOC2, GDPR)
- [ ] Pipeline versioning & rollback
- [ ] Approval workflows (human-in-the-loop)
- [ ] Slack/Teams integration for notifications

**KPI**: A team of 10+ people uses ClawForge daily.

---

## Phase 5: Ecosystem (v1.5+)

**Goal**: Become an integral part of the OpenClaw ecosystem.

- [ ] Contribution to upstream OpenClaw for native trust scoring API
- [ ] Pipeline templates marketplace (via ClawHub)
- [ ] Community trust scoring (crowdsourced verification)
- [ ] Propose ClawForge as official OpenClaw security extension
- [ ] GitHub Actions integration for CI/CD pipelines
- [ ] Webhook triggers + scheduled pipelines (via OpenClaw scheduler)
- [ ] Event-driven pipelines (file watch, webhook, email)
- [ ] Upstream PR: sandbox API in OpenClaw core

**KPI**: ClawForge is mentioned in official OpenClaw documentation.

---

## Long-term Vision

```
Today:      OpenClaw extension for security and pipelines
6 months:   Must-have addon for every OpenClaw power user
1 year:     Officially recommended security extension
2 years:    Trust scoring and sandbox become part of OpenClaw core
            (mission accomplished — ClawForge dissolved into OpenClaw)
```

**Ideal end result**: ClawForge is so useful that OpenClaw integrates its functionality natively. This means we've succeeded.

## Contributing to Roadmap

We're open to suggestions! Create an issue with the `[roadmap]` tag for new ideas or vote for existing ones using reactions.
