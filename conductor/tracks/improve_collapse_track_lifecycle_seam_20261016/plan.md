# Implementation Plan: Collapse Split Track Lifecycle & Seam Operations into TrackRepository

## Phase 1: Deep Track Lifecycle Operations in TrackRepository (TDD) [checkpoint: 77b0678]
- [x] Task: Unit tests for deep TrackRepository lifecycle operations (finishTask, checkpointPhase, advanceTask) [77b0678]
  - [ ] Write tests in `tests/track_repository.test.ts` verifying `finishTask` atomically updates `plan.md` and attaches Git Note
  - [ ] Write tests verifying `checkpointPhase` updates phase checkpoint header in `plan.md` and attaches Git Note
  - [ ] Write tests verifying `advanceTask` advances task status and handles invalid tracks gracefully
  - [ ] Verify tests fail (Red Phase)
- [x] Task: Implement deep lifecycle operations in src/core/track_repository.ts [77b0678]
  - [ ] Absorb Git Notes attachment logic into `TrackRepository`
  - [ ] Implement `finishTask`, `checkpointPhase`, and `advanceTask` methods encapsulating `PlanDocument`
  - [ ] Verify `tests/track_repository.test.ts` passes (Green Phase)
- [x] Task: Phase 1 Verification & Checkpoint (Refer to workflow.md) [77b0678]

## Phase 2: Caller Migration & Wrapper Deletion (TDD) [checkpoint: 75d5466]
- [x] Task: Migrate CLI subcommands in src/cli/index.ts to TrackRepository [75d5466]
  - [ ] Update `track finish`, `track checkpoint`, and `track advance` to invoke `TrackRepository` methods
  - [ ] Verify CLI tests pass
- [x] Task: Migrate MCP handlers in src/mcp/index.ts to TrackRepository [75d5466]
  - [ ] Update `conductor_track_finish`, `conductor_track_checkpoint`, and `conductor_track_advance` handlers
  - [ ] Verify MCP tests pass
- [x] Task: Delete src/core/git_notes.ts and remove stale imports [75d5466]
  - [ ] Remove `src/core/git_notes.ts`
  - [ ] Update any references across tests and core modules
- [x] Task: Phase 2 Verification & Checkpoint (Refer to workflow.md) [75d5466]

## Phase 3: Integration & Handshake Verification [checkpoint: 75d5466]
- [x] Task: Run full test suite (bun test) across all tests [75d5466]
  - [ ] Execute `bun test` and ensure zero failures
- [x] Task: Audit workspace handshake integrity via conductor_verify [75d5466]
  - [ ] Execute `conductor_verify` and confirm zero broken tracks, ghost commits, or missing links
- [x] Task: Phase 3 Verification & Checkpoint (Refer to workflow.md) [75d5466]















