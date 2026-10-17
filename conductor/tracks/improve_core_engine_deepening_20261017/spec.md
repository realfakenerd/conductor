# Specification: Deep Core Engine Consolidation

## Overview
Surfaced during architectural discovery (`conductor-improve`), the Conductor TypeScript engine core exhibited four friction areas:
1. Scattered Git child process calls (`spawnSync`/`execSync`) across `TrackRepository`, `WorktreeManager`, `Auditor`, and `Guard` without unified error handling, timeout controls, or in-memory test substitution seams.
2. Shallow verification wrappers (`IntegrityAuditor`, `ReviewAuditor`) forwarding calls with little added capability, fragmenting workspace inspection.
3. A standalone 56-line `resume.ts` script duplicating static artifact lists and drifting from `Auditor` handshake checks.
4. MCP protocol types, MIME schemas, and prompt definitions leaking into core domain files (`src/core/mcp_resources.ts`) rather than residing in transport adapters (`src/mcp/`).

This refactor collapses shallow modules into deep ones, encapsulates Git execution behind an injectable seam, and strictly decouples transport protocols from domain services.

## Architecture: Before vs. After

### Before
- `src/core/integrity_auditor.ts` (15-line forwarder)
- `src/core/review_auditor.ts` (30-line forwarder)
- `src/core/resume.ts` (56-line standalone runner)
- `src/core/guard.ts` (direct spawnSync caller)
- `src/core/mcp_resources.ts` (MCP JSON-RPC types inside core)
- Raw `execSync` / `spawnSync` calls hardcoded across 4 modules.

### After
- `src/core/git_adapter.ts`: Deep injectable `GitAdapter` seam providing `SystemGitAdapter` and `MockGitAdapter` with typed results, timeout guards, and zero-subprocess testing capability.
- `src/core/auditor.ts`: Consolidated deep `Auditor` handling workspace integrity, handshake links, track parity, review compliance, and guard verification through cohesive methods (`auditWorkspace`, `auditReview`, `auditGuard`).
- `src/core/engine.ts`: Direct consumer of `Auditor` and `GitAdapter`; `resume()` evaluates live auditor status directly without duplicate artifact tables.
- `src/mcp/resources.ts`: Transport schemas and prompt mappings isolated completely in `src/mcp/`.
- Deletion Test: Deleted `src/core/integrity_auditor.ts`, `src/core/review_auditor.ts`, `src/core/resume.ts`, `src/core/mcp_resources.ts`.

## Functional Requirements

### 1. Injectable GitAdapter Seam
- Create `GitAdapter` interface and `SystemGitAdapter` in `src/core/git_adapter.ts`.
- Methods: `exec(args: string[], options?: GitOptions): GitResult`, `attachNote(objectSha: string, note: string, ref?: string): void`, `getNote(objectSha: string, ref?: string): string | null`, `status(): GitStatus`, `diff(target?: string): string`, `worktreeList(): WorktreeEntry[]`.
- Provide `MockGitAdapter` for deterministic unit testing without spawning OS processes.
- Wire `GitAdapter` into `TrackRepository`, `WorktreeManager`, and `Auditor`.

### 2. Deep Auditor Consolidation
- Absorb `IntegrityAuditor`, `ReviewAuditor`, and `Guard` verification logic into `Auditor` (`src/core/auditor.ts`).
- Public methods:
  - `auditWorkspace(options?: { fast?: boolean }): WorkspaceAuditReport`
  - `auditReview(trackId: string): ReviewAuditReport`
  - `auditGuard(command: string): GuardAuditReport`
- Delete shallow forwarders `src/core/integrity_auditor.ts` and `src/core/review_auditor.ts`.

### 3. Resume State Machine Absorption
- Integrate resumption audit and repair state evaluation into `ConductorEngine.resume()`.
- Eliminate `src/core/resume.ts` and reconcile artifact validation with `Auditor.auditWorkspace()`.

### 4. MCP Protocol Decoupling
- Relocate `src/core/mcp_resources.ts` to `src/mcp/resources.ts`.
- Ensure `src/core/` contains zero imports of `@modelcontextprotocol/sdk` schemas or types.
- Update `src/mcp/index.ts` to map core engine status to MCP resources directly in the transport layer.

## Non-Functional Requirements
- **Performance**: In-memory unit test suite execution time reduced or preserved; zero subprocess overhead when using `MockGitAdapter`.
- **Runtime**: Pure Bun/TypeScript; 100% strict type safety.
- **Backwards Compatibility**: CLI subcommands (`conductor verify`, `conductor review check`, `conductor guard check`, `conductor resume`) and MCP tools retain identical public behavior and payloads.

## Acceptance Criteria
- `tests/git_adapter.test.ts` validates `SystemGitAdapter` and `MockGitAdapter`.
- `tests/auditor.test.ts` exercises workspace, review, and guard audits without shallow forwarders.
- `src/core/integrity_auditor.ts`, `src/core/review_auditor.ts`, `src/core/resume.ts`, and `src/core/mcp_resources.ts` deleted.
- All existing tests in `tests/` pass (`bun test`).
- `bun run conductor verify` reports workspace handshake valid with zero broken links.
