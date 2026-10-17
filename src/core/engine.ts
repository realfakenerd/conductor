import { TrackRepository } from "./track_repository.ts";
import { Auditor } from "./auditor.ts";
import { determineResumption, type ResumptionResult } from "./resume.ts";
import {
  installPreCommitGuard,
  uninstallPreCommitGuard,
  checkPreCommitGuard,
  type PreCommitCheckResult,
} from "./guard.ts";
import {
  createTrackWorktree,
  listTrackWorktrees,
  removeTrackWorktree,
  type WorktreeCreateResult,
  type TrackWorktreeEntry,
} from "./worktree.ts";
import {
  resolveMcpResource,
  listMcpResources,
  listMcpPrompts,
  getMcpPrompt,
  type McpResource,
  type ResolvedMcpResource,
  type McpPrompt,
  type PromptResult,
} from "./mcp_resources.ts";
import { AdrRepository, type AdrIndexEntry } from "./adr_repository.ts";
import { AgentAdapter, type AgentDefinition, type SyncOptions } from "./agent_adapter.ts";
import { SkillScanner, type DiscoveredSkill } from "./skill_scanner.ts";
import { SkillRepository, type RegisteredSkill } from "./skill_repository.ts";
import type {
  TrackInfo,
  TrackMetadata,
  ResolveTrackResult,
  ProjectStatus,
  TrackStatus,
} from "./types.ts";
import type {
  WorkspaceAuditReport,
  ReviewAuditReport,
  GuardAuditReport,
  ReviewAuditOptions,
} from "./auditor.ts";

export interface InstallSkillOptions {
  name: string;
  party?: "1p" | "3p";
  description?: string;
  commitSha?: string;
  path?: string;
  source?: "local" | "remote";
  triggers?: string[];
}

export interface InjectSkillOptions {
  host?: "antigravity" | "claude";
  targetFile?: string;
}

/**
 * ConductorEngine is the unified application facade orchestrating all Conductor
 * domain subsystems: track lifecycle, workspace auditing, skills, agents, ADRs,
 * git guard, worktrees, resumption, and MCP resources.
 */
export class ConductorEngine {
  public readonly rootDir: string;
  public readonly trackRepo: TrackRepository;
  public readonly auditor: Auditor;
  public readonly skillScanner: SkillScanner;
  public readonly skillRepo: SkillRepository;
  public readonly agentAdapter: AgentAdapter;
  public readonly adrRepo: AdrRepository;

  constructor(rootDir: string = ".") {
    this.rootDir = rootDir;
    this.trackRepo = new TrackRepository(rootDir);
    this.auditor = new Auditor(rootDir);
    this.skillScanner = new SkillScanner();
    this.skillRepo = new SkillRepository(rootDir);
    this.agentAdapter = new AgentAdapter(rootDir);
    this.adrRepo = new AdrRepository(rootDir);
  }

  // --- Track Lifecycle ---

  initTrack(trackId: string, type: string = "feature", description: string = "New Track"): TrackMetadata {
    return this.trackRepo.initTrack(trackId, type, description);
  }

  startTrack(trackId: string): TrackMetadata {
    return this.trackRepo.startTrack(trackId);
  }

  resetTrack(trackId: string): TrackMetadata {
    return this.trackRepo.resetTrack(trackId);
  }

  completeTrack(trackId: string): TrackMetadata {
    return this.trackRepo.completeTrack(trackId);
  }

  resolveTrack(query?: string | null): ResolveTrackResult {
    return this.trackRepo.resolveTrack(query);
  }

  getStatus(trackId?: string | null): ProjectStatus {
    return this.trackRepo.getStatus(trackId);
  }

  listTracks(): TrackInfo[] {
    return this.trackRepo.listTracks();
  }

  getTrack(trackId: string): TrackInfo | undefined {
    return this.trackRepo.getTrack(trackId);
  }

  advanceTask(
    trackId: string,
    task: string,
    status: "pending" | "in_progress" | "done" | "complete",
    sha?: string | null
  ): boolean {
    return this.trackRepo.advanceTask(trackId, task, status, sha);
  }

  finishTask(
    trackId: string,
    task: string,
    sha: string,
    options: { summary: string; files?: string | null }
  ): { updated: boolean; noteAttached: boolean } {
    return this.trackRepo.finishTask(trackId, task, sha, options);
  }

  checkpointPhase(
    trackId: string,
    phase: string,
    sha: string,
    options?: { report?: string | null; summary?: string | null }
  ): { updated: boolean; noteAttached: boolean } {
    return this.trackRepo.checkpointPhase(trackId, phase, sha, options);
  }

  attachGitNote(sha: string, task: string, summary: string, files?: string | null): boolean {
    return TrackRepository.attachGitNote(sha, task, summary, files, this.rootDir);
  }

  // --- Workspace & Track Auditing ---

  auditWorkspace(options?: { fast?: boolean } | boolean): WorkspaceAuditReport {
    return this.auditor.auditWorkspace(options);
  }

  auditReview(
    trackId?: string | null,
    options?: ReviewAuditOptions
  ): ReviewAuditReport {
    return this.auditor.auditReview(trackId, options);
  }

  auditTrackReview(
    trackId?: string | null,
    options?: ReviewAuditOptions
  ): ReviewAuditReport {
    return this.auditor.auditReview(trackId, options);
  }

  auditGuard(command?: string): GuardAuditReport {
    return this.auditor.auditGuard(command);
  }

  // --- Skills ---

  discoverSkills(options?: { minScore?: number; catalogPath?: string }): DiscoveredSkill[] {
    return this.skillScanner.scan(this.rootDir, options);
  }

  listSkills(): RegisteredSkill[] {
    return this.skillRepo.list();
  }

  installSkill(options: InstallSkillOptions): RegisteredSkill {
    return this.skillRepo.register({
      name: options.name,
      party: options.party || "1p",
      description: options.description || `Skill ${options.name}`,
      commitSha: options.commitSha,
      path: options.path || `.agents/skills/${options.name}/SKILL.md`,
      source: options.source || "local",
      triggers: options.triggers,
    });
  }

  injectSkill(
    agentName: string,
    skillNames: string[],
    options?: InjectSkillOptions | ("antigravity" | "claude")
  ): import("./agent_adapter.ts").CompiledAgentManifest {
    const host: "antigravity" | "claude" =
      typeof options === "string" ? options : options?.host || "antigravity";
    const agent = this.agentAdapter.getAgent(agentName);
    if (!agent) {
      throw new Error(`Agent '${agentName}' not found`);
    }
    return this.agentAdapter.compileWithSkills(
      agent,
      host,
      skillNames,
      undefined,
      this.skillRepo
    );
  }

  // --- Agents ---

  listAgents(): AgentDefinition[] {
    return this.agentAdapter.listAgents();
  }

  syncAgents(options?: SyncOptions): { synced: string[]; errors: string[] } {
    return this.agentAdapter.syncAgents(options);
  }

  validateAgents(dir?: string): { valid: boolean; errors: string[] } {
    return this.agentAdapter.validateAgents(dir);
  }

  // --- Architecture Decision Records (ADRs) ---

  listAdrs(): AdrIndexEntry[] {
    return this.adrRepo.listAdrs();
  }

  initAdr(
    title: string,
    options?: { status?: string; context?: string; trackId?: string }
  ): AdrIndexEntry {
    return this.adrRepo.initAdr(title, options);
  }

  linkAdr(adrNumber: number, trackId: string): boolean {
    return this.adrRepo.linkAdr(adrNumber, trackId);
  }

  // --- Guard & Worktrees ---

  checkGuard(command?: string): GuardAuditReport {
    return this.auditor.auditGuard(command);
  }

  installGuard(): { installed: boolean; path: string; message: string } {
    return installPreCommitGuard(this.rootDir);
  }

  uninstallGuard(): { uninstalled: boolean; message: string } {
    return uninstallPreCommitGuard(this.rootDir);
  }

  createWorktree(trackId: string): WorktreeCreateResult {
    return createTrackWorktree(this.rootDir, trackId);
  }

  listWorktrees(): TrackWorktreeEntry[] {
    return listTrackWorktrees(this.rootDir);
  }

  removeWorktree(trackId: string): { removed: boolean; track_id: string; message?: string } {
    return removeTrackWorktree(this.rootDir, trackId);
  }

  // --- Resumption ---

  determineResumption(): ResumptionResult {
    return determineResumption(this.rootDir);
  }

  // --- MCP Resources & Prompts ---

  listResources(): McpResource[] {
    return listMcpResources();
  }

  resolveResource(uri: string): ResolvedMcpResource {
    return resolveMcpResource(uri, this.rootDir);
  }

  listPrompts(): McpPrompt[] {
    return listMcpPrompts();
  }

  getPrompt(name: string, args: Record<string, any> = {}): PromptResult {
    return getMcpPrompt(name, args);
  }
}
