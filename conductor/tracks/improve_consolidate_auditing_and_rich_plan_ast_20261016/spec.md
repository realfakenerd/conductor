# Specification: Consolidate Split Verification Seams and Rich Plan AST

## Overview
Currently, `PlanDocument` parses tasks in `plan.md` but strips commit SHAs (`[sha]`), discarding critical provenance data from the AST. As a consequence, both `IntegrityAuditor` and `ReviewAuditor` bypass `PlanDocument` to re-parse raw `plan.md` text with ad-hoc regexes to validate commit existence (`git cat-file -e`) and Git Notes attachments.

This track deepens `PlanDocument` into a rich AST that retains `sha` on tasks, and consolidates verification logic into a unified, extensible `Auditor` subsystem (`src/core/auditor.ts`) serving workspace integrity audits, pre-commit guards, and track review verification.

## Architecture: Before & After

### Before (Shallow AST & Duplicate Verification Seams)
- `PlanDocument`: Strips commit SHAs from `TaskSummary`.
- `IntegrityAuditor`:
  - Re-reads `plan.md` via regex to find `[x] Task: ... [sha]`.
  - Spawns duplicate `git cat-file -e` subprocesses to find ghost commits.
  - Audits handshake links and ADR links.
- `ReviewAuditor`:
  - Re-reads `plan.md` via separate regex.
  - Verifies SHAs, git notes attachments, git diff stats, and test runner execution.
- Seam leakage: Inconsistent regex patterns, duplicate git checks, multiple auditor classes with fragmented APIs.

### After (Rich AST & Consolidated Auditor)
- `PlanDocument`:
  - `TaskSummary` includes `sha?: string | null`.
  - `PlanDocument.summary()` captures task SHAs directly in the AST.
  - `getTasks()`, `findTask()`, and phase inspection are fully typed and AST-backed.
- `Auditor` (`src/core/auditor.ts`):
  - Single cohesive subsystem with composable methods:
    - `auditHandshake(fast?: boolean): HandshakeAuditResult` (validates links, ADRs, subagents).
    - `auditTrackParity(): TrackParityResult` (uses `PlanDocument` AST to reconcile ghost commits and missing workspaces).
    - `auditWorkspace(fast?: boolean): WorkspaceAuditResult` (full integrity check for `conductor_verify`).
    - `auditTrackReview(trackId: string, options?: ReviewOptions): ReviewAuditResult` (spec compliance, git notes, diffs, tests).
- `IntegrityAuditor` & `ReviewAuditor`:
  - Deprecated or converted into thin compatibility wrappers delegating to `Auditor`.

## Functional Requirements
1. **Rich PlanDocument AST**:
   - Update `TaskSummary` in `src/core/types.ts` to include `sha?: string | null`.
   - Update `PlanDocument.summary()` to extract commit SHA (`[a-f0-9]{7,40}`) and attach to each task.
   - Retain backward compatibility for tasks without SHAs.
2. **Unified Auditor Subsystem (`src/core/auditor.ts`)**:
   - Extract and consolidate link verification, ADR index validation, track parity checks, and git commit reconciliation.
   - Reconcile ghost commits using `PlanDocument.fromFile(planPath).summary().tasks` instead of raw regex string parsing.
   - Consolidate track review verification (plan compliance, Git Notes attachment, git diff summary, test execution).
3. **Adapter & Engine Integration**:
   - Update `conductor_verify` in `src/mcp/index.ts` to use `Auditor.auditWorkspace()`.
   - Update `conductor_review_verify` in `src/mcp/index.ts` to use `Auditor.auditTrackReview()`.
   - Update CLI `verify` and `review` commands in `src/cli/index.ts` to use `Auditor`.
4. **Compatibility & Clean Tests**:
   - Retain `IntegrityAuditor` and `ReviewAuditor` as thin wrappers or direct aliases so existing callers remain 100% compatible.
   - Comprehensive unit tests in `tests/auditor.test.ts`.

## Non-Functional Requirements
- **Performance**: Zero duplicated file reads or redundant git subprocesses during full audits.
- **Locality**: All workspace verification rules, regexes, and git reconciliation algorithms reside in one cohesive subsystem.

## Acceptance Criteria
- Unit tests in `tests/plan_document.test.ts` verify preservation and retrieval of task `sha`.
- Unit tests in `tests/auditor.test.ts` cover handshake verification, ghost commit detection, and track review audits.
- CLI `verify` and MCP `conductor_verify` succeed with status code 0.
- All existing tests in `bun test` pass without failure.
