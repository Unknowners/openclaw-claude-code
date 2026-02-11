/**
 * ClawForge Core Types
 * Central types used throughout the project
 */

// ─── Pipeline Types ──────────────────────────────────────────────

export interface Pipeline {
  name: string;
  version: string;
  description?: string;
  trust: TrustConfig;
  env?: Record<string, string>;
  steps: Step[];
}

export interface Step {
  id: string;
  agent: AgentType;
  action: string;
  params?: Record<string, unknown>;
  depends_on?: string[];
  condition?: string;
  on_fail?: FailureStrategy;
  retry?: RetryConfig;
  timeout?: string;
  sandbox?: SandboxConfig;
}

export type AgentType = 'claude-code' | 'openclaw' | 'custom';
export type FailureStrategy = 'skip' | 'stop' | 'retry';

export interface RetryConfig {
  max: number;
  delay: string;
}

// ─── Trust Types ─────────────────────────────────────────────────

export interface TrustConfig {
  min_score: number;
  sandbox: boolean;
  audit: boolean;
  allowed_actions?: string[];
}

export interface TrustScore {
  overall: number;
  factors: TrustFactors;
  level: TrustLevel;
  reasons: string[];
  cached_at: Date;
  expires_at: Date;
}

export interface TrustFactors {
  source_verification: number;
  code_analysis: number;
  community_reputation: number;
  dependency_audit: number;
  update_recency: number;
}

export type TrustLevel = 'blocked' | 'risky' | 'moderate' | 'trusted' | 'verified';

export interface TrustTarget {
  type: 'skill' | 'mcp-server' | 'dependency';
  id: string;
  source?: string;
  version?: string;
}

export type TrustDecision = {
  allowed: boolean;
  score: TrustScore;
  reason: string;
  required_sandbox_level?: number;
};

// ─── Sandbox Types ───────────────────────────────────────────────

export interface SandboxConfig {
  level: SandboxLevel;
  capabilities?: SandboxCapabilities;
}

export type SandboxLevel = 0 | 1 | 2 | 3;

export interface SandboxCapabilities {
  filesystem?: {
    read: string[];
    write: string[];
    deny: string[];
  };
  network?: {
    allow: string[];
    deny: string[];
  };
  process?: {
    max_cpu: string;
    max_memory: string;
    max_time: string;
    max_open_files?: number;
    allow_exec?: boolean;
  };
}

// ─── Execution Types ─────────────────────────────────────────────

export interface ExecutionContext {
  pipeline: Pipeline;
  run_id: string;
  started_at: Date;
  env: Record<string, string>;
  step_results: Map<string, StepResult>;
}

export interface StepResult {
  step_id: string;
  status: StepStatus;
  output: unknown;
  error?: string;
  started_at: Date;
  finished_at: Date;
  duration_ms: number;
  trust_score: number;
  tokens_used: TokenUsage;
  cost_usd: number;
}

export type StepStatus = 'pending' | 'running' | 'success' | 'failed' | 'blocked' | 'skipped' | 'timeout';

export interface TokenUsage {
  input: number;
  output: number;
}

// ─── Audit Types ─────────────────────────────────────────────────

export interface AuditEntry {
  id: string;
  timestamp: Date;
  pipeline: string;
  run_id: string;
  step_id: string;
  agent: AgentType;
  action: string;
  trust_score: number;
  sandbox_level: SandboxLevel;
  input_hash: string;
  output_hash: string;
  duration_ms: number;
  status: StepStatus;
  error?: string;
  tokens_used: TokenUsage;
  cost_usd: number;
}

export interface AuditFilter {
  pipeline?: string;
  run_id?: string;
  step_id?: string;
  status?: StepStatus;
  since?: Date;
  until?: Date;
  min_cost?: number;
  max_cost?: number;
}

export interface CostSummary {
  total_usd: number;
  total_tokens: TokenUsage;
  by_model: Record<string, { cost_usd: number; tokens: TokenUsage }>;
  by_pipeline: Record<string, { cost_usd: number; runs: number }>;
}

// ─── MCP Bridge Types ────────────────────────────────────────────

export interface MCPServerConfig {
  name: string;
  type: 'builtin' | 'external' | 'http';
  url?: string;
  config?: Record<string, unknown>;
  auth?: MCPAuth;
}

export interface MCPAuth {
  type: 'bearer' | 'api-key' | 'basic';
  token?: string;
  username?: string;
  password?: string;
}

export interface MCPTool {
  server: string;
  name: string;
  description: string;
  input_schema: Record<string, unknown>;
}

export interface MCPToolResult {
  success: boolean;
  output: unknown;
  error?: string;
  duration_ms: number;
}

// ─── Config Types ────────────────────────────────────────────────

export interface ClawForgeConfig {
  trust: {
    default_min_score: number;
    auto_block_below: number;
    require_sandbox_below: number;
    sources: string[];
    custom_rules?: TrustRule[];
  };
  sandbox: {
    default_level: SandboxLevel;
    defaults: SandboxCapabilities;
  };
  mcp: {
    servers: MCPServerConfig[];
  };
  audit: {
    enabled: boolean;
    backend: 'file' | 'sqlite' | 'postgresql';
    path?: string;
    connection?: string;
  };
}

export interface TrustRule {
  pattern: string;
  min_score?: number;
  max_sandbox_level?: SandboxLevel;
  block?: boolean;
}

// ─── Validation Types ────────────────────────────────────────────

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
}

export interface ValidationError {
  path: string;
  message: string;
  code: string;
}

export interface ValidationWarning {
  path: string;
  message: string;
  suggestion?: string;
}
