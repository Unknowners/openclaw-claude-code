/**
 * ClawForge MCP Bridge
 * Unified interface for Claude Code, OpenClaw, and external MCP servers
 */

import type {
  MCPServerConfig,
  MCPTool,
  MCPToolResult,
} from '../core/types.js';

// ─── Health Status ───────────────────────────────────────────────

export interface HealthStatus {
  server: string;
  status: 'healthy' | 'degraded' | 'down';
  latency_ms: number;
  last_check: Date;
  tools_count: number;
  error?: string;
}

// ─── MCP Adapter Interface ───────────────────────────────────────

export interface MCPAdapter {
  name: string;
  type: MCPServerConfig['type'];

  connect(config: MCPServerConfig): Promise<void>;
  disconnect(): Promise<void>;
  discoverTools(): Promise<MCPTool[]>;
  executeTool(toolName: string, params: Record<string, unknown>): Promise<MCPToolResult>;
  healthCheck(): Promise<HealthStatus>;
}

// ─── MCP Bridge ──────────────────────────────────────────────────

export class MCPBridge {
  private adapters: Map<string, MCPAdapter> = new Map();
  private toolRegistry: Map<string, { server: string; tool: MCPTool }> = new Map();

  /**
   * Registers and connects to MCP server
   */
  async register(config: MCPServerConfig): Promise<void> {
    const adapter = this.createAdapter(config);
    await adapter.connect(config);
    this.adapters.set(config.name, adapter);

    // Auto-discover tools
    const tools = await adapter.discoverTools();
    for (const tool of tools) {
      const fullName = `${config.name}/${tool.name}`;
      this.toolRegistry.set(fullName, { server: config.name, tool });
    }

    console.log(`MCP server "${config.name}" registered with ${tools.length} tools`);
  }

  /**
   * Disconnects MCP server
   */
  async unregister(serverName: string): Promise<void> {
    const adapter = this.adapters.get(serverName);
    if (adapter) {
      await adapter.disconnect();
      this.adapters.delete(serverName);

      // Remove tools
      for (const [key, value] of this.toolRegistry) {
        if (value.server === serverName) {
          this.toolRegistry.delete(key);
        }
      }
    }
  }

  /**
   * Returns all available tools from all servers
   */
  discoverTools(): MCPTool[] {
    return Array.from(this.toolRegistry.values()).map(v => v.tool);
  }

  /**
   * Returns tools of a specific server
   */
  getServerTools(serverName: string): MCPTool[] {
    return Array.from(this.toolRegistry.values())
      .filter(v => v.server === serverName)
      .map(v => v.tool);
  }

  /**
   * Executes tool through bridge
   * @param toolId - "server-name/tool-name"
   */
  async executeTool(
    toolId: string,
    params: Record<string, unknown>
  ): Promise<MCPToolResult> {
    const entry = this.toolRegistry.get(toolId);
    if (!entry) {
      return {
        success: false,
        output: null,
        error: `Tool not found: ${toolId}`,
        duration_ms: 0,
      };
    }

    const adapter = this.adapters.get(entry.server);
    if (!adapter) {
      return {
        success: false,
        output: null,
        error: `Server not connected: ${entry.server}`,
        duration_ms: 0,
      };
    }

    const startTime = Date.now();
    try {
      const result = await adapter.executeTool(entry.tool.name, params);
      return {
        ...result,
        duration_ms: Date.now() - startTime,
      };
    } catch (error) {
      return {
        success: false,
        output: null,
        error: error instanceof Error ? error.message : String(error),
        duration_ms: Date.now() - startTime,
      };
    }
  }

  /**
   * Checks health of all servers
   */
  async healthCheck(): Promise<Map<string, HealthStatus>> {
    const results = new Map<string, HealthStatus>();

    const checks = await Promise.allSettled(
      Array.from(this.adapters.entries()).map(async ([name, adapter]) => {
        return { name, status: await adapter.healthCheck() };
      })
    );

    for (const check of checks) {
      if (check.status === 'fulfilled') {
        results.set(check.value.name, check.value.status);
      }
    }

    return results;
  }

  /**
   * Graceful shutdown — disconnects all servers
   */
  async shutdown(): Promise<void> {
    for (const [name] of this.adapters) {
      await this.unregister(name);
    }
  }

  // ─── Private helpers ─────────────────────────────────────────

  private createAdapter(config: MCPServerConfig): MCPAdapter {
    switch (config.type) {
      case 'builtin':
        return new ClaudeCodeAdapter();
      case 'external':
        return new ExternalMCPAdapter();
      case 'http':
        return new HTTPMCPAdapter();
      default:
        throw new Error(`Unknown MCP server type: ${config.type}`);
    }
  }
}

// ─── Built-in Adapters (stubs) ───────────────────────────────────

class ClaudeCodeAdapter implements MCPAdapter {
  name = 'claude-code';
  type = 'builtin' as const;

  async connect(_config: MCPServerConfig): Promise<void> {
    // TODO: Initialize Claude Code SDK connection
  }

  async disconnect(): Promise<void> {}

  async discoverTools(): Promise<MCPTool[]> {
    // TODO: Return Claude Code's built-in tools
    return [
      {
        server: 'claude-code',
        name: 'analyze-repo',
        description: 'Analyze repository structure and code quality',
        input_schema: { type: 'object', properties: { path: { type: 'string' } } },
      },
      {
        server: 'claude-code',
        name: 'code-review',
        description: 'Perform AI-powered code review',
        input_schema: { type: 'object', properties: { path: { type: 'string' }, context: { type: 'string' } } },
      },
      {
        server: 'claude-code',
        name: 'generate-document',
        description: 'Generate documentation from code',
        input_schema: { type: 'object', properties: { template: { type: 'string' }, context: { type: 'string' } } },
      },
    ];
  }

  async executeTool(toolName: string, params: Record<string, unknown>): Promise<MCPToolResult> {
    // TODO: Execute via Claude Code SDK
    return { success: true, output: { placeholder: true, tool: toolName }, duration_ms: 0 };
  }

  async healthCheck(): Promise<HealthStatus> {
    return { server: 'claude-code', status: 'healthy', latency_ms: 0, last_check: new Date(), tools_count: 3 };
  }
}

class ExternalMCPAdapter implements MCPAdapter {
  name = 'external';
  type = 'external' as const;

  async connect(_config: MCPServerConfig): Promise<void> {
    // TODO: Connect to external MCP server via stdio/SSE
  }

  async disconnect(): Promise<void> {}
  async discoverTools(): Promise<MCPTool[]> { return []; }
  async executeTool(_toolName: string, _params: Record<string, unknown>): Promise<MCPToolResult> {
    return { success: false, output: null, error: 'Not implemented', duration_ms: 0 };
  }
  async healthCheck(): Promise<HealthStatus> {
    return { server: 'external', status: 'down', latency_ms: 0, last_check: new Date(), tools_count: 0 };
  }
}

class HTTPMCPAdapter implements MCPAdapter {
  name = 'http';
  type = 'http' as const;

  async connect(_config: MCPServerConfig): Promise<void> {
    // TODO: Connect to HTTP-based MCP server
  }

  async disconnect(): Promise<void> {}
  async discoverTools(): Promise<MCPTool[]> { return []; }
  async executeTool(_toolName: string, _params: Record<string, unknown>): Promise<MCPToolResult> {
    return { success: false, output: null, error: 'Not implemented', duration_ms: 0 };
  }
  async healthCheck(): Promise<HealthStatus> {
    return { server: 'http', status: 'down', latency_ms: 0, last_check: new Date(), tools_count: 0 };
  }
}
