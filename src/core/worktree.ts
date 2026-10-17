import { existsSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { EngineError } from "./types.ts";
import { type GitAdapter, SystemGitAdapter } from "./git_adapter.ts";

export interface TrackWorktreeInfo {
  track_id: string;
  branch: string;
  worktree_path: string;
}

export type WorktreeCreateResult = TrackWorktreeInfo;
export type TrackWorktreeEntry = TrackWorktreeInfo;

export interface RemoveWorktreeResult {
  track_id: string;
  removed: boolean;
}

export function getWorktreeBaseDir(rootDir: string = "."): string {
  return join(rootDir, ".conductor", "worktrees");
}

export class WorktreeManager {
  private rootDir: string;
  private gitAdapter: GitAdapter;

  constructor(rootDir: string = ".", gitAdapter?: GitAdapter) {
    this.rootDir = rootDir;
    this.gitAdapter = gitAdapter || new SystemGitAdapter(rootDir);
  }

  create(trackId: string): TrackWorktreeInfo {
    if (!trackId || !/^[a-zA-Z0-9_-]+$/.test(trackId)) {
      throw new EngineError(`Invalid track_id: '${trackId}'`);
    }

    const baseDir = getWorktreeBaseDir(this.rootDir);
    if (!existsSync(baseDir)) {
      mkdirSync(baseDir, { recursive: true });
    }

    const worktreePath = join(baseDir, trackId);
    const branchName = `track/${trackId}`;

    if (existsSync(worktreePath)) {
      throw new EngineError(`Worktree path '${worktreePath}' already exists`);
    }

    const res = this.gitAdapter.exec(["worktree", "add", "-B", branchName, worktreePath], {
      cwd: this.rootDir,
    });
    if (!res.success) {
      throw new EngineError(`Failed to create git worktree: ${res.stderr || "unknown error"}`);
    }

    return {
      track_id: trackId,
      branch: branchName,
      worktree_path: worktreePath,
    };
  }

  list(): TrackWorktreeInfo[] {
    const baseDir = getWorktreeBaseDir(this.rootDir);
    const worktrees = this.gitAdapter.worktreeList({ cwd: this.rootDir });
    const results: TrackWorktreeInfo[] = [];

    for (const wt of worktrees) {
      if (wt.path.includes(baseDir) || (wt.branch && wt.branch.startsWith("track/"))) {
        const parts = wt.path.split("/");
        const trackId = parts[parts.length - 1];
        results.push({
          track_id: trackId,
          branch: wt.branch || `track/${trackId}`,
          worktree_path: wt.path,
        });
      }
    }

    return results;
  }

  remove(trackId: string): RemoveWorktreeResult {
    const baseDir = getWorktreeBaseDir(this.rootDir);
    const worktreePath = join(baseDir, trackId);

    const res = this.gitAdapter.exec(["worktree", "remove", "--force", worktreePath], {
      cwd: this.rootDir,
    });
    if (!res.success) {
      // If git worktree command failed, remove directory directly and prune
      if (existsSync(worktreePath)) {
        rmSync(worktreePath, { recursive: true, force: true });
      }
      this.gitAdapter.exec(["worktree", "prune"], { cwd: this.rootDir });
    }

    return {
      track_id: trackId,
      removed: true,
    };
  }
}

export function createTrackWorktree(
  rootDir: string = ".",
  trackId: string,
  gitAdapter?: GitAdapter
): TrackWorktreeInfo {
  return new WorktreeManager(rootDir, gitAdapter).create(trackId);
}

export function listTrackWorktrees(
  rootDir: string = ".",
  gitAdapter?: GitAdapter
): TrackWorktreeInfo[] {
  return new WorktreeManager(rootDir, gitAdapter).list();
}

export function removeTrackWorktree(
  rootDir: string = ".",
  trackId: string,
  gitAdapter?: GitAdapter
): RemoveWorktreeResult {
  return new WorktreeManager(rootDir, gitAdapter).remove(trackId);
}
