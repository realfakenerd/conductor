import { describe, expect, it } from "bun:test";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

describe("Bun CLI Runner", () => {
  const bunBin = process.execPath || "bun";
  const cliPath = join(process.cwd(), "src/cli/index.ts");

  it("should run verify, resume, track lifecycle and resolve subcommands via CLI", () => {
    const root = mkdtempSync(join(tmpdir(), "cond-cli-test-"));
    const conductorDir = join(root, "conductor");
    mkdirSync(conductorDir, { recursive: true });

    const spawnOpts = { encoding: "utf-8" as const, timeout: 30000 };

    // 1. Verify before index.md -> invalid
    const verifyBefore = spawnSync(bunBin, ["run", cliPath, "verify", "--root-dir", root], spawnOpts);
    expect(verifyBefore.status).toBe(0);

    const verifyData = JSON.parse(verifyBefore.stdout);
    expect(verifyData.valid).toBe(false);

    // 2. Setup minimal index.md
    writeFileSync(join(conductorDir, "product.md"), "# Product");
    writeFileSync(join(conductorDir, "index.md"), "# Index\n[Product](./product.md)");

    const verifyAfter = spawnSync(bunBin, ["run", cliPath, "verify", "--root-dir", root], {
      encoding: "utf-8",
    });
    expect(verifyAfter.status).toBe(0);
    expect(JSON.parse(verifyAfter.stdout).valid).toBe(true);

    // 3. Track init
    const initRes = spawnSync(
      bunBin,
      ["run", cliPath, "track", "init", "t_cli", "--type", "feature", "--description", "CLI Test Track", "--root-dir", root],
      { encoding: "utf-8" }
    );
    expect(initRes.status).toBe(0);
    expect(JSON.parse(initRes.stdout).track_id).toBe("t_cli");

    // 4. Track resolve
    const resolveRes = spawnSync(bunBin, ["run", cliPath, "track", "resolve", "--query", "cli", "--root-dir", root, "--json"], {
      encoding: "utf-8",
    });
    expect(resolveRes.status).toBe(0);
    const resolveData = JSON.parse(resolveRes.stdout);
    expect(resolveData.status).toBe("matched");
    expect(resolveData.track.track_id).toBe("t_cli");

    // 5. Track start
    const startRes = spawnSync(bunBin, ["run", cliPath, "track", "start", "t_cli", "--root-dir", root], {
      encoding: "utf-8",
    });
    expect(startRes.status).toBe(0);
    expect(JSON.parse(startRes.stdout).status).toBe("in_progress");

    // 6. Track status
    const statusRes = spawnSync(bunBin, ["run", cliPath, "status", "--root-dir", root, "--json"], {
      encoding: "utf-8",
    });
    expect(statusRes.status).toBe(0);
    expect(JSON.parse(statusRes.stdout).tracks.in_progress).toBe(1);

    // 6b. Track advance, finish, checkpoint, and note
    writeFileSync(
      join(conductorDir, "tracks", "t_cli", "plan.md"),
      "# Plan: CLI\n\n## Phase 1: Setup\n- [ ] Task: Task 1\n"
    );

    const advanceRes = spawnSync(
      bunBin,
      ["run", cliPath, "track", "advance", "t_cli", "--task", "Task 1", "--status", "in_progress", "--root-dir", root],
      { encoding: "utf-8" }
    );
    expect(advanceRes.status).toBe(0);
    const advanceData = JSON.parse(advanceRes.stdout);
    expect(advanceData.updated).toBe(true);
    expect(advanceData.status).toBe("in_progress");

    const finishRes = spawnSync(
      bunBin,
      ["run", cliPath, "track", "finish", "t_cli", "--task", "Task 1", "--sha", "abcdef123456", "--summary", "Task 1 completed", "--root-dir", root],
      { encoding: "utf-8" }
    );
    expect(finishRes.status).toBe(0);
    const finishData = JSON.parse(finishRes.stdout);
    expect(finishData.status).toBe("done");
    expect(finishData.updated).toBe(true);

    const checkpointRes = spawnSync(
      bunBin,
      ["run", cliPath, "track", "checkpoint", "t_cli", "--phase", "Phase 1: Setup", "--sha", "123456abcdef", "--summary", "Phase verified", "--root-dir", root],
      { encoding: "utf-8" }
    );
    expect(checkpointRes.status).toBe(0);
    const checkpointData = JSON.parse(checkpointRes.stdout);
    expect(checkpointData.status).toBe("checkpointed");
    expect(checkpointData.updated).toBe(true);

    const noteRes = spawnSync(
      bunBin,
      ["run", cliPath, "note", "abcdef123456", "--task", "Task 1", "--summary", "Direct Note", "--root-dir", root],
      { encoding: "utf-8" }
    );
    expect(noteRes.status).toBe(0);
    const noteData = JSON.parse(noteRes.stdout);
    expect(typeof noteData.success).toBe("boolean");

    // 7. Review check
    writeFileSync(join(conductorDir, "tracks", "t_cli", "plan.md"), "# Plan\n- [ ] Task: Task 1\n");
    const reviewRes = spawnSync(
      bunBin,
      ["run", cliPath, "review", "check", "--track", "t_cli", "--skip-tests", "--root-dir", root, "--json"],
      { encoding: "utf-8" }
    );
    expect(reviewRes.status).toBe(0);
    const reviewData = JSON.parse(reviewRes.stdout);
    expect(reviewData.valid).toBe(true);
    expect(reviewData.track_id).toBe("t_cli");

    // 8. ADR init, list, link
    const adrInitRes = spawnSync(
      bunBin,
      ["run", cliPath, "adr", "init", "Test Architecture Decision", "--status", "accepted", "--root-dir", root],
      { encoding: "utf-8" }
    );
    expect(adrInitRes.status).toBe(0);
    const adrData = JSON.parse(adrInitRes.stdout);
    expect(adrData.number).toBe(1);

    const adrLinkRes = spawnSync(
      bunBin,
      ["run", cliPath, "adr", "link", "1", "--track", "t_cli", "--root-dir", root],
      { encoding: "utf-8" }
    );
    expect(adrLinkRes.status).toBe(0);

    const adrListRes = spawnSync(
      bunBin,
      ["run", cliPath, "adr", "list", "--root-dir", root, "--json"],
      { encoding: "utf-8" }
    );
    expect(adrListRes.status).toBe(0);
    const adrList = JSON.parse(adrListRes.stdout);
    expect(adrList.length).toBe(1);
    expect(adrList[0].linked_tracks).toContain("t_cli");

    // 9. Agent list, sync, validate
    mkdirSync(join(root, "agents"), { recursive: true });
    writeFileSync(
      join(root, "agents", "mock-agent.md"),
      `---\nname: mock-agent\ndescription: Mock Agent\ncapabilities:\n  - read\n  - write\n---\nPrompt\n`
    );

    const agentListRes = spawnSync(
      bunBin,
      ["run", cliPath, "agent", "list", "--root-dir", root, "--json"],
      { encoding: "utf-8" }
    );
    expect(agentListRes.status).toBe(0);
    const agentList = JSON.parse(agentListRes.stdout);
    expect(agentList.length).toBe(1);
    expect(agentList[0].name).toBe("mock-agent");

    const agentSyncRes = spawnSync(
      bunBin,
      ["run", cliPath, "agent", "sync", "--host", "antigravity", "--exclude-mcp", "--available-tools", "view_file,write_to_file", "--root-dir", root],
      { encoding: "utf-8" }
    );
    expect(agentSyncRes.status).toBe(0);
    const agentSync = JSON.parse(agentSyncRes.stdout);
    expect(agentSync.synced.length).toBe(1);
    expect(agentSync.synced[0].tools).toEqual(["view_file", "write_to_file"]);

    const agentValRes = spawnSync(
      bunBin,
      ["run", cliPath, "agent", "validate", "--root-dir", root],
      { encoding: "utf-8" }
    );
    expect(agentValRes.status).toBe(0);
    expect(JSON.parse(agentValRes.stdout).valid).toBe(true);

    // 10. Skill install, list, inject
    const skillInstallRes = spawnSync(
      bunBin,
      [
        "run",
        cliPath,
        "skill",
        "install",
        "cli-skill",
        "--party",
        "1p",
        "--desc",
        "CLI Test Skill",
        "--triggers",
        "*.ts",
        "--root-dir",
        root,
      ],
      { encoding: "utf-8" }
    );
    expect(skillInstallRes.status).toBe(0);
    const installedSkill = JSON.parse(skillInstallRes.stdout);
    expect(installedSkill.name).toBe("cli-skill");

    const skillListRes = spawnSync(
      bunBin,
      ["run", cliPath, "skill", "list", "--root-dir", root, "--json"],
      { encoding: "utf-8" }
    );
    expect(skillListRes.status).toBe(0);
    const skillList = JSON.parse(skillListRes.stdout);
    expect(skillList.length).toBe(1);
    expect(skillList[0].name).toBe("cli-skill");

    // Write a dummy skill file to test JIT inject
    const skillPath = join(root, ".agents", "skills", "cli-skill");
    mkdirSync(skillPath, { recursive: true });
    writeFileSync(join(skillPath, "SKILL.md"), "# CLI Skill Instructions");

    const skillInjectRes = spawnSync(
      bunBin,
      [
        "run",
        cliPath,
        "skill",
        "inject",
        "cli-skill",
        "--agent",
        "mock-agent",
        "--root-dir",
        root,
      ],
      { encoding: "utf-8" }
    );
    expect(skillInjectRes.status).toBe(0);
    const injectedManifest = JSON.parse(skillInjectRes.stdout);
    expect(injectedManifest.systemPrompt).toContain("# Injected Task Skills");
    expect(injectedManifest.systemPrompt).toContain("## Skill: cli-skill");
  }, 60000);
});



