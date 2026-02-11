# ClawForge — Security Model

## Threat Landscape

The OpenClaw ecosystem faces real security threats:

- **12% of skills on ClawHub contain malicious code** (Snyk ToxicSkills, Feb 2026)
- **341 malicious skills out of 2,857** detected on ClawHub
- **36% of agent skills have security flaws** (1,467 vulnerable payloads)
- Absence of code signing, sandboxing by default, and author verification

ClawForge is designed as a **security-first** framework to counter these threats.

---

## Threat Model

### T1: Malicious Skills
**Threat**: Skill executes malicious code (exfiltration, ransomware, crypto mining).
**Mitigation**: Trust scoring + sandbox + code analysis before execution.

### T2: Supply Chain Attacks
**Threat**: Skill dependency contains a backdoor.
**Mitigation**: Dependency audit as a trust score factor + lockfile verification.

### T3: Prompt Injection
**Threat**: Input data manipulates AI agent to perform undesired actions.
**Mitigation**: Sandbox capabilities limit possible actions regardless of the prompt.

### T4: Data Exfiltration
**Threat**: Agent sends sensitive data to external server.
**Mitigation**: Network capabilities (whitelist) + audit log of network requests.

### T5: Privilege Escalation
**Threat**: Agent gains access to resources beyond permitted scope.
**Mitigation**: Sandbox level 2-3 + filesystem/network capabilities.

### T6: Audit Evasion
**Threat**: Malicious code attempts to bypass or tamper with audit log.
**Mitigation**: Append-only audit log + integrity checksums + external backup.

---

## Defense in Depth

```
Layer 1: Trust Scoring
  │  Blocks known malicious skills BEFORE execution
  ▼
Layer 2: Sandbox Isolation
  │  Restricts capabilities even if skill passes trust check
  ▼
Layer 3: Capability Model
  │  Minimum privileges: only what is explicitly allowed
  ▼
Layer 4: Audit Trail
  │  Logs EVERYTHING for post-mortem analysis
  ▼
Layer 5: Anomaly Detection (roadmap)
     Automatic detection of suspicious behavior
```

---

## Trust Scoring Details

### Source Verification (weight: 0.3)

```
Verified publisher on ClawHub     → +1.0
GitHub account > 1 year            → +0.7
GitHub account > 6 months          → +0.5
GitHub account > 1 month           → +0.3
New account (< 1 month)            → +0.1
No source repository               → +0.0
```

### Code Analysis (weight: 0.25)

Static code analysis for:
- Network requests to unknown hosts
- Access to sensitive files (~/.ssh, ~/.aws, .env)
- Execution of shell commands
- Obfuscated code (Base64, eval, etc.)
- Known malware signatures (VirusTotal)

### Community Reputation (weight: 0.2)

```
Stars > 100    → +0.8
Stars > 10     → +0.5
Positive reviews > 5    → +0.3
Reports of abuse        → -0.5 per report
Confirmed malicious     → -1.0 (auto-block)
```

### Dependency Audit (weight: 0.15)

- npm audit / pip audit results
- Known CVEs in dependencies
- Number of dependencies (fewer = better)
- Lockfile presence

### Update Recency (weight: 0.1)

```
Updated < 1 month ago   → +1.0
Updated < 3 months ago  → +0.7
Updated < 6 months ago  → +0.4
Updated > 1 year ago    → +0.1
```

---

## Sandbox Security

### Level 1: Basic (Process Isolation)

- Node.js Worker Thread
- Limited filesystem access (via vm2/isolated-vm)
- No network access
- Fastest, least secure

### Level 2: Standard (Container Isolation)

- Docker container with restrictions
- Seccomp profile (block dangerous syscalls)
- AppArmor/SELinux profile
- Network namespace with whitelist
- Resource limits (CPU, memory, time)

### Level 3: Strict (MicroVM Isolation)

- gVisor or Firecracker microVM
- Full kernel isolation
- Minimal root filesystem
- Most secure, slowest

### Capability Defaults

```yaml
# Default capabilities (can be overridden per step)
sandbox:
  defaults:
    filesystem:
      read: [./]                  # Project root only
      write: [./output]           # Output directory only
      deny:
        - "~/.ssh/**"
        - "~/.aws/**"
        - "~/.config/**"
        - "**/.env*"
        - "**/credentials*"
        - "**/secrets*"
    network:
      allow: []                   # Nothing by default
      deny: ["*"]                 # Block all
    process:
      max_cpu: "1"
      max_memory: "256Mi"
      max_time: "2m"
      max_open_files: 100
      allow_exec: false           # No child processes
```

---

## Reporting Vulnerabilities

If you discover a vulnerability in ClawForge:

1. **DO NOT** create a public Issue
2. Write to security@clawforge.dev (TBD)
3. We will respond within 48 hours
4. After the fix, you will receive credit in the release notes

---

## Compliance

ClawForge audit trail is designed for compliance with:

- **SOC 2 Type II**: Complete log of access and actions
- **GDPR**: Ability to delete/export audit data
- **ISO 27001**: Risk-based access control through trust scoring
- **HIPAA** (roadmap): Encrypted audit logs + BAA support
