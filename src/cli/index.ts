#!/usr/bin/env bun
import { ConductorEngine } from "../core/engine.ts";

export function parseArgs(args: string[]) {
  const flags: Record<string, string | boolean> = {};
  const positional: string[] = [];

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const next = args[i + 1];
      if (next && !next.startsWith("--")) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = true;
      }
    } else {
      positional.push(arg);
    }
  }

  return { flags, positional };
}

export async function runCli(argv: string[]) {
  const { flags, positional } = parseArgs(argv);
  const rootDir = (flags["root-dir"] as string) || ".";
  const jsonMode = Boolean(flags["json"]);
  const command = positional[0];

  if (!command) {
    console.log("Usage: conductor <command> [options]");
    console.log("Commands: resume, verify, status, list, track, note, guard, worktree, resource, review, adr, agent, skill");
    process.exit(0);
  }

  const engine = new ConductorEngine(rootDir);

  if (command === "resume") {
    const res = engine.determineResumption();
    console.log(JSON.stringify(res, null, 2));
    return;
  }

  if (command === "verify") {
    const fast = Boolean(flags["fast"]);
    const res = engine.auditWorkspace(fast);
    console.log(JSON.stringify(res, null, 2));
    return;
  }

  if (command === "list") {
    const tracks = engine.listTracks();
    if (jsonMode) {
      console.log(JSON.stringify(tracks, null, 2));
    } else {
      if (tracks.length === 0) {
        console.log("No registered tracks found.");
      } else {
        console.log("Registered Tracks:");
        for (const t of tracks) {
          const marker = t.status === "complete" ? "[x]" : t.status === "in_progress" ? "[~]" : "[ ]";
          console.log(`- ${marker} ${t.track_id}: ${t.title} (${t.status})`);
        }
      }
    }
    return;
  }

  if (command === "status") {
    const trackId = (flags["track"] as string) || null;
    const verbose = Boolean(flags["verbose"]);
    const status = engine.getStatus(trackId);

    if (jsonMode) {
      console.log(JSON.stringify(status, null, 2));
    } else if (verbose) {
      const t = status.tracks;
      console.log(`Project Status Overview (${status.timestamp})`);
      console.log(`Tracks: ${t.total} total (${t.complete} complete, ${t.in_progress} in_progress, ${t.pending} pending)`);
      const at = status.active_track;
      if (at) {
        console.log(`\nActive Track: ${at.track_id} - ${at.title} [${at.status}]`);
        console.log(`Progress: ${at.completed_tasks}/${at.total_tasks} tasks complete (${at.progress_percent}%)`);
        if (at.current_task) console.log(`Current Task: ${at.current_task} (Phase: ${at.current_phase})`);
        if (at.next_pending_task) console.log(`Next Pending: ${at.next_pending_task}`);
      } else {
        console.log("\nNo active track.");
      }
    } else {
      const t = status.tracks;
      const at = status.active_track;
      let activeStr = "none";
      if (at) {
        activeStr = `${at.track_id} [${at.completed_tasks}/${at.total_tasks}]`;
        if (at.current_task) activeStr += ` -> Task: ${at.current_task}`;
      }
      console.log(`conductor: ${t.complete}/${t.total} tracks complete | active: ${activeStr}`);
    }
    return;
  }

  if (command === "track") {
    const sub = positional[1];

    if (sub === "init") {
      const trackId = positional[2];
      const type = (flags["type"] as string) || "feature";
      const desc = (flags["description"] as string) || "New Track";
      const res = engine.initTrack(trackId, type, desc);
      console.log(JSON.stringify(res, null, 2));
      return;
    }

    if (sub === "start") {
      const trackId = positional[2];
      const res = engine.startTrack(trackId);
      console.log(JSON.stringify(res, null, 2));
      return;
    }

    if (sub === "reset") {
      const trackId = positional[2];
      const res = engine.resetTrack(trackId);
      console.log(JSON.stringify(res, null, 2));
      return;
    }

    if (sub === "complete") {
      const trackId = positional[2];
      const res = engine.completeTrack(trackId);
      console.log(JSON.stringify(res, null, 2));
      return;
    }

    if (sub === "resolve") {
      const query = (flags["query"] as string) || null;
      const res = engine.resolveTrack(query);
      if (jsonMode) {
        console.log(JSON.stringify(res, null, 2));
      } else {
        if (res.status === "matched" && res.track) {
          console.log(`Matched Track: ${res.track.track_id} - ${res.track.title} [${res.track.status}]`);
        } else if (res.status === "ambiguous") {
          console.log("Ambiguous matches found:");
          for (const c of res.candidates) {
            console.log(`- ${c.track_id}: ${c.title} [${c.status}]`);
          }
        } else if (res.status === "not_found") {
          console.log(`No track matching query '${query}' found.`);
        } else if (res.status === "all_complete") {
          console.log("All registered tracks are complete.");
        } else {
          console.log("No registered tracks available.");
        }
      }
      return;
    }

    if (sub === "advance") {
      const trackId = positional[2];
      const task = flags["task"] as string;
      const status = flags["status"] as "pending" | "in_progress" | "done" | "complete";
      const sha = (flags["sha"] as string) || null;

      const updated = engine.advanceTask(trackId, task, status, sha);

      console.log(
        JSON.stringify(
          {
            track_id: trackId,
            task_name: task,
            status,
            updated,
          },
          null,
          2
        )
      );
      return;
    }

    if (sub === "finish") {
      const trackId = positional[2];
      const task = flags["task"] as string;
      const sha = flags["sha"] as string;
      const summary = flags["summary"] as string;
      const files = (flags["files"] as string) || null;

      const res = engine.finishTask(trackId, task, sha, { summary, files });

      console.log(
        JSON.stringify(
          {
            track_id: trackId,
            task_name: task,
            sha,
            status: "done",
            note_attached: res.noteAttached,
            updated: res.updated,
          },
          null,
          2
        )
      );
      return;
    }

    if (sub === "checkpoint") {
      const trackId = positional[2];
      const phase = flags["phase"] as string;
      const sha = flags["sha"] as string;
      const report = (flags["report"] as string) || null;
      const summary = (flags["summary"] as string) || null;

      const res = engine.checkpointPhase(trackId, phase, sha, { report, summary });

      console.log(
        JSON.stringify(
          {
            track_id: trackId,
            phase,
            sha,
            status: "checkpointed",
            note_attached: res.noteAttached,
            updated: res.updated,
          },
          null,
          2
        )
      );
      return;
    }
  }

  if (command === "note") {
    const sha = positional[1];
    const task = flags["task"] as string;
    const summary = flags["summary"] as string;
    const files = (flags["files"] as string) || null;
    const ok = engine.attachGitNote(sha, task, summary, files);
    console.log(JSON.stringify({ success: ok }));
    return;
  }

  if (command === "guard") {
    const sub = positional[1];
    if (sub === "install") {
      const result = engine.installGuard();
      console.log(JSON.stringify(result, null, 2));
      return;
    }
    if (sub === "uninstall") {
      const result = engine.uninstallGuard();
      console.log(JSON.stringify(result, null, 2));
      return;
    }
    if (sub === "check") {
      const result = engine.checkGuard();
      console.log(JSON.stringify(result, null, 2));
      if (!result.valid) {
        process.exit(1);
      }
      return;
    }
    console.error(`Unknown guard subcommand: ${sub}. Supported: install, uninstall, check`);
    process.exit(1);
  }

  if (command === "worktree") {
    const sub = positional[1];
    if (sub === "create") {
      const trackId = positional[2] || (flags["track"] as string);
      if (!trackId) {
        console.error("Missing track_id for worktree create");
        process.exit(1);
      }
      const result = engine.createWorktree(trackId);
      console.log(JSON.stringify(result, null, 2));
      return;
    }
    if (sub === "list") {
      const result = engine.listWorktrees();
      console.log(JSON.stringify(result, null, 2));
      return;
    }
    if (sub === "remove") {
      const trackId = positional[2] || (flags["track"] as string);
      if (!trackId) {
        console.error("Missing track_id for worktree remove");
        process.exit(1);
      }
      const result = engine.removeWorktree(trackId);
      console.log(JSON.stringify(result, null, 2));
      return;
    }
    console.error(`Unknown worktree subcommand: ${sub}. Supported: create, list, remove`);
    process.exit(1);
  }

  if (command === "resource") {
    const uri = positional[1];
    if (!uri || uri === "list") {
      const resources = engine.listResources();
      console.log(JSON.stringify(resources, null, 2));
      return;
    }
    const resolved = engine.resolveResource(uri);
    console.log(resolved.text);
    return;
  }

  if (command === "review") {
    const sub = positional[1];
    if (!sub || sub === "verify" || sub === "check") {
      const trackId = (flags["track"] as string) || null;
      const skipTests = Boolean(flags["skip-tests"]);
      const testCmd = (flags["test-command"] as string) || undefined;
      const res = engine.auditTrackReview(trackId, { skipTests, testCommand: testCmd });
      if (jsonMode) {
        console.log(JSON.stringify(res, null, 2));
      } else {
        console.log(`Review Audit for Track: ${res.track_id}`);
        console.log(`Status: ${res.valid ? "PASS" : "FAIL"}`);
        console.log(`Plan Tasks: ${res.plan_compliance.completed_tasks}/${res.plan_compliance.total_tasks} completed`);
        if (res.plan_compliance.missing_shas.length > 0) {
          console.log(`Missing SHAs (${res.plan_compliance.missing_shas.length}):`);
          for (const m of res.plan_compliance.missing_shas) console.log(`  - ${m}`);
        }
        if (res.plan_compliance.missing_notes.length > 0) {
          console.log(`Missing Notes (${res.plan_compliance.missing_notes.length}):`);
          for (const m of res.plan_compliance.missing_notes) console.log(`  - ${m}`);
        }
        console.log(`Test Suite: ${res.test_suite.passed ? "PASS" : "FAIL"} (${res.test_suite.command})`);
        console.log(`Diff: ${res.diff_summary.files_changed.length} files changed (+${res.diff_summary.insertions}, -${res.diff_summary.deletions})`);
      }
      if (!res.valid) {
        process.exit(1);
      }
      return;
    }
    console.error(`Unknown review subcommand: ${sub}. Supported: verify, check`);
    process.exit(1);
  }

  if (command === "adr") {
    const sub = positional[1];

    if (!sub || sub === "list") {
      const adrs = engine.listAdrs();
      if (jsonMode) {
        console.log(JSON.stringify(adrs, null, 2));
      } else {
        if (adrs.length === 0) {
          console.log("No registered ADRs found.");
        } else {
          console.log("Architecture Decision Records (ADRs):");
          for (const a of adrs) {
            const tracksStr = a.linked_tracks.length > 0 ? ` [tracks: ${a.linked_tracks.join(", ")}]` : "";
            console.log(`- ${String(a.number).padStart(4, "0")}: ${a.title} (${a.status})${tracksStr}`);
          }
        }
      }
      return;
    }

    if (sub === "init") {
      const title = positional[2];
      if (!title) {
        console.error("Missing title for ADR init");
        process.exit(1);
      }
      const status = (flags["status"] as string) || "proposed";
      const context = (flags["context"] as string) || undefined;
      const trackId = (flags["track"] as string) || undefined;
      const res = engine.initAdr(title, { status, context, trackId });
      console.log(JSON.stringify(res, null, 2));
      return;
    }

    if (sub === "link") {
      const numStr = positional[2];
      const trackId = (flags["track"] as string) || positional[3];
      if (!numStr || !trackId) {
        console.error("Usage: conductor adr link <adr_number> --track <track_id>");
        process.exit(1);
      }
      const num = parseInt(numStr, 10);
      const res = engine.linkAdr(num, trackId);
      console.log(JSON.stringify({ adr_number: num, track_id: trackId, linked: res }, null, 2));
      return;
    }

    console.error(`Unknown adr subcommand: ${sub}. Supported: list, init, link`);
    process.exit(1);
  }

  if (command === "agent") {
    const sub = positional[1] || "list";

    if (sub === "list") {
      const agents = engine.listAgents();
      if (jsonMode) {
        console.log(JSON.stringify(agents, null, 2));
      } else {
        console.log(`Discovered ${agents.length} subagents:`);
        for (const a of agents) {
          console.log(`- ${a.name}: ${a.description} [${a.capabilities.join(", ")}]`);
        }
      }
      return;
    }

    if (sub === "sync") {
      const host = (flags["host"] as "antigravity" | "claude" | "all") || "antigravity";
      const targetDir = flags["target-dir"] as string | undefined;
      const excludeMcp = Boolean(flags["exclude-mcp"]);
      const availableTools = flags["available-tools"]
        ? (flags["available-tools"] as string).split(",").map((s) => s.trim())
        : undefined;
      const unsupportedTools = flags["unsupported-tools"]
        ? (flags["unsupported-tools"] as string).split(",").map((s) => s.trim())
        : undefined;

      const res = engine.syncAgents({
        host,
        targetDir,
        compileOptions: {
          excludeMcpTool: excludeMcp,
          availableTools,
          unsupportedTools,
        },
      });
      console.log(JSON.stringify(res, null, 2));
      return;
    }

    if (sub === "validate") {
      const dir = flags["dir"] as string | undefined;
      const res = engine.validateAgents(dir);
      console.log(JSON.stringify(res, null, 2));
      if (!res.valid) {
        process.exit(1);
      }
      return;
    }

    console.error(`Unknown agent subcommand: ${sub}. Supported: list, sync, validate`);
    process.exit(1);
  }

  if (command === "skill") {
    const sub = positional[1];

    if (!sub || sub === "discover") {
      const minScore = flags["min-score"] ? Number(flags["min-score"]) : 1;
      const catalogPath = flags["catalog-path"] as string | undefined;
      const candidates = engine.discoverSkills({ minScore, catalogPath });

      if (jsonMode) {
        console.log(JSON.stringify(candidates, null, 2));
      } else {
        console.log(`Discovered ${candidates.length} candidate skills:`);
        for (const c of candidates) {
          console.log(`- ${c.name} (score: ${c.score}, party: ${c.party}): ${c.description}`);
          console.log(`  Signals: ${c.matchedSignals.join(", ")}`);
        }
      }
      return;
    }

    if (sub === "list") {
      const skills = engine.listSkills();
      if (jsonMode) {
        console.log(JSON.stringify(skills, null, 2));
      } else {
        console.log(`Registered ${skills.length} project skills:`);
        for (const s of skills) {
          console.log(`- ${s.name} [${s.party}]: ${s.description} (${s.path})`);
        }
      }
      return;
    }

    if (sub === "install") {
      const name = positional[2];
      if (!name) {
        console.error("Usage: conductor skill install <name> [--party <1p|3p>] [--sha <sha>] [--desc <desc>] [--path <path>]");
        process.exit(1);
      }

      const party = ((flags["party"] as string) || "1p") as "1p" | "3p";
      const commitSha = flags["sha"] as string | undefined;
      const description = (flags["desc"] as string) || (flags["description"] as string) || `Skill ${name}`;
      const skillPath = (flags["path"] as string) || `.agents/skills/${name}/SKILL.md`;
      const source = ((flags["source"] as string) || "local") as "local" | "remote";
      const triggers = flags["triggers"]
        ? (flags["triggers"] as string).split(",").map((s) => s.trim())
        : undefined;

      const registered = engine.installSkill({
        name,
        party,
        description,
        path: skillPath,
        source,
        commitSha,
        triggers,
      });

      console.log(JSON.stringify(registered, null, 2));
      return;
    }

    if (sub === "inject") {
      const name = positional[2];
      const agentName = (flags["agent"] as string) || "conductor-worker";
      const host = ((flags["host"] as string) || "antigravity") as "antigravity" | "claude";

      const skillNames = name ? [name] : [];
      if (flags["skills"]) {
        skillNames.push(...(flags["skills"] as string).split(",").map((s) => s.trim()));
      }

      const compiled = engine.injectSkill(agentName, skillNames, host);
      console.log(JSON.stringify(compiled, null, 2));
      return;
    }

    console.error(`Unknown skill subcommand: ${sub}. Supported: discover, list, install, inject`);
    process.exit(1);
  }

  console.error(`Unknown command: ${command}`);
  process.exit(1);
}

if (import.meta.main) {
  runCli(process.argv.slice(2)).catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
