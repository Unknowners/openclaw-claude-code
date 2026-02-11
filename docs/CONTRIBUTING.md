# Contributing to ClawForge

Thank you for wanting to contribute! ClawForge is a community-driven project, and we appreciate every PR.

## Quick Start for Contributors

```bash
# Clone
git clone https://github.com/Unknowners/clawforge.git
cd clawforge

# Install
npm install

# Build
npm run build

# Test
npm test

# Dev mode (watch)
npm run dev
```

## How to Contribute

### Bug Reports

1. Check if the bug is not already reported in Issues
2. Create an Issue with the `bug` tag
3. Include: what was expected, what happened, steps to reproduce
4. Attach `clawforge.yaml` and log output

### Feature Requests

1. Create an Issue with the `feature` tag
2. Describe the use case: **for whom** and **why**
3. If possible — suggest YAML syntax

### Pull Requests

1. Fork the repo
2. Create a feature branch: `git checkout -b feature/my-feature`
3. Write code with tests
4. Make sure `npm test` and `npm run lint` pass
5. Commit with conventional commits: `feat:`, `fix:`, `docs:`, `chore:`
6. Push and create a PR

### Commit Convention

We use [Conventional Commits](https://www.conventionalcommits.org/):

```
feat: add trust scoring for ClawHub sources
fix: resolve DAG cycle detection false positive
docs: update pipeline YAML schema documentation
chore: upgrade TypeScript to 5.5
test: add integration tests for sandbox manager
refactor: extract expression evaluator to separate module
```

## Code Style

- TypeScript strict mode
- ESLint + Prettier
- Naming: camelCase for variables, PascalCase for types
- Comments: JSDoc for public API
- Tests: Vitest, one test file per module

## Architecture Guide

Before writing code, read:
- [ARCHITECTURE.md](ARCHITECTURE.md) — technical architecture
- [CONCEPTS.md](CONCEPTS.md) — core concepts

### Where things are located

| Module | Path | Responsibility |
|---|---|---|
| Pipeline Engine | `src/core/` | YAML parsing, DAG, orchestration |
| Trust Engine | `src/trust/` | Trust scoring, policy enforcement |
| Sandbox | `src/sandbox/` | Execution isolation |
| MCP Bridge | `src/mcp-bridge/` | Communication with AI backends |
| CLI | `src/cli/` | Command line commands |
| Built-in Pipelines | `src/pipelines/` | Pipeline templates |

### Adding a new Trust Source

```typescript
// src/trust/sources/my-source.ts
import type { TrustSource } from '../trust-engine.js';

export const mySource: TrustSource = {
  name: 'my-source',
  weight: 0.2,
  async fetch(target) {
    // Fetch trust data for target
    return {
      code_analysis: 0.8,
    };
  },
};
```

### Adding a new MCP Adapter

```typescript
// src/mcp-bridge/adapters/my-adapter.ts
import type { MCPAdapter } from '../bridge.js';

export class MyAdapter implements MCPAdapter {
  name = 'my-adapter';
  type = 'external' as const;

  async connect(config) { /* ... */ }
  async disconnect() { /* ... */ }
  async discoverTools() { /* ... */ }
  async executeTool(name, params) { /* ... */ }
  async healthCheck() { /* ... */ }
}
```

## Priority Areas

Right now we need help most with:

1. **Trust Sources** — integration with VirusTotal, Snyk, ClawHub API
2. **Sandbox** — Docker and gVisor sandbox implementation
3. **MCP Adapters** — adapters for popular MCP servers
4. **Tests** — unit and integration tests
5. **Documentation** — examples, tutorials, translations

## Questions?

Create a Discussion on GitHub or open an Issue with the `question` tag.
