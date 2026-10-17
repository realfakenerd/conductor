# Specification: Extract Unified Engine Application Facade and Slim Protocol Adapters

## Overview
Currently, both `src/cli/index.ts` (573 lines) and `src/mcp/index.ts` (640 lines) instantiate, orchestrate, and configure the underlying core subsystems (`TrackRepository`, `Auditor`, `SkillScanner`, `SkillRepository`, `AgentAdapter`, `AdrRepository`, `guard`, `worktree`, `resume`, `mcp_resources`) independently. There is no single in-process application service providing a unified interface across all Conductor capabilities.

This track introduces `ConductorEngine` (`src/core/engine.ts`) as the single cohesive application facade. Both CLI and MCP are refactored into thin protocol adapters (<150 lines for CLI, clean tool declarations for MCP) delegating all domain logic and operations to `ConductorEngine`.

## Architecture: Before & After

### Before (Duplicated Orchestration & Thick Adapters)
- `CLI` (`src/cli/index.ts`):
  - Directly imports 12+ core modules.
  - Manually orchestrates repositories, auditor passes, and skill pipelines.
  - Duplicates error formatting and option parsing.
- `MCP Server` (`src/mcp/index.ts`):
  - Directly imports 12+ core modules.
  - Duplicates parameter mapping and execution logic.
  - In-process testing requires either full stdio client/server roundtrips or mocking disparate core modules.

### After (Unified Engine Facade & Thin Adapters)
- `ConductorEngine` (`src/core/engine.ts`):
  - Unified application facade aggregating all domain subsystems:
    - `track`: lifecycle management (`init`, `start`, `reset`, `complete`, `resolve`, `status`, `list`, `advance`, `finish`, `checkpoint`).
    - `audit`: workspace integrity, track parity, and track review verification.
    - `skill`: scanning, project catalog listing, installation, and JIT prompt compilation.
    - `agent`: listing, synchronization, and validation.
    - `adr`: listing, initialization, and linking.
    - `guard` & `worktree`: pre-commit hook checks and isolated worktree sandboxing.
    - `resume` & `resources`: setup resumption audit and MCP resource resolution.
- `CLI Adapter` (`src/cli/index.ts`):
  - Thin command dispatcher delegating to `new ConductorEngine(rootDir)`.
- `MCP Adapter` (`src/mcp/index.ts`):
  - Thin JSON-RPC tool and resource router delegating to `engine.<method>`.

## Functional Requirements
1. **ConductorEngine Application Facade**:
   - Implement `ConductorEngine` class in `src/core/engine.ts`.
   - Accept optional `rootDir: string = "."`.
   - Expose strongly typed methods for all track, audit, skill, agent, adr, guard, worktree, and resource operations.
   - Centralize domain error handling and normalization.
2. **Slim CLI Adapter**:
   - Refactor `src/cli/index.ts` to instantiate `ConductorEngine`.
   - Route all CLI subcommands (`verify`, `status`, `list`, `track`, `skill`, `review`, `adr`, `agent`, `guard`, `worktree`, `resume`) through `ConductorEngine`.
3. **Slim MCP Adapter**:
   - Refactor `src/mcp/index.ts` to instantiate `ConductorEngine`.
   - Route all 16 MCP tool handlers and resource/prompt providers through `ConductorEngine`.
4. **Export Core Facade**:
   - Export `ConductorEngine` from `src/index.ts` (or package root) as the primary public API of the package.

## Non-Functional Requirements
- **Simplicity**: CLI and MCP adapters contain zero domain logic or raw file manipulation.
- **Testability**: In-process unit tests in `tests/engine.test.ts` verify the entire engine surface area in milliseconds without subprocesses.

## Acceptance Criteria
- Unit tests in `tests/engine.test.ts` test all `ConductorEngine` methods directly.
- `src/cli/index.ts` and `src/mcp/index.ts` delegate exclusively to `ConductorEngine`.
- Existing CLI and MCP test suites (`tests/cli.test.ts`, `tests/mcp_server.test.ts`, `tests/mcp_skills.test.ts`) pass without modification.
- `bun run conductor verify` succeeds with 0 errors.
