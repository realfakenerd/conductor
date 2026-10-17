# Implementation Plan: Extract Unified Engine Application Facade and Slim Protocol Adapters

## Phase 1: ConductorEngine Application Facade (TDD) [checkpoint: 9b28fe4]
- [x] Task: Unit tests for ConductorEngine facade in tests/engine.test.ts [9b28fe4]
  - [ ] Write unit tests for track lifecycle, audit, skill, agent, adr, and guard methods on `ConductorEngine`
  - [ ] Verify tests fail before implementation (Red Phase)
- [x] Task: Implement ConductorEngine in src/core/engine.ts and export from src/index.ts [9b28fe4]
  - [ ] Implement `ConductorEngine` unifying `TrackRepository`, `Auditor`, `SkillScanner`, `SkillRepository`, `AgentAdapter`, `AdrRepository`, `guard`, and `worktree`
  - [ ] Create `src/index.ts` exporting `ConductorEngine` and core types
  - [ ] Verify `tests/engine.test.ts` passes (Green Phase)
- [x] Task: Phase 1 Verification & Checkpoint (Refer to workflow.md) [9b28fe4]

## Phase 2: Protocol Adapter Slimming (TDD) [checkpoint: 0df1ae9]
- [x] Task: Refactor src/cli/index.ts to delegate to ConductorEngine [0df1ae9]
  - [x] Replace disparate core module instantiations with `ConductorEngine` calls
  - [x] Verify `tests/cli.test.ts` passes
- [x] Task: Refactor src/mcp/index.ts to delegate to ConductorEngine [0df1ae9]
  - [x] Replace disparate core module instantiations in MCP tool/resource handlers with `ConductorEngine` calls
  - [x] Verify `tests/mcp_server.test.ts` and `tests/mcp_skills.test.ts` pass
- [x] Task: Phase 2 Verification & Checkpoint (Refer to workflow.md) [0df1ae9]

## Phase 3: Integration & Handshake Verification [checkpoint: 0df1ae9]
- [x] Task: Run full test suite (bun test) across all tests [0df1ae9]
  - [ ] Execute `bun test` and ensure zero failures
- [x] Task: Audit workspace handshake integrity via conductor verify [0df1ae9]
  - [ ] Execute `bun run conductor verify` and confirm zero broken tracks, ghost commits, or missing links
- [x] Task: Phase 3 Verification & Checkpoint (Refer to workflow.md) [0df1ae9]















