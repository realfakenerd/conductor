# Implementation Plan: Consolidate Split Verification Seams and Rich Plan AST

## Phase 1: Rich PlanDocument AST (TDD) [checkpoint: e1dda85]
- [x] Task: Unit tests for task commit SHA extraction in PlanDocument.summary() [e1dda85]
  - [ ] Add tests in `tests/plan_document.test.ts` verifying `[sha]` is captured in `TaskSummary.sha`
  - [ ] Verify tests fail before implementation (Red Phase)
- [x] Task: Implement task commit SHA retention in types.ts and plan_document.ts [e1dda85]
  - [ ] Add `sha?: string | null` to `TaskSummary` in `src/core/types.ts`
  - [ ] Update `PlanDocument.summary()` to extract SHA and attach to each `TaskSummary`
  - [ ] Verify `tests/plan_document.test.ts` passes (Green Phase)
- [x] Task: Phase 1 Verification & Checkpoint (Refer to workflow.md) [e1dda85]

## Phase 2: Unified Auditor Subsystem (TDD) [checkpoint: 4c68a47]
- [x] Task: Unit tests for unified Auditor (handshake, ghost commit reconciliation via AST, review audit) [4c68a47]
  - [ ] Create `tests/auditor.test.ts` covering `auditWorkspace`, ghost commit detection using `PlanDocument`, and `auditTrackReview`
  - [ ] Verify tests fail before implementation (Red Phase)
- [x] Task: Implement Auditor in src/core/auditor.ts [4c68a47]
  - [ ] Implement `Auditor` with `auditWorkspace`, `auditTrackParity`, and `auditTrackReview`
  - [ ] Reconcile ghost commits via `PlanDocument` AST rather than duplicate line regexes
  - [ ] Update `IntegrityAuditor` and `ReviewAuditor` to delegate to `Auditor`
  - [ ] Verify `tests/auditor.test.ts` passes (Green Phase)
- [x] Task: Phase 2 Verification & Checkpoint (Refer to workflow.md) [4c68a47]

## Phase 3: Caller Migration & Full Verification [checkpoint: 9ee96eb]
- [x] Task: Migrate CLI and MCP callers to Auditor [9ee96eb]
  - [ ] Update `conductor_verify` and `conductor_review_verify` in `src/mcp/index.ts`
  - [ ] Update CLI `verify` and `review check` in `src/cli/index.ts`
  - [ ] Ensure `tests/cli.test.ts` and `tests/mcp_server.test.ts` pass
- [x] Task: Run full test suite (bun test) across all tests [9ee96eb]
  - [ ] Execute `bun test` and ensure zero failures
- [x] Task: Audit workspace handshake integrity via conductor_verify [9ee96eb]
  - [ ] Execute `conductor_verify` and confirm zero broken tracks, ghost commits, or missing links
- [x] Task: Phase 3 Verification & Checkpoint (Refer to workflow.md) [9ee96eb]















