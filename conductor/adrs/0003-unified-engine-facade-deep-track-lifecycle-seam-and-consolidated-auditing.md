# ADR 0003: Unified Engine Facade, Deep Track Lifecycle Seam, and Consolidated Auditing

## Status
accepted

## Date
2026-10-16

## Context and Problem Statement
The Conductor engine currently exposes multiple scattered abstractions: TrackRepository manages registry/metadata while callers (CLI, MCP) manually instantiate PlanDocument, parse ASTs, and invoke git_notes.ts. Furthermore, IntegrityAuditor and ReviewAuditor duplicate regex scans and git cat-file checks because PlanDocument strips task commit SHAs. Finally, CLI and MCP duplicate parameter validation and execution glue. We need a unified architectural hierarchy with deep domain modules and a single application facade.

## Decision Drivers
- High architectural cohesion and minimal drift
- Verifiable spec alignment across tracks

## Considered Options
1. Option 1: Standard design
2. Option 2: Alternative design

## Decision Outcome
Chosen option with rationale.

## Linked Tracks
- improve_collapse_track_lifecycle_seam_20261016
- improve_consolidate_auditing_and_rich_plan_ast_20261016
- improve_extract_unified_engine_facade_20261017
