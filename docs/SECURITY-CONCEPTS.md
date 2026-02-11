# ClawForge — Security Concepts for OpenClaw

> This document explains **why** OpenClaw needs a security extension,
> **what** ClawForge adds on top, and **how** it improves the ecosystem
> without modifying OpenClaw core.

---

## The OpenClaw Security Gap

OpenClaw is extraordinary as an autonomous agent platform. But its openness — the same quality that fuels its rapid growth — creates a security surface that is currently underserved:

### Current state (Feb 2026)

| Metric | Value | Source |
|---|---|---|
| Skills on ClawHub | ~2,857 | ClawHub registry |
| Malicious skills detected | 341 (12%) | Snyk ToxicSkills study |
| Skills with security flaws | 36% | Snyk analysis of 1,467 payloads |
| Min account age to publish | 1 week | ClawHub policy |
| Built-in sandboxing | None | OpenClaw docs |
| Built-in audit trail | None | OpenClaw docs |
| Code signing for skills | None | OpenClaw docs |

### Attack vectors

```
1. Malicious skill on ClawHub
   User installs → skill runs with full system access → data exfiltration

2. Supply chain attack via dependency
   Trusted skill updates → new dependency contains backdoor → silent compromise

3. Prompt injection through MCP
   External MCP server returns poisoned context → agent performs unintended actions

4. Privilege escalation
   Skill reads ~/.ssh, ~/.aws, .env → leaks credentials to external endpoint

5. Cost attack
   Skill enters infinite loop of API calls → unexpected $500+ bill
```

**None of these are addressed by OpenClaw out of the box.**

---

## What ClawForge Adds — Layer by Layer

### Layer 1: Pre-Execution Trust Scoring

**Problem**: OpenClaw runs any installed skill without checking its safety.

**ClawForge solution**: Before any skill or MCP tool executes, ClawForge calculates a trust score based on 5 weighted factors:

```
┌─────────────────────────────────────────────────┐
│            TRUST SCORING ENGINE                  │
│                                                  │
│  ┌────────────────┐  weight: 0.30               │
│  │ Source          │  Is the author verified?    │
│  │ Verification    │  GitHub age? Identity?      │
│  └────────────────┘                              │
│                                                  │
│  ┌────────────────┐  weight: 0.25               │
│  │ Static Code    │  Suspicious patterns?       │
│  │ Analysis       │  Obfuscation? eval()?       │
│  └────────────────┘                              │
│                                                  │
│  ┌────────────────┐  weight: 0.20               │
│  │ Community      │  Stars? Reports? Usage?     │
│  │ Reputation     │  Known malicious?           │
│  └────────────────┘                              │
│                                                  │
│  ┌────────────────┐  weight: 0.15               │
│  │ Dependency     │  npm audit? CVEs?           │
│  │ Audit          │  Typosquatting?             │
│  └────────────────┘                              │
│                                                  │
│  ┌────────────────┐  weight: 0.10               │
│  │ Update         │  Last update? Maintained?   │
│  │ Recency        │  Abandoned?                 │
│  └────────────────┘                              │
│                                                  │
│  ═══════════════════════════════════             │
│  RESULT: 0.0 — 1.0 → BLOCK / SANDBOX / ALLOW   │
└─────────────────────────────────────────────────┘
```

**Key advantage over existing approaches:**

| Approach | When it checks | What it catches | User action needed |
|---|---|---|---|
| VirusTotal (ClawHub) | After upload | Known signatures | None (passive) |
| Manual review | Never (for most) | Nothing | User must audit code |
| **ClawForge trust scoring** | **Before every execution** | **Multi-factor risk** | **Automatic** |

### Layer 2: Sandbox Isolation

**Problem**: Skills run with the same privileges as OpenClaw — full filesystem, network, and process access.

**ClawForge solution**: 4-level isolation model that wraps execution:

```
Security ──────────────────────────────────► Speed
    │                                           │
    │  Level 3: STRICT                          │
    │  └─ Firecracker microVM                   │
    │  └─ Separate kernel                       │
    │  └─ No shared filesystem                  │
    │                                           │
    │  Level 2: STANDARD                        │
    │  └─ Docker container                      │
    │  └─ Seccomp + AppArmor                    │
    │  └─ Network namespace                     │
    │                                           │
    │  Level 1: BASIC                           │
    │  └─ Node.js Worker Thread                 │
    │  └─ Restricted fs via vm2                 │
    │  └─ No network access                     │
    │                                           │
    │  Level 0: NONE                            │
    │  └─ Direct execution                      │
    │  └─ Only for verified skills (score > 0.9)│
    │                                           │
    ▼                                           ▼
```

**Capability model** — each step declares what it needs, everything else is denied:

```yaml
sandbox:
  capabilities:
    filesystem:
      read: [./src]          # Only project source
      write: [./reports]     # Only output dir
      deny: [~/.ssh/**, ~/.aws/**, **/.env*]  # Always blocked
    network:
      allow: [api.github.com]  # Only specific APIs
      deny: ["*"]              # Everything else blocked
    process:
      max_time: "2m"           # Kill if exceeds
      allow_exec: false        # No child processes
```

### Layer 3: Audit Trail

**Problem**: If an agent performs an unwanted action, there is no record of what happened, when, or how much it cost.

**ClawForge solution**: Append-only structured log of every action:

```
Every action logged:
  ├── What: agent, action, parameters
  ├── When: timestamp, duration
  ├── Trust: score at execution time
  ├── Isolation: sandbox level used
  ├── Result: success/fail/blocked
  ├── Cost: tokens used, USD spent
  └── Integrity: input/output SHA256 hashes

Queryable via CLI:
  clawforge audit --since 1h
  clawforge audit --status blocked
  clawforge audit --min-cost 0.10
  clawforge audit export --format csv
```

**Why this matters:**

- **Debug**: Which step failed and why?
- **Cost control**: Where is money being spent?
- **Compliance**: SOC 2, GDPR audit requirements
- **Incident response**: What exactly did the malicious skill do?

### Layer 4: Pipeline Orchestration (Security Bonus)

Pipelines aren't just about convenience — they're a security feature:

```yaml
# Without ClawForge:
# User tells agent: "analyze my code, then review it, then send me a summary"
# → Agent has full autonomy, no guardrails, no checkpoints

# With ClawForge:
steps:
  - id: analyze
    sandbox:
      level: 2                    # Isolated
      capabilities:
        filesystem:
          read: [./src]           # Can only read source
          write: []               # Cannot write anything
        network:
          deny: ["*"]             # No network

  - id: review
    depends_on: [analyze]         # Only runs after analyze succeeds
    condition: ${{ steps.analyze.output.issues_count > 0 }}  # Conditional
    sandbox:
      level: 2

  - id: notify
    depends_on: [review]
    sandbox:
      level: 1
      capabilities:
        network:
          allow: [api.telegram.org]  # Only Telegram API
```

Each step has:
- **Explicit dependencies** — no unauthorized step ordering
- **Isolated capabilities** — each step gets only what it needs
- **Conditional execution** — skip expensive steps when not needed
- **Failure boundaries** — one step failing doesn't cascade uncontrolled

---

## Trust Scoring: Deep Dive

### How scores map to actions

```
Score   Level      Action
─────   ─────      ──────
0.0     BLOCKED    ✗ Will not execute under any circumstances
 │                 ✗ Logged as security event
0.3     ─────
 │      RISKY      ⚠ Sandbox Level 3 (microVM) required
 │                 ⚠ User confirmation prompt
0.5     ─────
 │      MODERATE   △ Sandbox Level 2 (Docker) recommended
 │                 △ Warning in audit log
0.7     ─────
 │      TRUSTED    ✓ Normal execution
 │                 ✓ Sandbox Level 1 (basic) applied
0.9     ─────
 │      VERIFIED   ✓ Full trust, sandbox optional
 │                 ✓ Verified publisher badge
1.0
```

### Custom trust rules

Organizations can define custom policies:

```yaml
trust:
  custom_rules:
    # Block all skills that access SSH keys
    - pattern: "filesystem:~/.ssh/**"
      block: true

    # Require high trust for anything touching credentials
    - pattern: "filesystem:**/credentials*"
      min_score: 0.9

    # Only verified skills can make network requests
    - pattern: "network:*"
      min_score: 0.9

    # Internal skills always trusted
    - source: "github.com/our-org/*"
      min_score: 0.0  # Override: always allow
```

---

## How ClawForge Improves OpenClaw Security Without Modifying It

```
                    BEFORE                              AFTER
                    ──────                              ─────

User installs    → Runs immediately              → Trust score calculated
a skill            No verification                  Score < 0.3 → BLOCKED
                   Full system access               Score < 0.7 → sandboxed
                   No audit log                     Full audit trail
                   No cost tracking                 Cost per action logged

User runs        → Agent decides everything      → Pipeline defines boundaries
multi-step task    No isolation between steps       Each step sandboxed separately
                   No failure handling               depends_on + on_fail + retry
                   No visibility                     Real-time step status

Incident         → "What happened?"              → Full audit trail
happens            No logs                          Input/output hashes
                   No way to investigate             Exact timestamps
                   No cost data                      Cost attribution
```

**ClawForge achieves all of this as an OpenClaw skill.** No fork. No patch. No monkey-patching. Just `openclaw install clawforge`.

---

## Comparison with Other Security Approaches

| Approach | Scope | Integration | Pre-execution | Runtime isolation | Audit |
|---|---|---|---|---|---|
| ClawHub VirusTotal scan | Upload time only | Native | ❌ | ❌ | ❌ |
| Manual code review | Per-skill | Manual | ❌ | ❌ | ❌ |
| prompt-security/clawsec | Drift detection | Skill | ❌ | ❌ | Partial |
| **ClawForge** | **Full lifecycle** | **Skill** | **✅** | **✅** | **✅** |

---

## Future: Upstream Contribution Path

ClawForge's ultimate goal is to make OpenClaw itself more secure. Our roadmap includes:

1. **Propose Trust Scoring API** to OpenClaw core — standardize trust checks
2. **Propose Sandbox API** — allow any skill to request isolated execution
3. **Propose Audit API** — standard structured logging for all skills
4. **Contribute security best practices** to OpenClaw documentation

If OpenClaw adopts these APIs natively, ClawForge's mission is complete. The best security extension is one that eventually becomes unnecessary because the platform absorbed its ideas.
