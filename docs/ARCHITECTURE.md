# ClawForge — Technical Architecture

> ClawForge is an **extension** that installs as a standard OpenClaw skill.
> It adds a middleware layer between OpenClaw's skill runtime and actual execution.
> Nothing in OpenClaw's core is modified or replaced.

## System Overview

### Where ClawForge sits in the OpenClaw stack

```
┌─────────────────────────────────────────────────────┐
│                 OpenClaw (unchanged)                  │
│  ┌─────────────┐  ┌──────────┐  ┌───────────────┐  │
│  │ Agent Core  │  │ ClawHub  │  │ Messaging     │  │
│  │             │  │          │  │ (TG, Slack..) │  │
│  └──────┬──────┘  └──────────┘  └───────────────┘  │
│         │                                            │
│         │  Skill execution request                   │
│         ▼                                            │
│  ┌─────────────────────────────────────────────┐    │
│  │         ClawForge Extension Layer            │    │
│  │         (installed as OpenClaw skill)         │    │
│  │                                               │    │
│  │  intercepts → checks → wraps → logs → routes │    │
│  └──────────────────┬──────────────────────────┘    │
│                     │                                │
│         ┌───────────┼───────────┐                   │
│         ▼           ▼           ▼                   │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐            │
│  │ Original │ │ Claude   │ │ External │            │
│  │ OpenClaw │ │ Code SDK │ │ MCP      │            │
│  │ Skills   │ │          │ │ Servers  │            │
│  └──────────┘ └──────────┘ └──────────┘            │
└─────────────────────────────────────────────────────┘
```

### Detailed internal architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        User / CI / OpenClaw                      │
│                              │                                   │
│                    ┌─────────▼─────────┐                        │
│                    │   ClawForge CLI    │                        │
│                    │   / Skill Entry    │                        │
│                    └─────────┬─────────┘                        │
│                              │                                   │
│              ┌───────────────▼───────────────┐                  │
│              │       Config Manager           │                  │
│              │  (clawforge.yaml + schema)     │                  │
│              └───────────────┬───────────────┘                  │
│                              │                                   │
│         ┌────────────────────▼────────────────────┐             │
│         │           Pipeline Engine                │             │
│         │  ┌────────┐ ┌─────────┐ ┌────────────┐ │             │
│         │  │ Parser │ │ Scheduler│ │ Expression │ │             │
│         │  │ (YAML) │ │ (DAG)   │ │ Evaluator  │ │             │
│         │  └────────┘ └─────────┘ └────────────┘ │             │
│         └────────────────────┬────────────────────┘             │
│                              │                                   │
│    ┌─────────────────────────▼─────────────────────────┐        │
│    │              Execution Layer                        │        │
│    │                                                     │        │
│    │  ┌──────────────┐  ┌──────────┐  ┌──────────────┐ │        │
│    │  │ Trust Engine  │  │ Sandbox  │  │ Audit Logger │ │        │
│    │  │              │  │ Manager  │  │              │ │        │
│    │  │ - Score calc │  │          │  │ - Structured │ │        │
│    │  │ - Policy     │  │ - Docker │  │   JSON logs  │ │        │
│    │  │   enforce    │  │ - gVisor │  │ - Cost track │ │        │
│    │  │ - Blocklist  │  │ - Process│  │ - Export     │ │        │
│    │  └──────────────┘  └──────────┘  └──────────────┘ │        │
│    └─────────────────────────┬─────────────────────────┘        │
│                              │                                   │
│    ┌─────────────────────────▼─────────────────────────┐        │
│    │              MCP Bridge Layer                       │        │
│    │                                                     │        │
│    │  ┌──────────┐  ┌───────────┐  ┌────────────────┐  │        │
│    │  │ Claude   │  │ OpenClaw  │  │ External MCP   │  │        │
│    │  │ Code SDK │  │ Agent API │  │ Servers        │  │        │
│    │  │          │  │           │  │                │  │        │
│    │  │ - Sonnet │  │ - Skills  │  │ - GitHub       │  │        │
│    │  │ - Opus   │  │ - Tasks   │  │ - Postgres     │  │        │
│    │  │ - Haiku  │  │ - Messages│  │ - Notion       │  │        │
│    │  └──────────┘  └───────────┘  │ - Custom       │  │        │
│    │                                └────────────────┘  │        │
│    └────────────────────────────────────────────────────┘        │
└─────────────────────────────────────────────────────────────────┘
```

## Module Breakdown

### 1. CLI (`src/cli/`)

User entry point. Also serves as an adapter for the OpenClaw skill API.

```typescript
// src/cli/index.ts
interface CLICommands {
  init(name: string, options: InitOptions): Promise<void>;
  run(pipelineFile: string, options: RunOptions): Promise<PipelineResult>;
  validate(pipelineFile: string): Promise<ValidationResult>;
  audit(options: AuditQueryOptions): Promise<AuditEntry[]>;
  tools: {
    list(options: ToolListOptions): Promise<Tool[]>;
    verify(toolId: string): Promise<TrustScore>;
  };
  trust: {
    score(skillId: string): Promise<TrustScore>;
    block(skillId: string, reason: string): Promise<void>;
    allow(skillId: string): Promise<void>;
  };
}
```

### 2. Core — Pipeline Engine (`src/core/`)

The heart of the system. Parses YAML, builds dependency DAG, orchestrates execution.

```typescript
// src/core/pipeline-engine.ts
interface PipelineEngine {
  // Parse YAML to internal representation
  parse(yaml: string): Pipeline;

  // Validate pipeline structure & references
  validate(pipeline: Pipeline): ValidationResult;

  // Build dependency graph
  buildDAG(pipeline: Pipeline): DAG<Step>;

  // Execute pipeline with all safety layers
  execute(pipeline: Pipeline, context: ExecutionContext): AsyncGenerator<StepResult>;

  // Cancel running pipeline
  cancel(runId: string): Promise<void>;
}

// src/core/expression-evaluator.ts
interface ExpressionEvaluator {
  // Evaluate ${{ ... }} expressions
  evaluate(expr: string, context: StepContext): any;

  // Register custom functions
  registerFunction(name: string, fn: ExprFunction): void;
}

// src/core/config-manager.ts
interface ConfigManager {
  // Load and merge configs (global + project + pipeline)
  load(projectPath: string): ClawForgeConfig;

  // Validate config against schema
  validate(config: ClawForgeConfig): ValidationResult;

  // Get effective config for a step
  getStepConfig(config: ClawForgeConfig, stepId: string): StepConfig;
}
```

### 3. Trust Engine (`src/trust/`)

Calculates trust score and makes allow/block decisions.

```typescript
// src/trust/trust-engine.ts
interface TrustEngine {
  // Calculate trust score for a skill/tool
  score(target: TrustTarget): Promise<TrustScore>;

  // Check if action is allowed by policy
  evaluate(action: AgentAction, policy: TrustPolicy): TrustDecision;

  // Update trust data from sources
  sync(sources: TrustSource[]): Promise<void>;
}

interface TrustScore {
  overall: number;           // 0.0 - 1.0
  factors: {
    source_verification: number;
    code_analysis: number;
    community_reputation: number;
    dependency_audit: number;
    update_recency: number;
  };
  level: 'blocked' | 'risky' | 'moderate' | 'trusted' | 'verified';
  reasons: string[];
  cached_at: Date;
  expires_at: Date;
}

// Trust data providers
interface TrustSource {
  name: string;
  fetch(target: TrustTarget): Promise<TrustData>;
}

// Built-in sources: ClawHub, VirusTotal, Snyk, community votes
```

### 4. Sandbox Manager (`src/sandbox/`)

Provides isolated execution with controlled capabilities.

```typescript
// src/sandbox/sandbox-manager.ts
interface SandboxManager {
  // Create sandbox for step execution
  create(config: SandboxConfig): Promise<Sandbox>;

  // Execute action in sandbox
  execute(sandbox: Sandbox, action: AgentAction): Promise<ActionResult>;

  // Cleanup sandbox after execution
  destroy(sandbox: Sandbox): Promise<void>;
}

interface SandboxConfig {
  level: 0 | 1 | 2 | 3;
  capabilities: {
    filesystem: {
      read: string[];
      write: string[];
      deny: string[];
    };
    network: {
      allow: string[];
      deny: string[];
    };
    process: {
      max_cpu: string;
      max_memory: string;
      max_time: string;
    };
  };
}
```

### 5. Audit Logger (`src/core/audit-logger.ts`)

Structured logging of every action for compliance and debugging.

```typescript
// src/core/audit-logger.ts
interface AuditLogger {
  // Log step execution
  log(entry: AuditEntry): Promise<void>;

  // Query audit log
  query(filter: AuditFilter): Promise<AuditEntry[]>;

  // Export audit log
  export(format: 'json' | 'csv' | 'parquet', filter: AuditFilter): Promise<Buffer>;

  // Calculate cost summary
  costSummary(filter: AuditFilter): Promise<CostSummary>;
}

interface AuditEntry {
  id: string;
  timestamp: Date;
  pipeline: string;
  run_id: string;
  step_id: string;
  agent: string;
  action: string;
  trust_score: number;
  sandbox_level: number;
  input_hash: string;
  output_hash: string;
  duration_ms: number;
  status: 'success' | 'failed' | 'blocked' | 'skipped' | 'timeout';
  error?: string;
  tokens_used: { input: number; output: number };
  cost_usd: number;
}
```

### 6. MCP Bridge (`src/mcp-bridge/`)

Unified interface to various AI backends and MCP servers.

```typescript
// src/mcp-bridge/bridge.ts
interface MCPBridge {
  // Register MCP server
  register(server: MCPServerConfig): Promise<void>;

  // Discover tools from all servers
  discoverTools(): Promise<Tool[]>;

  // Execute tool through bridge
  executeTool(serverId: string, toolName: string, params: any): Promise<ToolResult>;

  // Health check
  healthCheck(): Promise<Map<string, HealthStatus>>;
}

// src/mcp-bridge/adapters/claude-code.ts
// src/mcp-bridge/adapters/openclaw.ts
// src/mcp-bridge/adapters/external-mcp.ts
```

## Data Flow

```
User runs: clawforge run pipeline.yaml
│
├─ 1. Config Manager loads clawforge.yaml + pipeline.yaml
│     └─ Validates against JSON Schema
│
├─ 2. Pipeline Engine parses steps
│     └─ Builds DAG from depends_on
│
├─ 3. For each step (topological order):
│     │
│     ├─ 3a. Trust Engine evaluates agent/tool
│     │     ├─ Score >= min_score → proceed
│     │     └─ Score < min_score → block + audit
│     │
│     ├─ 3b. Expression Evaluator resolves ${{ }}
│     │
│     ├─ 3c. Sandbox Manager creates environment
│     │
│     ├─ 3d. MCP Bridge executes action
│     │     └─ Routes to correct backend
│     │
│     ├─ 3e. Audit Logger records everything
│     │
│     └─ 3f. Result → next step's context
│
└─ 4. Final output + audit summary
```

## Technology Stack

| Component | Technology | Rationale |
|---|---|---|
| Runtime | Node.js 20+ / Bun | OpenClaw native ecosystem |
| Language | TypeScript 5+ | Type safety, DX |
| Config | YAML + JSON Schema | Human-readable, IDE support |
| CLI | Commander.js | Industry standard |
| Sandbox L1 | Node.js Worker Threads | Lightweight isolation |
| Sandbox L2 | Docker API | Standard container isolation |
| Sandbox L3 | gVisor / Firecracker | Maximum security |
| Audit Storage | SQLite (local) / PostgreSQL (team) | Zero-config → scalable |
| MCP Protocol | @modelcontextprotocol/sdk | Official MCP SDK |
| Testing | Vitest | Fast, TS-native |
| Packaging | npm + ClawHub | Dual distribution |

## Extension Points

ClawForge is designed as an **extensible addon** with extension points:

```typescript
// Custom trust source
clawforge.trust.registerSource({
  name: 'my-company-policy',
  fetch: async (target) => {
    // Check against internal policy DB
    return { score: 0.9, reason: 'approved' };
  }
});

// Custom sandbox provider
clawforge.sandbox.registerProvider({
  name: 'kubernetes',
  create: async (config) => {
    // Create K8s pod with resource limits
  }
});

// Custom audit backend
clawforge.audit.registerBackend({
  name: 'elasticsearch',
  log: async (entry) => {
    // Send to ELK stack
  }
});

// Custom MCP adapter
clawforge.mcp.registerAdapter({
  name: 'my-internal-llm',
  execute: async (tool, params) => {
    // Route to internal LLM API
  }
});
```

## Security Model

See [SECURITY.md](SECURITY.md) for the full threat model and mitigations.
