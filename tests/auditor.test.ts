import { describe, expect, it, beforeEach, afterEach } from "bun:test";
import { mkdtempSync, rmSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execSync } from "node:child_process";
import { Auditor, type WorkspaceAuditReport, type ReviewAuditReport, type GuardAuditReport } from "../src/core/auditor.ts";
import { TrackRepository } from "../src/core/track_repository.ts";
import { MockGitAdapter } from "../src/core/git_adapter.ts";

describe("Auditor Unified Subsystem", () => {
  let tempRepo: string;

  beforeEach(() => {
    tempRepo = mkdtempSync(join(tmpdir(), "conductor-auditor-test-"));
    execSync("git init -b main", { cwd: tempRepo });
    execSync('git config user.name "Conductor Test"', { cwd: tempRepo });
    execSync('git config user.email "test@conductor.local"', { cwd: tempRepo });
    execSync('git commit --allow-empty -m "Initial commit"', { cwd: tempRepo });

    // Minimal conductor structure
    mkdirSync(join(tempRepo, "conductor"), { recursive: true });
    writeFileSync(
      join(tempRepo, "conductor", "index.md"),
      "# Handshake\n- [Tracks](./tracks.md)\n- [Product](./product.md)\n"
    );
    writeFileSync(join(tempRepo, "conductor", "product.md"), "# Product\n");
    writeFileSync(
      join(tempRepo, "conductor", "tracks.md"),
      `# Tracks Registry\n\n---
- [~] **Track: Unified Track**
  *Link: [./tracks/unified_track_20261016/index.md](./tracks/unified_track_20261016/index.md)*
`
    );

    const trackDir = join(tempRepo, "conductor", "tracks", "unified_track_20261016");
    mkdirSync(trackDir, { recursive: true });
    writeFileSync(
      join(trackDir, "index.md"),
      "# Track Index\n"
    );
    writeFileSync(
      join(trackDir, "metadata.json"),
      JSON.stringify({ track_id: "unified_track_20261016", title: "Unified Track", status: "in_progress" }, null, 2)
    );
  });

  afterEach(() => {
    rmSync(tempRepo, { recursive: true, force: true });
  });

  describe("auditWorkspace()", () => {
    it("should return valid for well-formed workspace and tracks", () => {
      const auditor = new Auditor(tempRepo);
      const res: WorkspaceAuditReport = auditor.auditWorkspace();

      expect(res.valid).toBe(true);
      expect(res.missing_links.length).toBe(0);
      expect(res.broken_tracks.length).toBe(0);
      expect(res.ghost_commits.length).toBe(0);
    });

    it("should detect missing links in fast mode via boolean and options object", () => {
      writeFileSync(
        join(tempRepo, "conductor", "index.md"),
        "# Handshake\n- [Missing](./missing.md)\n"
      );
      const auditor = new Auditor(tempRepo);
      const resBool = auditor.auditWorkspace(true);
      expect(resBool.valid).toBe(false);
      expect(resBool.missing_links).toContain("./missing.md");

      const resOpt = auditor.auditWorkspace({ fast: true });
      expect(resOpt.valid).toBe(false);
      expect(resOpt.missing_links).toContain("./missing.md");
    });
  });

  describe("auditTrackParity() & Ghost Commits via PlanDocument AST", () => {
    it("should detect ghost commits when task commit SHA does not exist in git", () => {
      const trackDir = join(tempRepo, "conductor", "tracks", "unified_track_20261016");
      writeFileSync(
        join(trackDir, "plan.md"),
        `# Plan\n\n## Phase 1: Core\n- [x] Task: Fake Commit Task [deadbeef01234567]\n`
      );

      const auditor = new Auditor(tempRepo);
      const parity = auditor.auditTrackParity();

      expect(parity.ghost_commits.length).toBe(1);
      expect(parity.ghost_commits[0].track_id).toBe("unified_track_20261016");
      expect(parity.ghost_commits[0].sha).toBe("deadbeef01234567");
      expect(parity.ghost_commits[0].task).toBe("Fake Commit Task");

      // Full audit should also flag this
      const full = auditor.auditWorkspace();
      expect(full.valid).toBe(false);
      expect(full.ghost_commits.length).toBe(1);
    });

    it("should detect broken tracks when workspace directory or metadata is missing", () => {
      writeFileSync(
        join(tempRepo, "conductor", "tracks.md"),
        `# Tracks Registry\n\n---
- [ ] **Track: Missing Directory Track**
  *Link: [./tracks/missing_dir_track/index.md](./tracks/missing_dir_track/index.md)*
`
      );

      const auditor = new Auditor(tempRepo);
      const parity = auditor.auditTrackParity();

      expect(parity.broken_tracks.length).toBe(1);
      expect(parity.broken_tracks[0].track_id).toBe("missing_dir_track");
      expect(parity.broken_tracks[0].reasons).toContain("Missing workspace directory");
    });
  });

  describe("auditReview()", () => {
    it("should fail review if tasks lack SHAs or notes", () => {
      const trackDir = join(tempRepo, "conductor", "tracks", "unified_track_20261016");
      writeFileSync(
        join(trackDir, "plan.md"),
        `# Plan\n\n## Phase 1: Core\n- [x] Task: Missing Sha Task\n`
      );

      const auditor = new Auditor(tempRepo);
      const res: ReviewAuditReport = auditor.auditReview("unified_track_20261016", { skipTests: true });

      expect(res.valid).toBe(false);
      expect(res.plan_compliance.missing_shas.length).toBeGreaterThan(0);
      expect(res.plan_compliance.completed_tasks).toBe(1);
    });

    it("should pass review when task has valid git commit and git note", () => {
      writeFileSync(join(tempRepo, "feature.txt"), "unified auditor feature\n");
      execSync("git add feature.txt", { cwd: tempRepo });
      execSync('git commit -m "feat: unified auditor"', { cwd: tempRepo });
      const sha = execSync("git rev-parse HEAD", { cwd: tempRepo }).toString().trim();

      TrackRepository.attachGitNote(sha, "Task 1", "Implemented unified auditor", "feature.txt", tempRepo);

      const trackDir = join(tempRepo, "conductor", "tracks", "unified_track_20261016");
      writeFileSync(
        join(trackDir, "plan.md"),
        `# Plan\n\n## Phase 1: Core\n- [x] Task: Implement unified auditor [${sha.slice(0, 7)}]\n`
      );

      const auditor = new Auditor(tempRepo);
      const res: ReviewAuditReport = auditor.auditReview("unified_track_20261016", { testCommand: "true" });

      expect(res.valid).toBe(true);
      expect(res.plan_compliance.missing_shas.length).toBe(0);
      expect(res.plan_compliance.missing_notes.length).toBe(0);
      expect(res.diff_summary.files_changed).toContain("feature.txt");
    });
  });

  describe("auditGuard()", () => {
    it("should pass guard audit when workspace is valid", () => {
      const auditor = new Auditor(tempRepo);
      const guardReport: GuardAuditReport = auditor.auditGuard();

      expect(guardReport.valid).toBe(true);
      expect(guardReport.message).toContain("passed");
    });

    it("should fail guard audit when workspace has missing index links", () => {
      writeFileSync(
        join(tempRepo, "conductor", "index.md"),
        "# Handshake\n- [Missing](./missing.md)\n"
      );
      const auditor = new Auditor(tempRepo);
      const guardReport: GuardAuditReport = auditor.auditGuard("pre-commit");

      expect(guardReport.valid).toBe(false);
      expect(guardReport.errors).toBeDefined();
      expect(guardReport.errors!.length).toBeGreaterThan(0);
      expect(guardReport.message).toContain("failed");
    });
  });

  describe("MockGitAdapter Seam Integration", () => {
    it("should evaluate ghost commits and notes via injected MockGitAdapter without subprocesses", () => {
      const mockGit = new MockGitAdapter();
      // Configure mock git: reject nonexistent sha, approve valid sha
      mockGit.setExecHandler((args) => {
        if (args.includes("deadbeef^{commit}")) {
          return { stdout: "", stderr: "Not a valid object name", exitCode: 1, success: false };
        }
        return { stdout: "", stderr: "", exitCode: 0, success: true };
      });

      const auditor = new Auditor(tempRepo, mockGit);
      const trackDir = join(tempRepo, "conductor", "tracks", "unified_track_20261016");
      writeFileSync(
        join(trackDir, "plan.md"),
        `# Plan\n\n## Phase 1: Core\n- [x] Task: Missing Sha [deadbeef]\n`
      );

      const parity = auditor.auditTrackParity();
      expect(parity.ghost_commits.length).toBe(1);
      expect(parity.ghost_commits[0].sha).toBe("deadbeef");
    });
  });
});
