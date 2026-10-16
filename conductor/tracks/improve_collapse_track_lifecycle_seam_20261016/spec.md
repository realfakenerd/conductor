# Specification: Collapse Split Track Lifecycle & Seam Operations into TrackRepository

## Overview
Currently, `TrackRepository` is shallow—it only mutates `tracks.md` and `metadata.json`. Callers such as CLI (`src/cli/index.ts`) and MCP (`src/mcp/index.ts`) are burdened with orchestrating atomic lifecycle workflows: locating track workspaces, reading and saving `PlanDocument`, attaching Git Notes via standalone `git_notes.ts`, and coordinating task advancement.

This refactor deepens `TrackRepository` into a cohesive domain lifecycle module that provides atomic operations (`finishTask`, `checkpointPhase`, `advanceTask`), directly encapsulates `PlanDocument`, and deletes the shallow wrapper `git_notes.ts`.

## Architecture: Before & After

### Before (Shallow & Leaky)
- `TrackRepository`: Only handles metadata and `tracks.md` updates.
- `git_notes.ts`: Thin standalone functions called ad-hoc by CLI and MCP.
- `CLI` & `MCP`: Both duplicate logic:
  - Construct path to `conductor/tracks/<id>/plan.md`
  - Instantiate `PlanDocument.fromFile()`
  - Call `doc.advance()` or `doc.setTaskStatus()`
  - Call `attachGitNote()` or `attachPhaseCheckpointNote()`
  - Call `doc.save()`
- Seam leakage: Inconsistent error handling, no atomic guarantee between Git Notes and plan checkboxes.

### After (Deep & Cohesive)
- `TrackRepository`: Single deep lifecycle interface:
  - `finishTask(trackId: string, taskDescription: string, commitSha: string, notePayload?: object): { updated: boolean; noteAttached: boolean }`
  - `checkpointPhase(trackId: string, phaseName: string, checkpointSha: string, notePayload?: object): { updated: boolean; noteAttached: boolean }`
  - `advanceTask(trackId: string, taskDescription: string, status: "pending" | "in_progress" | "completed", sha?: string | null): boolean`
  - `getPlan(trackId: string): PlanDocument`
- `git_notes.ts`: Deleted or encapsulated as private implementation detail inside `TrackRepository`.
- `CLI` & `MCP`: Thin callers invoking `repo.finishTask(...)` or `repo.checkpointPhase(...)` in a single line.

## Functional Requirements
1. **Encapsulate Plan Document Management**:
   - `TrackRepository` resolves track directories, checks existence, and loads `PlanDocument` internally.
2. **Atomic Task Completion (`finishTask`)**:
   - Attaches Git Note to `commitSha` with task verification metadata.
   - Advances task in `PlanDocument` to `[x]` with SHA marker.
   - Saves `PlanDocument` atomically.
3. **Atomic Phase Checkpointing (`checkpointPhase`)**:
   - Attaches Phase Checkpoint Git Note with summary metadata.
   - Updates `[checkpoint: <sha>]` header in `PlanDocument`.
   - Saves `PlanDocument` atomically.
4. **Delete / Deprecate Standalone Seams**:
   - Absorb `git_notes.ts` helper routines into `TrackRepository` (or internal private methods).
   - Delete `src/core/git_notes.ts`.
5. **Adapter Simplification**:
   - Update `src/cli/index.ts` to delegate `track finish`, `track checkpoint`, and `track advance` directly to `TrackRepository`.
   - Update `src/mcp/index.ts` to delegate `conductor_track_finish`, `conductor_track_checkpoint`, and `conductor_track_advance` directly to `TrackRepository`.

## Non-Functional Requirements
- **Runtime**: Strict TypeScript under Bun.
- **Locality**: Bug fixes and behavior changes to task completion remain localized strictly within `TrackRepository`.
- **Test Surface**: Single in-process test fixture verifies task completion, Git Note attachment, and AST updates together without subprocess execution.

## Acceptance Criteria
- Unit tests in `tests/track_repository.test.ts` thoroughly test `finishTask`, `checkpointPhase`, and `advanceTask`.
- `src/core/git_notes.ts` deleted.
- CLI and MCP commands delegate to `TrackRepository` without directly instantiating `PlanDocument`.
- Existing tests and `bun run conductor verify` pass completely.
