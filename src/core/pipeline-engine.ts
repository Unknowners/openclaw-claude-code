/**
 * ClawForge Pipeline Engine
 * Parses YAML, builds DAG, orchestrates step execution
 */

import { parse as parseYAML } from 'yaml';
import type {
  Pipeline,
  Step,
  ExecutionContext,
  StepResult,
  ValidationResult,
  ValidationError,
  ValidationWarning,
} from './types.js';

/**
 * Directed Acyclic Graph for step dependencies
 */
class DAG<T extends { id: string; depends_on?: string[] }> {
  private nodes: Map<string, T> = new Map();
  private edges: Map<string, Set<string>> = new Map();

  add(node: T): void {
    this.nodes.set(node.id, node);
    if (!this.edges.has(node.id)) {
      this.edges.set(node.id, new Set());
    }
    for (const dep of node.depends_on ?? []) {
      this.edges.get(node.id)!.add(dep);
    }
  }

  /**
   * Topological sort — returns steps in execution order
   * Steps without dependencies come first
   */
  topologicalSort(): T[][] {
    const inDegree = new Map<string, number>();
    const reverseEdges = new Map<string, Set<string>>();

    for (const [id] of this.nodes) {
      inDegree.set(id, 0);
      reverseEdges.set(id, new Set());
    }

    for (const [id, deps] of this.edges) {
      inDegree.set(id, deps.size);
      for (const dep of deps) {
        reverseEdges.get(dep)?.add(id);
      }
    }

    const levels: T[][] = [];
    const queue: string[] = [];

    // Start with nodes that have no dependencies
    for (const [id, degree] of inDegree) {
      if (degree === 0) queue.push(id);
    }

    while (queue.length > 0) {
      const level: T[] = [];
      const nextQueue: string[] = [];

      for (const id of queue) {
        const node = this.nodes.get(id);
        if (node) level.push(node);

        for (const dependent of reverseEdges.get(id) ?? []) {
          const newDegree = (inDegree.get(dependent) ?? 1) - 1;
          inDegree.set(dependent, newDegree);
          if (newDegree === 0) nextQueue.push(dependent);
        }
      }

      if (level.length > 0) levels.push(level);
      queue.length = 0;
      queue.push(...nextQueue);
    }

    return levels;
  }

  /**
   * Detect cycles in the graph
   */
  hasCycle(): boolean {
    const visited = new Set<string>();
    const stack = new Set<string>();

    const dfs = (id: string): boolean => {
      visited.add(id);
      stack.add(id);

      for (const dep of this.edges.get(id) ?? []) {
        if (!visited.has(dep)) {
          if (dfs(dep)) return true;
        } else if (stack.has(dep)) {
          return true;
        }
      }

      stack.delete(id);
      return false;
    };

    for (const [id] of this.nodes) {
      if (!visited.has(id)) {
        if (dfs(id)) return true;
      }
    }

    return false;
  }
}

/**
 * Main Pipeline Engine class
 */
export class PipelineEngine {
  /**
   * Parses YAML string into Pipeline object
   */
  parse(yamlContent: string): Pipeline {
    const raw = parseYAML(yamlContent);
    return raw as Pipeline;
  }

  /**
   * Validates pipeline structure
   */
  validate(pipeline: Pipeline): ValidationResult {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    // Required fields
    if (!pipeline.name) {
      errors.push({ path: 'name', message: 'Pipeline name is required', code: 'MISSING_NAME' });
    }
    if (!pipeline.version) {
      errors.push({ path: 'version', message: 'Pipeline version is required', code: 'MISSING_VERSION' });
    }
    if (!pipeline.steps || pipeline.steps.length === 0) {
      errors.push({ path: 'steps', message: 'At least one step is required', code: 'EMPTY_STEPS' });
    }

    // Validate steps
    const stepIds = new Set<string>();
    for (const step of pipeline.steps ?? []) {
      // Unique IDs
      if (stepIds.has(step.id)) {
        errors.push({
          path: `steps.${step.id}`,
          message: `Duplicate step ID: ${step.id}`,
          code: 'DUPLICATE_STEP_ID',
        });
      }
      stepIds.add(step.id);

      // Valid depends_on references
      for (const dep of step.depends_on ?? []) {
        if (!pipeline.steps.some(s => s.id === dep)) {
          errors.push({
            path: `steps.${step.id}.depends_on`,
            message: `Unknown dependency: ${dep}`,
            code: 'UNKNOWN_DEPENDENCY',
          });
        }
      }

      // Self-dependency
      if (step.depends_on?.includes(step.id)) {
        errors.push({
          path: `steps.${step.id}.depends_on`,
          message: `Step cannot depend on itself`,
          code: 'SELF_DEPENDENCY',
        });
      }
    }

    // Check for cycles
    const dag = this.buildDAG(pipeline);
    if (dag.hasCycle()) {
      errors.push({
        path: 'steps',
        message: 'Pipeline contains circular dependencies',
        code: 'CIRCULAR_DEPENDENCY',
      });
    }

    // Warnings
    if (!pipeline.trust?.sandbox) {
      warnings.push({
        path: 'trust.sandbox',
        message: 'Sandbox is disabled — consider enabling for security',
        suggestion: 'Set trust.sandbox: true',
      });
    }

    if (!pipeline.trust?.audit) {
      warnings.push({
        path: 'trust.audit',
        message: 'Audit logging is disabled',
        suggestion: 'Set trust.audit: true for compliance',
      });
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Builds DAG from pipeline steps
   */
  buildDAG(pipeline: Pipeline): DAG<Step> {
    const dag = new DAG<Step>();
    for (const step of pipeline.steps) {
      dag.add(step);
    }
    return dag;
  }

  /**
   * Executes pipeline with all security layers
   * Returns AsyncGenerator for streaming results
   */
  async *execute(
    pipeline: Pipeline,
    context: ExecutionContext
  ): AsyncGenerator<StepResult> {
    const dag = this.buildDAG(pipeline);
    const levels = dag.topologicalSort();

    for (const level of levels) {
      // Steps at the same level can be executed in parallel
      const results = await Promise.allSettled(
        level.map(step => this.executeStep(step, context))
      );

      for (let i = 0; i < results.length; i++) {
        const result = results[i];
        const step = level[i];

        if (result.status === 'fulfilled') {
          context.step_results.set(step.id, result.value);
          yield result.value;
        } else {
          const errorResult: StepResult = {
            step_id: step.id,
            status: 'failed',
            output: null,
            error: result.reason?.message ?? 'Unknown error',
            started_at: new Date(),
            finished_at: new Date(),
            duration_ms: 0,
            trust_score: 0,
            tokens_used: { input: 0, output: 0 },
            cost_usd: 0,
          };

          context.step_results.set(step.id, errorResult);
          yield errorResult;

          // Handle failure strategy
          if (step.on_fail === 'stop') {
            return;
          }
        }
      }
    }
  }

  /**
   * Executes a single pipeline step
   * TODO: Integration with Trust Engine, Sandbox, MCP Bridge
   */
  private async executeStep(
    step: Step,
    context: ExecutionContext
  ): Promise<StepResult> {
    const startedAt = new Date();

    // TODO: Trust Engine check
    // TODO: Expression evaluation
    // TODO: Sandbox creation
    // TODO: MCP Bridge execution
    // TODO: Audit logging

    // Placeholder for MVP
    return {
      step_id: step.id,
      status: 'success',
      output: { message: `Step ${step.id} executed (placeholder)` },
      started_at: startedAt,
      finished_at: new Date(),
      duration_ms: Date.now() - startedAt.getTime(),
      trust_score: 1.0,
      tokens_used: { input: 0, output: 0 },
      cost_usd: 0,
    };
  }
}
