/**
 * ClawForge — Security & Orchestration Extension for OpenClaw
 * Main entry point for programmatic usage
 */

export { PipelineEngine } from './core/pipeline-engine.js';
export { TrustEngine } from './trust/trust-engine.js';
export { SandboxManager } from './sandbox/sandbox-manager.js';
export { MCPBridge } from './mcp-bridge/bridge.js';

export type {
  Pipeline,
  Step,
  TrustScore,
  TrustConfig,
  TrustTarget,
  TrustDecision,
  SandboxConfig,
  SandboxCapabilities,
  ExecutionContext,
  StepResult,
  AuditEntry,
  AuditFilter,
  MCPServerConfig,
  MCPTool,
  MCPToolResult,
  ClawForgeConfig,
  ValidationResult,
} from './core/types.js';

export type { TrustSource } from './trust/trust-engine.js';
export type { MCPAdapter, HealthStatus } from './mcp-bridge/bridge.js';
export type { Sandbox, SandboxExecutionResult } from './sandbox/sandbox-manager.js';
