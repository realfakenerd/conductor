# Implementation Plan: Deep Core Engine Consolidation

## Phase 1: Injectable GitAdapter Seam (TDD) [checkpoint: a5961e9]
- [x] Task: Unit tests for GitAdapter and MockGitAdapter [2f7f923]
  - [ ] Create `tests/git_adapter.test.ts`
  - [ ] Test command execution, status parsing, git notes read/write, and worktree listing
  - [ ] Verify tests fail (Red Phase)
- [x] Task: Implement GitAdapter, SystemGitAdapter, and MockGitAdapter in src/core/git_adapter.ts [2f7f923]
  - [ ] Implement `GitAdapter` interface with typed execution and error handling
  - [ ] Implement `SystemGitAdapter` using `spawnSync` with timeout guards
  - [ ] Implement `MockGitAdapter` with stateful in-memory notes and status maps
  - [ ] Verify `tests/git_adapter.test.ts` passes (Green Phase)
- [x] Task: Refactor TrackRepository, WorktreeManager, and Guard to accept GitAdapter [2f7f923]
  - [ ] Update `TrackRepository` constructor to accept optional `GitAdapter` (default to `SystemGitAdapter`)
  - [ ] Update `WorktreeManager` and `Guard` to use `GitAdapter` seam
  - [ ] Run `bun test tests/guard_worktree.test.ts tests/engine_core.test.ts`
- [x] Task: Phase 1 Verification & Checkpoint (Refer to workflow.md) [a5961e9]

## Phase 2: Deep Auditor Consolidation (TDD)
- [~] Task: Unit tests for unified Auditor covering workspace, review, and guard audits
  - [ ] Expand `tests/auditor.test.ts` with test cases for workspace integrity, git commit verification, and guard enforcement using `MockGitAdapter`
  - [ ] Verify tests fail where new consolidated interfaces are expected (Red Phase)
- [ ] Task: Consolidate IntegrityAuditor, ReviewAuditor, and Guard into Auditor
  - [ ] Implement `auditWorkspace`, `auditReview`, and `auditGuard` on `Auditor` in `src/core/auditor.ts`
  - [ ] Update `ConductorEngine` to call unified `Auditor` methods
  - [ ] Delete `src/core/integrity_auditor.ts` and `src/core/review_auditor.ts`
  - [ ] Verify `tests/auditor.test.ts` and `tests/review_auditor.test.ts` pass (Green Phase)
- [ ] Task: Phase 2 Verification & Checkpoint (Refer to workflow.md)

## Phase 3: Resume State Machine Absorption (TDD)
- [ ] Task: Unit tests for engine resume integration
  - [ ] Add tests in `tests/engine.test.ts` verifying resumption checks evaluate live auditor reports
  - [ ] Verify tests fail on missing unified resume behavior (Red Phase)
- [ ] Task: Absorb resume logic into ConductorEngine and delete resume.ts
  - [ ] Reconcile static artifact table in `src/core/resume.ts` with `Auditor.auditWorkspace()`
  - [ ] Move `resume()` implementation into `ConductorEngine`
  - [ ] Delete `src/core/resume.ts`
  - [ ] Update `src/cli/index.ts` and `src/mcp/index.ts` to call `engine.resume()`
  - [ ] Verify all resume tests pass (Green Phase)
- [ ] Task: Phase 3 Verification & Checkpoint (Refer to workflow.md)

## Phase 4: MCP Protocol Decoupling & Full System Verification (TDD)
- [ ] Task: Relocate MCP resources and schemas to src/mcp/
  - [ ] Move `src/core/mcp_resources.ts` to `src/mcp/resources.ts`
  - [ ] Ensure `src/core/` has zero dependencies on `@modelcontextprotocol/sdk`
  - [ ] Update `src/mcp/index.ts` and `tests/mcp_resources_prompts.test.ts`
- [ ] Task: Full system regression verification
  - [ ] Run complete test suite (`bun test`)
  - [ ] Execute `bun run conductor verify` to confirm workspace handshake and track integrity
- [ ] Task: Phase 4 Verification & Checkpoint (Refer to workflow.md)



