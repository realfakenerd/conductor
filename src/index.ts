export {
  ConductorEngine,
  type InstallSkillOptions,
  type InjectSkillOptions,
} from "./core/engine.ts";

export { TrackRepository } from "./core/track_repository.ts";
export {
  Auditor,
  type WorkspaceAuditReport,
  type ReviewAuditReport,
  type GuardAuditReport,
  type WorkspaceAuditResult,
  type ReviewAuditResult,
  type TrackReviewAuditResult,
  type AuditResult,
  type BrokenTrack,
  type GhostCommit,
  type ReviewAuditOptions,
  type TrackParityResult,
  determineResumption,
  type ResumptionResult,
  type ResumptionStep,
} from "./core/auditor.ts";
export { PlanDocument } from "./core/plan_document.ts";
export { AgentAdapter, type AgentDefinition, type SyncOptions } from "./core/agent_adapter.ts";
export { AdrRepository, type AdrIndexEntry } from "./core/adr_repository.ts";
export { SkillRepository, type RegisteredSkill, type SkillManifest } from "./core/skill_repository.ts";
export { SkillScanner, type DiscoveredSkill } from "./core/skill_scanner.ts";
export {
  checkPreCommitGuard,
  installPreCommitGuard,
  uninstallPreCommitGuard,
  Guard,
  type GuardCheckResult,
  type GuardInstallResult,
  type GuardUninstallResult,
  type PreCommitCheckResult,
} from "./core/guard.ts";
export {
  createTrackWorktree,
  listTrackWorktrees,
  removeTrackWorktree,
  WorktreeManager,
  type WorktreeCreateResult,
  type TrackWorktreeEntry,
} from "./core/worktree.ts";
export {
  type GitAdapter,
  type GitOptions,
  type GitResult,
  type GitStatus,
  type GitStatusFile,
  type WorktreeEntry,
  SystemGitAdapter,
  MockGitAdapter,
} from "./core/git_adapter.ts";
export {
  resolveMcpResource,
  listMcpResources,
  listMcpPrompts,
  getMcpPrompt,
  type McpResource,
  type ResolvedMcpResource,
  type McpPrompt,
  type PromptResult,
  type McpResourceDefinition,
  type ResolvedResource,
  type McpPromptArgument,
  type McpPromptDefinition,
  type McpPromptMessage,
  type McpPromptResult,
} from "./mcp/resources.ts";
export {
  EngineError,
  type TrackStatus,
  type TrackMetadata,
  type TrackInfo,
  type ResolveTrackResult,
  type TaskSummary,
  type PlanSummary,
  type ProjectTrackCounts,
  type ActiveTrackSummary,
  type ProjectStatus,
} from "./core/types.ts";
