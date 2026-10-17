import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { AgentAdapter } from "./agent_adapter.ts";
import { TrackRepository } from "./track_repository.ts";
import { PlanDocument } from "./plan_document.ts";
import { EngineError } from "./types.ts";
import { type GitAdapter, SystemGitAdapter } from "./git_adapter.ts";

export interface BrokenTrack {
  track_id: string;
  title: string;
  reasons: string[];
}

export interface GhostCommit {
  track_id: string;
  sha: string;
  task: string;
}

export interface WorkspaceAuditReport {
  valid: boolean;
  total_links?: number;
  missing_links: string[];
  broken_tracks: BrokenTrack[];
  ghost_commits: GhostCommit[];
  subagent_errors?: string[];
  error?: string;
}

export type WorkspaceAuditResult = WorkspaceAuditReport;
export type AuditResult = WorkspaceAuditReport;

export interface TrackParityResult {
  broken_tracks: BrokenTrack[];
  ghost_commits: GhostCommit[];
}

export interface ReviewAuditReport {
  valid: boolean;
  track_id: string;
  plan_compliance: {
    total_tasks: number;
    completed_tasks: number;
    pending_tasks: number;
    missing_shas: string[];
    missing_notes: string[];
  };
  test_suite: {
    passed: boolean;
    command: string;
    output: string;
  };
  diff_summary: {
    files_changed: string[];
    insertions: number;
    deletions: number;
  };
}

export type ReviewAuditResult = ReviewAuditReport;
export type TrackReviewAuditResult = ReviewAuditReport;

export interface ReviewAuditOptions {
  skipTests?: boolean;
  testCommand?: string;
}

export interface GuardAuditReport {
  valid: boolean;
  message: string;
  errors?: string[];
}

export type GuardCheckResult = GuardAuditReport;

export interface WorkspaceAuditOptions {
  fast?: boolean;
}

export interface ResumptionStep {
  step: string;
  file: string;
}

export interface ResumptionResult {
  setup_complete: boolean;
  checklist: Record<string, boolean>;
  next_step: ResumptionStep | null;
}

export class Auditor {
  private rootDir: string;
  private conductorDir: string;
  private indexFile: string;
  private tracksDir: string;
  private registryFile: string;
  private gitAdapter: GitAdapter;

  constructor(rootDir: string = ".", gitAdapter?: GitAdapter) {
    this.rootDir = rootDir;
    this.gitAdapter = gitAdapter || new SystemGitAdapter(rootDir);
    this.conductorDir = join(this.rootDir, "conductor");
    this.indexFile = join(this.conductorDir, "index.md");
    this.tracksDir = join(this.conductorDir, "tracks");
    this.registryFile = join(this.conductorDir, "tracks.md");
  }

  auditHandshake(fast: boolean = false): { valid: boolean; totalLinks: number; missingLinks: string[]; error?: string } {
    if (!existsSync(this.indexFile)) {
      return {
        valid: false,
        totalLinks: 0,
        missingLinks: [],
        error: "Missing conductor/index.md handshake",
      };
    }

    const content = readFileSync(this.indexFile, "utf-8");
    const linkPattern = /\[.*?\]\((.*?)\)/g;
    const missingLinks: string[] = [];
    let totalLinks = 0;

    let match: RegExpExecArray | null;
    while ((match = linkPattern.exec(content)) !== null) {
      totalLinks++;
      const link = match[1];
      if (link.startsWith("http") || link.startsWith("#")) {
        continue;
      }
      const target = resolve(this.conductorDir, link);
      if (!existsSync(target)) {
        missingLinks.push(link);
      }
    }

    if (fast) {
      return {
        valid: missingLinks.length === 0,
        totalLinks,
        missingLinks,
      };
    }

    // ADR index link validation
    const adrsDir = join(this.conductorDir, "adrs");
    const adrIndex = join(adrsDir, "index.md");
    if (existsSync(adrsDir) && existsSync(adrIndex)) {
      const adrContent = readFileSync(adrIndex, "utf-8");
      const adrLinkPattern = /\[.*?\]\((.*?)\)/g;
      let am: RegExpExecArray | null;
      while ((am = adrLinkPattern.exec(adrContent)) !== null) {
        totalLinks++;
        const link = am[1];
        if (link.startsWith("http") || link.startsWith("#")) continue;
        const target = resolve(adrsDir, link);
        if (!existsSync(target)) {
          missingLinks.push(`conductor/adrs/${link}`);
        }
      }
    }

    return {
      valid: missingLinks.length === 0,
      totalLinks,
      missingLinks,
    };
  }

  auditTrackParity(): TrackParityResult {
    const brokenTracks: BrokenTrack[] = [];
    const ghostCommits: GhostCommit[] = [];

    if (!existsSync(this.registryFile)) {
      return { broken_tracks: brokenTracks, ghost_commits: ghostCommits };
    }

    const regContent = readFileSync(this.registryFile, "utf-8");
    const trackPattern = /-\s*\[([ x~])\]\s*\*\*Track:\s*(.*?)\*\*\s*\n\s*\*Link:\s*\[\.\/tracks\/(.*?)\/index\.md\]/g;
    let match: RegExpExecArray | null;

    const isGit = existsSync(join(this.rootDir, ".git"));

    while ((match = trackPattern.exec(regContent)) !== null) {
      const title = match[2].trim();
      const tid = match[3].trim();
      const trackDir = join(this.tracksDir, tid);
      const trackIdx = join(trackDir, "index.md");
      const trackMeta = join(trackDir, "metadata.json");

      const reasons: string[] = [];
      if (!existsSync(trackDir)) {
        reasons.push("Missing workspace directory");
      }
      if (!existsSync(trackIdx)) {
        reasons.push("Missing index.md");
      }
      if (!existsSync(trackMeta)) {
        reasons.push("Missing metadata.json");
      }

      if (reasons.length > 0) {
        brokenTracks.push({
          track_id: tid,
          title,
          reasons,
        });
      }

      // Check ghost commits via PlanDocument AST
      if (isGit && existsSync(trackDir)) {
        const planFile = join(trackDir, "plan.md");
        if (existsSync(planFile)) {
          const planDoc = PlanDocument.fromFile(planFile);
          const summary = planDoc.summary();
          for (const task of summary.tasks) {
            if (task.status === "complete" && task.sha) {
              const checkRes = this.gitAdapter.exec(["cat-file", "-e", `${task.sha}^{commit}`], {
                cwd: this.rootDir,
              });
              if (!checkRes.success) {
                ghostCommits.push({
                  track_id: tid,
                  sha: task.sha,
                  task: task.task,
                });
              }
            }
          }
        }
      }
    }

    return {
      broken_tracks: brokenTracks,
      ghost_commits: ghostCommits,
    };
  }

  auditWorkspace(options?: WorkspaceAuditOptions | boolean): WorkspaceAuditReport {
    const fast = typeof options === "boolean" ? options : Boolean(options?.fast);
    const handshake = this.auditHandshake(fast);
    if (!handshake.valid && handshake.error) {
      return {
        valid: false,
        error: handshake.error,
        missing_links: [],
        broken_tracks: [],
        ghost_commits: [],
      };
    }

    if (fast) {
      return {
        valid: handshake.valid,
        total_links: handshake.totalLinks,
        missing_links: handshake.missingLinks,
        broken_tracks: [],
        ghost_commits: [],
      };
    }

    const parity = this.auditTrackParity();

    // Subagent definitions validation
    const subagentErrors: string[] = [];
    const agentsDir = join(this.rootDir, "agents");
    if (existsSync(agentsDir)) {
      const adapter = new AgentAdapter(this.rootDir, agentsDir);
      const val = adapter.validateAgents();
      if (!val.valid) {
        subagentErrors.push(...val.errors);
      }
    }

    const isValid =
      handshake.valid &&
      parity.broken_tracks.length === 0 &&
      parity.ghost_commits.length === 0 &&
      subagentErrors.length === 0;

    return {
      valid: isValid,
      total_links: handshake.totalLinks,
      missing_links: handshake.missingLinks,
      broken_tracks: parity.broken_tracks,
      ghost_commits: parity.ghost_commits,
      subagent_errors: subagentErrors,
    };
  }

  // Backward compatibility alias for IntegrityAuditor callers
  audit(fast: boolean = false): WorkspaceAuditReport {
    return this.auditWorkspace(fast);
  }

  auditReview(trackId?: string | null, options: ReviewAuditOptions = {}): ReviewAuditReport {
    const repo = new TrackRepository(this.rootDir, this.gitAdapter);
    let targetTrackId = trackId;

    if (!targetTrackId) {
      const tracks = repo.listTracks();
      const active = tracks.find((t) => t.status === "in_progress") || tracks.find((t) => t.status === "new" || t.status === "pending");
      if (!active) {
        throw new EngineError("No active track found to audit.");
      }
      targetTrackId = active.track_id;
    }

    const planPath = join(this.tracksDir, targetTrackId, "plan.md");
    if (!existsSync(planPath)) {
      throw new EngineError(`Plan file not found for track ${targetTrackId}: ${planPath}`);
    }

    const planDoc = PlanDocument.fromFile(planPath);
    const planSummary = planDoc.summary();

    const missingShas: string[] = [];
    const missingNotes: string[] = [];
    const validShas: string[] = [];

    // Parse each completed task from PlanDocument AST
    for (const task of planSummary.tasks) {
      if (task.status === "complete") {
        const taskName = task.task;
        const sha = task.sha;

        if (!sha) {
          missingShas.push(`Task: '${taskName}' has no recorded commit SHA`);
        } else {
          // Check if commit exists in git
          const commitCheck = this.gitAdapter.exec(["cat-file", "-e", `${sha}^{commit}`], {
            cwd: this.rootDir,
          });
          if (!commitCheck.success) {
            missingShas.push(`Task: '${taskName}' recorded non-existent commit SHA: ${sha}`);
          } else {
            validShas.push(sha);
            // Check git notes
            const note = this.gitAdapter.getNote(sha);
            if (!note) {
              missingNotes.push(`Task: '${taskName}' [${sha.slice(0, 7)}] has no attached git note`);
            }
          }
        }
      }
    }

    // Diff summary
    const diffSummary = {
      files_changed: [] as string[],
      insertions: 0,
      deletions: 0,
    };

    if (validShas.length > 0) {
      const firstSha = validShas[0];
      const lastSha = validShas[validShas.length - 1];

      let baseRevision = `${firstSha}~1`;
      const parentCheck = this.gitAdapter.exec(["rev-parse", "--verify", `${firstSha}~1`], {
        cwd: this.rootDir,
      });
      if (!parentCheck.success) {
        const emptyTree = "4b825dc642cb6eb9a060e54bf8d69288fbee4904";
        baseRevision = emptyTree;
      }

      const diffProc = this.gitAdapter.exec(["diff", "--numstat", `${baseRevision}..${lastSha}`, "--", ".", ":!conductor"], {
        cwd: this.rootDir,
      });

      if (diffProc.success && diffProc.stdout) {
        for (const line of diffProc.stdout.trim().split("\n")) {
          const parts = line.split("\t");
          if (parts.length >= 3) {
            const ins = parseInt(parts[0], 10) || 0;
            const del = parseInt(parts[1], 10) || 0;
            const file = parts[2].trim();
            if (file) {
              diffSummary.files_changed.push(file);
              diffSummary.insertions += ins;
              diffSummary.deletions += del;
            }
          }
        }
      }
    }

    // Test runner execution
    let testPassed = true;
    let testCommand = options.testCommand || "bun test";
    let testOutput = "";

    if (options.skipTests) {
      testCommand = "skipped";
      testOutput = "Test execution skipped via options";
    } else {
      const testProc = spawnSync(testCommand, {
        cwd: this.rootDir,
        shell: true,
        encoding: "utf-8",
      });
      testPassed = testProc.status === 0;
      testOutput = (testProc.stdout || "") + (testProc.stderr || "");
    }

    const isValid = missingShas.length === 0 && missingNotes.length === 0 && testPassed;

    return {
      valid: isValid,
      track_id: targetTrackId,
      plan_compliance: {
        total_tasks: planSummary.total_tasks,
        completed_tasks: planSummary.completed_tasks,
        pending_tasks: planSummary.pending_tasks,
        missing_shas: missingShas,
        missing_notes: missingNotes,
      },
      test_suite: {
        passed: testPassed,
        command: testCommand,
        output: testOutput.slice(0, 2000),
      },
      diff_summary: diffSummary,
    };
  }

  auditTrackReview(trackId?: string | null, options: ReviewAuditOptions = {}): ReviewAuditReport {
    return this.auditReview(trackId, options);
  }

  auditGuard(command: string = "check"): GuardAuditReport {
    const ws = this.auditWorkspace();
    const errors: string[] = [];

    if (ws.missing_links && ws.missing_links.length > 0) {
      errors.push(`Missing handshake index links: ${ws.missing_links.join(", ")}`);
    }
    if (ws.broken_tracks && ws.broken_tracks.length > 0) {
      errors.push(`Broken tracks without workspaces: ${ws.broken_tracks.map((t) => t.track_id).join(", ")}`);
    }
    if (ws.ghost_commits && ws.ghost_commits.length > 0) {
      errors.push(`Ghost commits found: ${ws.ghost_commits.map((g) => `${g.track_id}:${g.sha.slice(0, 7)}`).join(", ")}`);
    }
    if (ws.subagent_errors && ws.subagent_errors.length > 0) {
      errors.push(...ws.subagent_errors);
    }
    if (ws.error) {
      errors.push(ws.error);
    }

    if (errors.length > 0) {
      return {
        valid: false,
        message: `Pre-commit guard audit failed${command && command !== "check" ? ` for command '${command}'` : ""}.`,
        errors,
      };
    }

    return {
      valid: true,
      message: `Pre-commit guard audit passed${command && command !== "check" ? ` for command '${command}'` : ""}. Integrity verified.`,
    };
  }

  determineResumption(): ResumptionResult {
    return determineResumption(this.rootDir);
  }
}

export function determineResumption(rootDir: string = "."): ResumptionResult {
  const conductorDir = join(rootDir, "conductor");
  const files = [
    "product.md",
    "product-guidelines.md",
    "tech-stack.md",
    "code_styleguides",
    "workflow.md",
  ];

  const checklist: Record<string, boolean> = {};
  for (const filename of files) {
    checklist[filename] = existsSync(join(conductorDir, filename));
  }

  const setupComplete = existsSync(join(conductorDir, "index.md"));
  let nextStep: ResumptionStep | null = null;

  const chain: [string, string][] = [
    ["product.md", "Product Definition"],
    ["product-guidelines.md", "Product Guidelines"],
    ["tech-stack.md", "Technology Stack"],
    ["code_styleguides", "Code Style Guides"],
    ["workflow.md", "Workflow Configuration"],
  ];

  for (const [filename, stepName] of chain) {
    if (!checklist[filename]) {
      nextStep = {
        step: stepName,
        file: filename,
      };
      break;
    }
  }

  return {
    setup_complete: setupComplete,
    checklist,
    next_step: nextStep,
  };
}
