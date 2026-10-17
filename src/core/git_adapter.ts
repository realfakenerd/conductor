import { spawnSync } from "node:child_process";
import { EngineError } from "./types.ts";

export interface GitOptions {
  cwd?: string;
  timeoutMs?: number;
  env?: Record<string, string>;
}

export interface GitResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  success: boolean;
}

export interface GitStatusFile {
  path: string;
  status: string;
  staged: boolean;
}

export interface GitStatus {
  clean: boolean;
  branch: string | null;
  files: GitStatusFile[];
}

export interface WorktreeEntry {
  path: string;
  head: string;
  branch: string | null;
  bare?: boolean;
}

export interface GitAdapter {
  exec(args: string[], options?: GitOptions): GitResult;
  attachNote(objectSha: string, note: string, ref?: string): void;
  getNote(objectSha: string, ref?: string): string | null;
  status(options?: GitOptions): GitStatus;
  diff(target?: string, options?: GitOptions): string;
  worktreeList(options?: GitOptions): WorktreeEntry[];
}

export class SystemGitAdapter implements GitAdapter {
  private defaultCwd: string;

  constructor(defaultCwd: string = ".") {
    this.defaultCwd = defaultCwd;
  }

  exec(args: string[], options?: GitOptions): GitResult {
    const cwd = options?.cwd || this.defaultCwd;
    const timeout = options?.timeoutMs;
    const env = options?.env ? { ...process.env, ...options.env } : process.env;

    try {
      const proc = spawnSync("git", args, {
        cwd,
        timeout,
        encoding: "utf-8",
        env,
      });

      const stdout = proc.stdout ? proc.stdout.toString() : "";
      const stderr = proc.stderr ? proc.stderr.toString() : "";
      const exitCode = proc.status ?? (proc.error ? 1 : 0);

      return {
        stdout,
        stderr: proc.error ? `${stderr}\n${proc.error.message}`.trim() : stderr,
        exitCode,
        success: exitCode === 0 && !proc.error,
      };
    } catch (err: any) {
      return {
        stdout: "",
        stderr: err?.message || String(err),
        exitCode: 1,
        success: false,
      };
    }
  }

  attachNote(objectSha: string, note: string, ref?: string): void {
    const args: string[] = [];
    if (ref) {
      args.push("--ref", ref);
    }
    args.push("notes", "add", "-f", "-m", note, objectSha);

    const res = this.exec(args);
    if (!res.success) {
      throw new EngineError(`Failed to attach git note to '${objectSha}': ${res.stderr}`);
    }
  }

  getNote(objectSha: string, ref?: string): string | null {
    const args: string[] = [];
    if (ref) {
      args.push("--ref", ref);
    }
    args.push("notes", "show", objectSha);

    const res = this.exec(args);
    if (!res.success) {
      return null;
    }
    return res.stdout.trimEnd();
  }

  status(options?: GitOptions): GitStatus {
    const res = this.exec(["status", "--porcelain=v1", "-b"], options);
    if (!res.success) {
      return { clean: false, branch: null, files: [] };
    }

    const lines = res.stdout.split("\n").filter((l) => l.length > 0);
    let branch: string | null = null;
    const files: GitStatusFile[] = [];

    for (const line of lines) {
      if (line.startsWith("## ")) {
        const rawBranch = line.slice(3).trim();
        if (rawBranch.startsWith("HEAD (no branch)")) {
          branch = null;
        } else if (rawBranch.startsWith("Initial commit on ")) {
          branch = rawBranch.replace("Initial commit on ", "").trim();
        } else {
          branch = rawBranch.split("...")[0].trim();
        }
        continue;
      }

      if (line.length >= 4) {
        const indexStatus = line[0];
        const worktreeStatus = line[1];
        const filePath = line.slice(3).trim();
        const staged = indexStatus !== " " && indexStatus !== "?";
        const status = `${indexStatus}${worktreeStatus}`.trim();

        files.push({
          path: filePath,
          status,
          staged,
        });
      }
    }

    return {
      clean: files.length === 0,
      branch,
      files,
    };
  }

  diff(target?: string, options?: GitOptions): string {
    const args = target ? ["diff", target] : ["diff"];
    const res = this.exec(args, options);
    return res.stdout;
  }

  worktreeList(options?: GitOptions): WorktreeEntry[] {
    const res = this.exec(["worktree", "list", "--porcelain"], options);
    if (!res.success) {
      return [];
    }

    const entries: WorktreeEntry[] = [];
    const blocks = res.stdout.split("\n\n");

    for (const block of blocks) {
      const lines = block.trim().split("\n");
      let worktreePath = "";
      let head = "";
      let branch: string | null = null;
      let bare = false;

      for (const line of lines) {
        if (line.startsWith("worktree ")) {
          worktreePath = line.substring(9).trim();
        } else if (line.startsWith("HEAD ")) {
          head = line.substring(5).trim();
        } else if (line.startsWith("branch ")) {
          branch = line.substring(7).replace(/^refs\/heads\//, "").trim();
        } else if (line.trim() === "bare") {
          bare = true;
        }
      }

      if (worktreePath) {
        entries.push({
          path: worktreePath,
          head,
          branch,
          bare,
        });
      }
    }

    return entries;
  }
}

export class MockGitAdapter implements GitAdapter {
  public executedCommands: Array<{ args: string[]; options?: GitOptions }> = [];
  public notes: Map<string, string> = new Map();
  public statusResult: GitStatus = { clean: true, branch: "main", files: [] };
  public diffResult: string = "";
  public worktrees: WorktreeEntry[] = [];
  private execHandler?: (args: string[], options?: GitOptions) => GitResult;

  setExecHandler(handler: (args: string[], options?: GitOptions) => GitResult): void {
    this.execHandler = handler;
  }

  setStatus(status: GitStatus): void {
    this.statusResult = status;
  }

  setDiff(diff: string): void {
    this.diffResult = diff;
  }

  setWorktrees(worktrees: WorktreeEntry[]): void {
    this.worktrees = worktrees;
  }

  reset(): void {
    this.executedCommands = [];
    this.notes.clear();
    this.statusResult = { clean: true, branch: "main", files: [] };
    this.diffResult = "";
    this.worktrees = [];
    this.execHandler = undefined;
  }

  exec(args: string[], options?: GitOptions): GitResult {
    this.executedCommands.push({ args, options });
    if (this.execHandler) {
      return this.execHandler(args, options);
    }
    return {
      stdout: "",
      stderr: "",
      exitCode: 0,
      success: true,
    };
  }

  private noteKey(objectSha: string, ref?: string): string {
    return `${ref || "commits"}:${objectSha}`;
  }

  attachNote(objectSha: string, note: string, ref?: string): void {
    this.notes.set(this.noteKey(objectSha, ref), note);
  }

  getNote(objectSha: string, ref?: string): string | null {
    return this.notes.get(this.noteKey(objectSha, ref)) || null;
  }

  status(_options?: GitOptions): GitStatus {
    return this.statusResult;
  }

  diff(_target?: string, _options?: GitOptions): string {
    return this.diffResult;
  }

  worktreeList(_options?: GitOptions): WorktreeEntry[] {
    return this.worktrees;
  }
}
