# Domain Context: Conductor

## Glossary

### Conductor Engine Facade
The unified in-process application service (`src/core/engine.ts`) coordinating repositories, auditors, skill subsystems, and lifecycle operations into a single cohesive interface, reducing CLI (`src/cli/index.ts`) and MCP (`src/mcp/index.ts`) to thin protocol serialization adapters.
_Avoid_: "Monolith script", "CLI helper".

### Deep Track Lifecycle Seam
The cohesive domain operations (`finishTask`, `checkpointPhase`, `advanceTask`) fully encapsulated inside `TrackRepository`, pairing `PlanDocument` AST updates with Git Notes attachments in atomic transactions without external caller orchestration.
_Avoid_: "Multi-step caller loop", "manual note adder".

### Track
A bounded, trackable unit of software work (feature, bug fix, chore, or MVP bootstrap) composed of a specification (`spec.md`), an actionable implementation plan (`plan.md`), metadata (`metadata.json`), and an index handshake (`index.md`).

### Handshake (Index)
The root context document (`conductor/index.md`) that serves as the single source of truth for the project. Maps product definition, guidelines, tech stack, workflow, style guides, and tracks registry.

### Standards Rule Adapter
A global plugin rule (`rules/conductor_standards.md`) establishing invariant operational constraints for AI agents: tool output validation, path integrity, non-interactive execution, and sequential dialog protocols.

### Skill Catalog
A canonical curriculum and registry enumerating curated 1st-party and 3rd-party agent capabilities with detection signals, security trust disclosures, and frozen installation sources.

### Skill Scanner
The core inspection subsystem (`SkillScanner`) that analyzes project dependency manifests, technology stack documents, and source file patterns to discover and rank relevant agent skills from local and remote registries.
_Avoid_: "Dependency scraper", "package finder".

### Project Skill Catalog
The dual-layer project registry (`conductor/skills.json` and `conductor/skills/index.md`) tracking authorized, project-tailored agent capabilities, trigger heuristics, and trust levels linked directly in `conductor/index.md`.
_Avoid_: "Local skill dump", "tools list".

### Plan-Bound Skill Injection
The Just-In-Time (JIT) capability mechanism where the track planner tags discrete tasks in `plan.md` with required skills, and the worker execution runner injects only the targeted `SKILL.md` instructions into the isolated subagent sandbox.
_Avoid_: "Global tool prompt", "context stuffing".


### Phase & Task Lifecycle
A strict progression within a track's plan following Test-Driven Development (TDD): Red Phase (failing tests) -> Green Phase (passing implementation) -> Refactor -> Commit & Git Note -> Phase Verification Checkpoint.

### Architecture Discovery
A proactive diagnostic process (`conductor-improve`) that surveys commit hotspots and module boundaries to surface architectural friction, shallow abstractions, and leaky seams before code is written.
_Avoid_: "Code audit", "linter pass", "tech debt ticket".

### Deepening Opportunity
A structural refactoring candidate that consolidates scattered wrappers or shallow interfaces into a deep module with high testability, strong locality, and narrow interface surface area.
_Avoid_: "Clean code refactor", "file cleanup", "re-architecting".

### Query & Inspection Seam
A deterministic engine interface (`status`, `list`, `TrackRepository.getStatus()`) exposing aggregate project progress, active track details, and task metrics, eliminating caller-side markdown parsing and regex heuristics.

### Track Lifecycle State Machine
The closed set of deterministic state transitions (`init` -> `start` -> `complete` -> `reset`) governing track progression across `tracks.md` and `metadata.json` without direct caller file mutation.

### Terse Communication Invariant
The operational invariant enforcing maximum signal-to-noise communication across all Conductor agent skills: answer first, eliminate pleasantries and boilerplate ceremony, compress progress reporting, while strictly preserving technical accuracy, code integrity, and destructive safety warnings.
_Avoid_: "Chatty persona", "pleasantries", "filler intros".

### Track Repository
The encapsulated data store within Conductor Engine responsible for atomic synchronization between human-readable markdown (`tracks.md`) and machine metadata (`metadata.json`), providing unified project inspection via `TrackRepository.getStatus()`.
_Avoid_: "Tracks helper", "registry writer".

### Plan Document Model
The deterministic document parser and mutator representing track implementation plans (`plan.md`) as an abstract syntax tree, preserving phase hierarchy, checkpoints, and task markers without lossy string splicing.
_Avoid_: "Regex task replacer", "plan script".

### Integrity Auditor
The verification subsystem that cross-validates workspace structure, handshake links, track metadata parity, and git commit SHA existence across recorded task plans.
_Avoid_: "Handshake checker", "link validator".

### Phase Checkpoint Seam
The deterministic engine operation (`track checkpoint`) that encapsulates phase verification report validation, git note creation, and abstract syntax tree mutation of `[checkpoint: <sha>]` headers in `plan.md`.
_Avoid_: "Heading splicer", "manual note adder".

### Task Finish Seam
The composite engine operation (`track finish`) that atomically attaches a verification git note to the commit and advances the task AST to `[x]` with commit SHA in `plan.md`.
_Avoid_: "Multi-step task completion", "manual note script".

### Conductor MCP Server
The high-performance Model Context Protocol JSON-RPC server powered by Bun and TypeScript implementing `@modelcontextprotocol/sdk` over stdio, providing typed native agent tools for all Conductor state operations.
_Avoid_: "Plugin API", "backend script", "web server".

### TypeScript Engine Core
The modular TypeScript engine (`src/core/`) providing deterministic AST mutation, git notes integration, workspace audit, and track repository lifecycle under Bun, completely replacing Python execution scripts.
_Avoid_: "Node backend", "Python engine", "CLI script".

### Feature Discovery
The forward-looking ideation and capability exploration workflow (`conductor-discover`) that analyzes product vision, existing tracks, tech stack leverage, and ecosystem neighbors to formulate grounded, high-leverage feature candidates.
_Avoid_: "Brainstorm session", "feature wish list", "backlog grooming".

### Value-Effort Quadrant
The structured evaluation matrix used during feature discovery to rank candidates across user impact, strategic alignment, and implementation complexity (Quick Wins, High-Value Bets, Tactical Fill-ins, De-prioritized).
_Avoid_: "Pros and cons list", "gut feel ranking".

### Review Auditor Seam
The deterministic engine subsystem (`src/core/review_auditor.ts`, `conductor review check`) that validates plan task compliance, commit SHA existence, verification Git Notes attachment, test runner status, and file diff boundaries prior to completing or merging a track.
_Avoid_: "Linter pass", "manual diff check", "review helper".

### Subagent Runtime Adapter
The deterministic engine subsystem (`src/core/agent_adapter.ts`, `conductor agent sync`, `conductor agent list`) that parses canonical subagent specifications and compiles host-native tool manifests and permissions for Antigravity, Claude Code, and standalone environments, preventing runtime tool resolution crashes.
_Avoid_: "Agent wrapper", "prompt converter", "subagent script".

### Git Adapter Seam
The cohesive in-process port (`GitAdapter`) encapsulating raw Git child process execution, Notes management, and worktree operations behind an injectable interface, isolating core domain logic from OS subprocesses.
_Avoid_: "Git wrapper", "execSync helper", "shell caller".

### Deep Unified Auditor
The consolidated verification subsystem (`Auditor`) absorbing `IntegrityAuditor`, `ReviewAuditor`, and `Guard` into a single deep module with dedicated inspection methods (`auditWorkspace`, `auditReview`, `auditGuard`).
_Avoid_: "Scattered checkers", "multi-auditor scripts", "verification wrappers".

### MCP Transport Layer
The protocol boundary (`src/mcp/`) isolating MCP JSON-RPC schemas, MIME types, and prompt catalogs from core domain services.
_Avoid_: "Core protocol leak", "resource helper".


