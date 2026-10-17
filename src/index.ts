export {
  ConductorEngine,
  type InstallSkillOptions,
  type InjectSkillOptions,
} from "./core/engine.ts";

export { TrackRepository } from "./core/track_repository.ts";
export { Auditor } from "./core/auditor.ts";
export { IntegrityAuditor, type AuditResult, type LinkAuditItem, type TrackAuditItem } from "./core/integrity_auditor.ts";
export { ReviewAuditor, type TrackReviewAuditResult } from "./core/review_auditor.ts";
export { PlanDocument } from "./core/plan_document.ts";
export { AgentAdapter, type AgentDefinition, type SyncOptions } from "./core/agent_adapter.ts";
export { AdrRepository, type AdrIndexEntry } from "./core/adr_repository.ts";
export { SkillRepository, type RegisteredSkill, type SkillManifest } from "./core/skill_repository.ts";
export { SkillScanner, type DiscoveredSkill } from "./core/skill_scanner.ts";
export { determineResumption, type ResumptionResult } from "./core/resume.ts";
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
} from "./core/mcp_resources.ts";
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
