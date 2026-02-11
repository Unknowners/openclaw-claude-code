#!/usr/bin/env node
/**
 * ClawForge CLI
 * Entry point for command line and OpenClaw skill
 */

import { Command } from 'commander';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { PipelineEngine } from '../core/pipeline-engine.js';
import type { ExecutionContext } from '../core/types.js';

const program = new Command();
const engine = new PipelineEngine();

program
  .name('clawforge')
  .description('Security & Orchestration Extension for OpenClaw')
  .version('0.1.0');

// ─── init ────────────────────────────────────────────────────────

program
  .command('init <name>')
  .description('Initialize a new ClawForge project')
  .option('-t, --template <template>', 'Pipeline template', 'basic')
  .action(async (name: string, options: { template: string }) => {
    console.log(`\n🔧 Initializing ClawForge project: ${name}\n`);
    console.log(`  Template: ${options.template}`);
    console.log(`  Creating project structure...`);
    // TODO: Scaffold project from template
    console.log(`\n✅ Project created! Run 'cd ${name} && clawforge run pipeline.yaml'\n`);
  });

// ─── run ─────────────────────────────────────────────────────────

program
  .command('run <pipeline>')
  .description('Run a pipeline YAML file')
  .option('--dry-run', 'Validate and show execution plan without running')
  .option('--no-sandbox', 'Disable sandbox (not recommended)')
  .option('--no-audit', 'Disable audit logging')
  .option('-v, --verbose', 'Verbose output')
  .action(async (pipelineFile: string, options: Record<string, unknown>) => {
    const filePath = resolve(pipelineFile);
    const yamlContent = readFileSync(filePath, 'utf-8');
    const pipeline = engine.parse(yamlContent);

    // Validate
    const validation = engine.validate(pipeline);
    if (!validation.valid) {
      console.error('\n❌ Pipeline validation failed:\n');
      for (const err of validation.errors) {
        console.error(`  [${err.code}] ${err.path}: ${err.message}`);
      }
      process.exit(1);
    }

    for (const warn of validation.warnings) {
      console.warn(`  ⚠️  ${warn.path}: ${warn.message}`);
      if (warn.suggestion) console.warn(`     → ${warn.suggestion}`);
    }

    if (options.dryRun) {
      console.log('\n📋 Execution plan (dry run):\n');
      const dag = engine.buildDAG(pipeline);
      const levels = dag.topologicalSort();
      for (let i = 0; i < levels.length; i++) {
        console.log(`  Level ${i + 1}:`);
        for (const step of levels[i]) {
          const deps = step.depends_on?.join(', ') || 'none';
          console.log(`    → ${step.id} (agent: ${step.agent}, action: ${step.action}, deps: ${deps})`);
        }
      }
      return;
    }

    // Execute
    console.log(`\n🚀 Running pipeline: ${pipeline.name} v${pipeline.version}\n`);

    const context: ExecutionContext = {
      pipeline,
      run_id: crypto.randomUUID(),
      started_at: new Date(),
      env: { ...process.env, ...(pipeline.env ?? {}) } as Record<string, string>,
      step_results: new Map(),
    };

    for await (const result of engine.execute(pipeline, context)) {
      const icon = result.status === 'success' ? '✅' :
                   result.status === 'failed' ? '❌' :
                   result.status === 'blocked' ? '🚫' :
                   result.status === 'skipped' ? '⏭️' : '⏳';

      console.log(`  ${icon} ${result.step_id} — ${result.status} (${result.duration_ms}ms)`);

      if (result.error && options.verbose) {
        console.error(`     Error: ${result.error}`);
      }
    }

    console.log('\n✨ Pipeline completed.\n');
  });

// ─── validate ────────────────────────────────────────────────────

program
  .command('validate <pipeline>')
  .description('Validate a pipeline YAML file')
  .action((pipelineFile: string) => {
    const filePath = resolve(pipelineFile);
    const yamlContent = readFileSync(filePath, 'utf-8');
    const pipeline = engine.parse(yamlContent);
    const result = engine.validate(pipeline);

    if (result.valid) {
      console.log('\n✅ Pipeline is valid.\n');
      if (result.warnings.length > 0) {
        console.log('Warnings:');
        for (const warn of result.warnings) {
          console.warn(`  ⚠️  ${warn.path}: ${warn.message}`);
        }
      }
    } else {
      console.error('\n❌ Pipeline validation failed:\n');
      for (const err of result.errors) {
        console.error(`  [${err.code}] ${err.path}: ${err.message}`);
      }
      process.exit(1);
    }
  });

// ─── audit ───────────────────────────────────────────────────────

program
  .command('audit')
  .description('Query audit logs')
  .option('--since <duration>', 'Show entries since (e.g., 1h, 7d)')
  .option('--status <status>', 'Filter by status')
  .option('--min-cost <cost>', 'Minimum cost in USD')
  .option('--format <format>', 'Export format (json, csv)', 'json')
  .action((options: Record<string, string>) => {
    console.log('\n📊 Audit log (placeholder)\n');
    console.log(`  Filters: ${JSON.stringify(options)}`);
    // TODO: Implement audit querying
  });

// ─── tools ───────────────────────────────────────────────────────

const tools = program
  .command('tools')
  .description('Manage MCP tools');

tools
  .command('list')
  .description('List available MCP tools')
  .option('--server <server>', 'Filter by server')
  .action((options: Record<string, string>) => {
    console.log('\n🔧 Available tools (placeholder)\n');
    // TODO: MCP tool discovery
  });

tools
  .command('verify <tool>')
  .description('Verify trust score of a tool')
  .action((tool: string) => {
    console.log(`\n🔍 Verifying trust for: ${tool} (placeholder)\n`);
    // TODO: Trust scoring
  });

// ─── trust ───────────────────────────────────────────────────────

const trust = program
  .command('trust')
  .description('Manage trust scoring');

trust
  .command('score <skill>')
  .description('Calculate trust score for a skill')
  .action((skill: string) => {
    console.log(`\n🔍 Trust score for: ${skill} (placeholder)\n`);
    // TODO: Trust scoring
  });

trust
  .command('block <skill>')
  .description('Block a skill from execution')
  .option('-r, --reason <reason>', 'Block reason')
  .action((skill: string, options: { reason?: string }) => {
    console.log(`\n🚫 Blocking skill: ${skill} (reason: ${options.reason ?? 'manual block'})\n`);
    // TODO: Trust blocklist
  });

// ─── Parse and run ───────────────────────────────────────────────

program.parse();
