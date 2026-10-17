# ADR 0004: Consolidate Deep Auditor and Injectable Git Adapter

## Status
accepted

## Date
2026-10-17

## Context and Problem Statement
Consolidate shallow verification wrappers into a deep unified Auditor module, encapsulate Git child processes behind an injectable GitAdapter seam, absorb standalone resume script, and decouple MCP protocol types from core domain facade.

## Decision Drivers
- High architectural cohesion and minimal drift
- Verifiable spec alignment across tracks

## Considered Options
1. Option 1: Standard design
2. Option 2: Alternative design

## Decision Outcome
Chosen option with rationale.

## Linked Tracks
- improve_core_engine_deepening_20261017
