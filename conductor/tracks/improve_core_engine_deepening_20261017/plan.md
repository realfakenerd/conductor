# Implementation Plan: Deep Core Engine Consolidation

## Phase 1: Injectable GitAdapter Seam (TDD) [checkpoint: a5961e9]
- [x] Task: Unit tests for GitAdapter and MockGitAdapter [02f0b16]
  - [x] Create `tests/git_adapter.test.ts`
  - [x] Test command execution, status parsing, git notes read/write, and worktree listing
  - [x] Verify tests fail (Red Phase)
- [x] Task: Implement GitAdapter, SystemGitAdapter, and MockGitAdapter in src/core/git_adapter.ts [02f0b16]
  - [x] Implement `GitAdapter` interface with typed execution and error handling
  - [x] Implement `SystemGitAdapter` using `spawnSync` with timeout guards
  - [x] Implement `MockGitAdapter` with stateful in-memory notes and status maps
  - [x] Verify `tests/git_adapter.test.ts` passes (Green Phase)
- [x] Task: Refactor TrackRepository, WorktreeManager, and Guard to accept GitAdapter [02f0b16]
  - [x] Update `TrackRepository` constructor to accept optional `GitAdapter` (default to `SystemGitAdapter`)
  - [x] Update `WorktreeManager` and `Guard` to use `GitAdapter` seam
  - [x] Run `bun test tests/guard_worktree.test.ts tests/engine_core.test.ts`
- [x] Task: Phase 1 Verification & Checkpoint (Refer to workflow.md) [a5961e9]

## Phase 2: Deep Auditor Consolidation (TDD) [checkpoint: 2cb9d84]
- [x] Task: Unit tests for unified Auditor covering workspace, review, and guard audits [2cb9d84]
  - [x] Expand `tests/auditor.test.ts` with test cases for workspace integrity, git commit verification, and guard enforcement using `MockGitAdapter`
  - [x] Verify tests fail where new consolidated interfaces are expected (Red Phase)
- [x] Task: Consolidate IntegrityAuditor, ReviewAuditor, and Guard into Auditor [2cb9d84]
  - [x] Implement `auditWorkspace`, `auditReview`, and `auditGuard` on `Auditor` in `src/core/auditor.ts`
  - [x] Update `ConductorEngine` to call unified `Auditor` methods
  - [x] Delete `src/core/integrity_auditor.ts` and `src/core/review_auditor.ts`
  - [x] Verify `tests/auditor.test.ts` and `tests/review_auditor.test.ts` pass (Green Phase)
- [x] Task: Phase 2 Verification & Checkpoint (Refer to workflow.md) [2cb9d84]

## Phase 3: Resume State Machine Absorption (TDD) [checkpoint: 6ea007b]
- [x] Task: Unit tests for engine resume integration [6ea007b]
  - [x] Add tests in `tests/engine.test.ts` verifying resumption checks evaluate live auditor reports
  - [x] Verify tests fail on missing unified resume behavior (Red Phase)
- [x] Task: Absorb resume logic into ConductorEngine and delete resume.ts [6ea007b]
  - [x] Reconcile static artifact table in `src/core/resume.ts` with `Auditor.auditWorkspace()`
  - [x] Move `resume()` implementation into `ConductorEngine`
  - [x] Delete `src/core/resume.ts`
  - [x] Update `src/cli/index.ts` and `src/mcp/index.ts` to call `engine.resume()`
  - [x] Verify all resume tests pass (Green Phase)
- [x] Task: Phase 3 Verification & Checkpoint (Refer to workflow.md) [6ea007b]


## Phase 4: MCP Protocol Decoupling & Full System Verification (TDD) [checkpoint: e940bff]
- [x] Task: Relocate MCP resources and schemas to src/mcp/ [e940bff]
  - [x] Move `src/core/mcp_resources.ts` to `src/mcp/resources.ts`
  - [x] Ensure `src/core/` has zero dependencies on `@modelcontextprotocol/sdk`
  - [x] Update `src/mcp/index.ts` and `tests/mcp_resources_prompts.test.ts`
- [x] Task: Full system regression verification [e940bff]
  - [x] Run complete test suite (`bun test`)
  - [x] Execute `bun run conductor verify` to confirm workspace handshake and track integrity
- [x] Task: Phase 4 Verification & Checkpoint (Refer to workflow.md) [e940bff]










