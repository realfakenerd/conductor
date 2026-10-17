import { describe, expect, it, beforeEach, afterEach } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execSync } from "node:child_process";
import {
  type GitAdapter,
  SystemGitAdapter,
  MockGitAdapter,
  type GitStatus,
  type WorktreeEntry,
} from "../src/core/git_adapter.ts";

describe("GitAdapter Seam", () => {
  describe("MockGitAdapter (In-Memory Deterministic Unit)", () => {
    let mock: MockGitAdapter;

    beforeEach(() => {
      mock = new MockGitAdapter();
    });

    it("should record executed commands", () => {
      const res = mock.exec(["status", "--porcelain"]);
      expect(res.success).toBe(true);
      expect(res.exitCode).toBe(0);
      expect(mock.executedCommands.length).toBe(1);
      expect(mock.executedCommands[0].args).toEqual(["status", "--porcelain"]);
    });

    it("should allow custom execHandler override", () => {
      mock.setExecHandler((args) => {
        if (args[0] === "rev-parse") {
          return { stdout: "abcdef123456", stderr: "", exitCode: 0, success: true };
        }
        return { stdout: "", stderr: "unknown command", exitCode: 1, success: false };
      });

      const okRes = mock.exec(["rev-parse", "HEAD"]);
      expect(okRes.success).toBe(true);
      expect(okRes.stdout).toBe("abcdef123456");

      const failRes = mock.exec(["bad-cmd"]);
      expect(failRes.success).toBe(false);
      expect(failRes.exitCode).toBe(1);
    });

    it("should store and retrieve git notes in-memory", () => {
      const sha = "a1b2c3d4e5f6";
      expect(mock.getNote(sha)).toBeNull();

      mock.attachNote(sha, "Task: Git Seam\nSummary: Done");
      expect(mock.getNote(sha)).toBe("Task: Git Seam\nSummary: Done");

      // Custom ref support
      mock.attachNote(sha, "Checkpoint verification report", "refs/notes/checkpoints");
      expect(mock.getNote(sha, "refs/notes/checkpoints")).toBe("Checkpoint verification report");
      // Default ref note still intact
      expect(mock.getNote(sha)).toBe("Task: Git Seam\nSummary: Done");
    });

    it("should return configured status, diff, and worktreeList", () => {
      const customStatus: GitStatus = {
        clean: false,
        branch: "feature/test",
        files: [{ path: "file.ts", status: "M", staged: false }],
      };
      mock.setStatus(customStatus);
      expect(mock.status()).toEqual(customStatus);

      mock.setDiff("diff --git a/file.ts b/file.ts\n+added line");
      expect(mock.diff()).toContain("+added line");

      const sampleWorktrees: WorktreeEntry[] = [
        { path: "/repo", head: "1234567", branch: "main" },
        { path: "/repo/.conductor/worktrees/track1", head: "abcdef0", branch: "track/track1" },
      ];
      mock.setWorktrees(sampleWorktrees);
      expect(mock.worktreeList()).toEqual(sampleWorktrees);
    });

    it("should reset recorded commands and notes", () => {
      mock.exec(["status"]);
      mock.attachNote("123", "note");
      expect(mock.executedCommands.length).toBe(1);
      expect(mock.getNote("123")).toBe("note");

      mock.reset();
      expect(mock.executedCommands.length).toBe(0);
      expect(mock.getNote("123")).toBeNull();
    });
  });

  describe("SystemGitAdapter (Live Subprocess Guard)", () => {
    let tempRepo: string;
    let git: SystemGitAdapter;

    beforeEach(() => {
      tempRepo = mkdtempSync(join(tmpdir(), "conductor-git-adapter-test-"));
      execSync("git init -b main", { cwd: tempRepo });
      execSync('git config user.name "Conductor Test"', { cwd: tempRepo });
      execSync('git config user.email "test@conductor.local"', { cwd: tempRepo });
      execSync('git commit --allow-empty -m "Initial commit"', { cwd: tempRepo });
      git = new SystemGitAdapter(tempRepo);
    });

    afterEach(() => {
      rmSync(tempRepo, { recursive: true, force: true });
    });

    it("should execute valid and invalid git commands safely", () => {
      const valid = git.exec(["status", "--porcelain"]);
      expect(valid.success).toBe(true);
      expect(valid.exitCode).toBe(0);

      const invalid = git.exec(["non-existent-subcommand"]);
      expect(invalid.success).toBe(false);
      expect(invalid.exitCode).not.toBe(0);
      expect(invalid.stderr).toContain("is not a git command");
    });

    it("should parse status accurately for clean and dirty repos", () => {
      const cleanStatus = git.status();
      expect(cleanStatus.clean).toBe(true);
      expect(cleanStatus.branch).toBe("main");
      expect(cleanStatus.files.length).toBe(0);

      // Create an untracked file
      writeFileSync(join(tempRepo, "hello.txt"), "hello world");
      const dirtyStatus = git.status();
      expect(dirtyStatus.clean).toBe(false);
      expect(dirtyStatus.files.length).toBe(1);
      expect(dirtyStatus.files[0].path).toBe("hello.txt");
    });

    it("should produce diffs for modified files", () => {
      writeFileSync(join(tempRepo, "tracked.txt"), "line 1\n");
      execSync("git add tracked.txt && git commit -m 'add tracked.txt'", { cwd: tempRepo });

      writeFileSync(join(tempRepo, "tracked.txt"), "line 1\nline 2\n");
      const diffOutput = git.diff();
      expect(diffOutput).toContain("+line 2");
    });

    it("should attach and retrieve git notes", () => {
      const headSha = execSync("git rev-parse HEAD", { cwd: tempRepo, encoding: "utf-8" }).trim();
      expect(git.getNote(headSha)).toBeNull();

      git.attachNote(headSha, "Task: Implementation\nSummary: Verified");
      const fetched = git.getNote(headSha);
      expect(fetched).toContain("Task: Implementation");
      expect(fetched).toContain("Summary: Verified");
    });

    it("should list worktrees via worktreeList", () => {
      const list = git.worktreeList();
      expect(list.length).toBeGreaterThanOrEqual(1);
      expect(list[0].branch).toBe("main");
      expect(list[0].path).toBe(tempRepo);
    });
  });
});
