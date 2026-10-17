import { describe, expect, it } from "bun:test";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ConductorEngine } from "../src/core/engine.ts";

describe("ConductorEngine Application Facade", () => {
  it("initializes subsystems with configured rootDir", () => {
    const root = mkdtempSync(join(tmpdir(), "cond-engine-root-"));
    const engine = new ConductorEngine(root);

    expect(engine.rootDir).toBe(root);
    expect(engine.trackRepo).toBeDefined();
    expect(engine.auditor).toBeDefined();
    expect(engine.skillScanner).toBeDefined();
    expect(engine.skillRepo).toBeDefined();
    expect(engine.agentAdapter).toBeDefined();
    expect(engine.adrRepo).toBeDefined();
  });

  describe("Track Lifecycle Operations", () => {
    it("coordinates init, start, get, list, complete, and resolve", () => {
      const root = mkdtempSync(join(tmpdir(), "cond-engine-track-"));
      const engine = new ConductorEngine(root);

      expect(engine.listTracks()).toEqual([]);

      const initRes = engine.initTrack("test_track", "feature", "Test Description");
      expect(initRes.track_id).toBe("test_track");
      expect(initRes.status).toBe("new");

      const tracks = engine.listTracks();
      expect(tracks.length).toBe(1);
      expect(tracks[0].track_id).toBe("test_track");

      const started = engine.startTrack("test_track");
      expect(started.status).toBe("in_progress");

      const retrieved = engine.getTrack("test_track");
      expect(retrieved?.status).toBe("in_progress");

      const completed = engine.completeTrack("test_track");
      expect(completed.status).toBe("complete");

      const resolved = engine.resolveTrack("test_track");
      expect(resolved.status).toBe("matched");
      expect(resolved.track?.track_id).toBe("test_track");
    });

    it("coordinates status overview, advanceTask, finishTask, and checkpointPhase", () => {
      const root = mkdtempSync(join(tmpdir(), "cond-engine-status-"));
      const engine = new ConductorEngine(root);

      engine.initTrack("track_status", "feature", "Track Status Test");
      engine.startTrack("track_status");

      const planPath = join(root, "conductor", "tracks", "track_status", "plan.md");
      const planContent = [
        "# Implementation Plan: Track Status Test",
        "",
        "## Phase 1: Planning",
        "- [ ] Task: Task One",
        "- [ ] Task: Task Two",
        "",
        "## Phase 2: Execution",
        "- [ ] Task: Phase 2 Checkpoint",
        "",
      ].join("\n");
      writeFileSync(planPath, planContent, "utf-8");

      const status = engine.getStatus("track_status");
      expect(status.tracks.total).toBe(1);
      expect(status.active_track?.track_id).toBe("track_status");
      expect(status.active_track?.total_tasks).toBe(3);

      const advanced = engine.advanceTask("track_status", "Task One", "in_progress");
      expect(advanced).toBe(true);

      const finishRes = engine.finishTask("track_status", "Task One", "abcdef1234567890abcdef1234567890abcdef12", {
        summary: "Task one summary",
        files: "src/file1.ts",
      });
      expect(finishRes.updated).toBe(true);

      const checkpointRes = engine.checkpointPhase("track_status", "Phase 1", "abcdef1234567890abcdef1234567890abcdef12", {
        summary: "Phase 1 verified",
      });
      expect(checkpointRes.updated).toBe(true);
    });
  });

  describe("Auditing Operations", () => {
    it("runs auditWorkspace and auditTrackReview", () => {
      const root = mkdtempSync(join(tmpdir(), "cond-engine-audit-"));
      const engine = new ConductorEngine(root);

      const audit = engine.auditWorkspace(true);
      expect(audit).toHaveProperty("valid");
      expect(audit).toHaveProperty("broken_tracks");
      expect(audit).toHaveProperty("ghost_commits");
      expect(audit).toHaveProperty("missing_links");

      engine.initTrack("audit_track", "feature", "Audit Track");
      const planPath = join(root, "conductor", "tracks", "audit_track", "plan.md");
      writeFileSync(planPath, "# Implementation Plan\n\n## Phase 1\n- [ ] Task: Test\n", "utf-8");
      const review = engine.auditTrackReview("audit_track", { skipTests: true });
      expect(review.track_id).toBe("audit_track");
      expect(review).toHaveProperty("valid");
      expect(review).toHaveProperty("plan_compliance");

      const directReview = engine.auditReview("audit_track", { skipTests: true });
      expect(directReview.track_id).toBe("audit_track");

      const guardRes = engine.auditGuard("check");
      expect(guardRes).toHaveProperty("valid");
    });
  });

  describe("Skill Operations", () => {
    it("coordinates discoverSkills, listSkills, installSkill, and injectSkill", () => {
      const root = mkdtempSync(join(tmpdir(), "cond-engine-skills-"));
      const engine = new ConductorEngine(root);

      // Create dummy package.json
      writeFileSync(
        join(root, "package.json"),
        JSON.stringify({ dependencies: { svelte: "^5.0.0" } }),
        "utf-8"
      );

      const candidates = engine.discoverSkills({ minScore: 1 });
      expect(Array.isArray(candidates)).toBe(true);

      const installRes = engine.installSkill({
        name: "test-skill",
        party: "1p",
        description: "Test skill description",
        path: ".agents/skills/test-skill/SKILL.md",
      });
      expect(installRes.name).toBe("test-skill");

      const skills = engine.listSkills();
      expect(skills.length).toBeGreaterThanOrEqual(1);
      expect(skills.some((s) => s.name === "test-skill")).toBe(true);

      // Setup agents dir with a dummy agent
      const agentsDir = join(root, "agents");
      mkdirSync(agentsDir, { recursive: true });
      writeFileSync(
        join(agentsDir, "test-worker.md"),
        [
          "---",
          "name: test-worker",
          "description: Worker agent for testing.",
          "capabilities:",
          "  - read",
          "  - write",
          "---",
          "Worker agent instructions.",
        ].join("\n"),
        "utf-8"
      );

      // Create dummy skill directory and SKILL.md
      const skillDir = join(root, ".agents", "skills", "test-skill");
      mkdirSync(skillDir, { recursive: true });
      writeFileSync(
        join(skillDir, "SKILL.md"),
        ["---", "name: test-skill", "description: Test skill description", "---", "", "Skill content"].join("\n"),
        "utf-8"
      );

      const injected = engine.injectSkill("test-worker", ["test-skill"], { host: "antigravity" });
      expect(injected.systemPrompt).toContain("test-skill");
    });
  });

  describe("Agent Operations", () => {
    it("coordinates listAgents, syncAgents, and validateAgents", () => {
      const root = mkdtempSync(join(tmpdir(), "cond-engine-agents-"));
      const engine = new ConductorEngine(root);

      const agentsDir = join(root, "agents");
      mkdirSync(agentsDir, { recursive: true });
      writeFileSync(
        join(agentsDir, "agent-a.md"),
        [
          "---",
          "name: agent-a",
          "description: Test Agent A",
          "capabilities:",
          "  - read",
          "  - write",
          "---",
          "Agent A instructions.",
        ].join("\n"),
        "utf-8"
      );

      const agents = engine.listAgents();
      expect(agents.length).toBe(1);
      expect(agents[0].name).toBe("agent-a");

      const validated = engine.validateAgents();
      expect(validated.valid).toBe(true);

      const synced = engine.syncAgents({ host: "antigravity" });
      expect(synced.synced.length).toBe(1);
    });
  });

  describe("ADR Operations", () => {
    it("coordinates listAdrs, initAdr, and linkAdr", () => {
      const root = mkdtempSync(join(tmpdir(), "cond-engine-adr-"));
      const engine = new ConductorEngine(root);

      expect(engine.listAdrs()).toEqual([]);

      const adr = engine.initAdr("Use Unified Engine", {
        status: "accepted",
        context: "Architecture simplification",
        trackId: "track_facade",
      });
      expect(adr.number).toBe(1);
      expect(adr.title).toBe("Use Unified Engine");

      const adrs = engine.listAdrs();
      expect(adrs.length).toBe(1);
      expect(adrs[0].linked_tracks).toContain("track_facade");

      const linked = engine.linkAdr(1, "track_secondary");
      expect(linked).toBe(true);

      const updatedAdrs = engine.listAdrs();
      expect(updatedAdrs[0].linked_tracks).toContain("track_secondary");
    });
  });

  describe("Guard & Worktree Operations", () => {
    it("coordinates guard check, install, uninstall and worktree methods", () => {
      const root = mkdtempSync(join(tmpdir(), "cond-engine-guard-"));
      const engine = new ConductorEngine(root);

      // Check pre-commit guard on empty dir
      const guardCheck = engine.checkGuard();
      expect(guardCheck).toHaveProperty("valid");

      const installRes = engine.installGuard();
      expect(installRes).toHaveProperty("installed");

      const uninstallRes = engine.uninstallGuard();
      expect(uninstallRes).toHaveProperty("uninstalled");

      // Worktree operations on empty dir
      const worktrees = engine.listWorktrees();
      expect(Array.isArray(worktrees)).toBe(true);

      const removeRes = engine.removeWorktree("non_existent_track");
      expect(removeRes.removed).toBe(true);
    });
  });

  describe("Resumption and MCP Resources Operations", () => {
    it("coordinates determineResumption across setup states and delegates to auditor", () => {
      const root = mkdtempSync(join(tmpdir(), "cond-engine-resume-"));
      const conductorDir = join(root, "conductor");
      mkdirSync(conductorDir, { recursive: true });
      const engine = new ConductorEngine(root);

      // 1. Missing product.md
      const res1 = engine.determineResumption();
      expect(res1.setup_complete).toBe(false);
      expect(res1.checklist["product.md"]).toBe(false);
      expect(res1.next_step?.step).toBe("Product Definition");
      expect(res1.next_step?.file).toBe("product.md");
      expect((engine.auditor as any).determineResumption()).toEqual(res1);

      // 2. Missing product-guidelines.md
      writeFileSync(join(conductorDir, "product.md"), "# Product");
      const res2 = engine.determineResumption();
      expect(res2.setup_complete).toBe(false);
      expect(res2.checklist["product.md"]).toBe(true);
      expect(res2.checklist["product-guidelines.md"]).toBe(false);
      expect(res2.next_step?.step).toBe("Product Guidelines");
      expect(res2.next_step?.file).toBe("product-guidelines.md");

      // 3. Complete setup
      writeFileSync(join(conductorDir, "product-guidelines.md"), "# Guidelines");
      writeFileSync(join(conductorDir, "tech-stack.md"), "# Tech Stack");
      writeFileSync(join(conductorDir, "code_styleguides"), "# Styleguides");
      writeFileSync(join(conductorDir, "workflow.md"), "# Workflow");
      writeFileSync(join(conductorDir, "index.md"), "# Index");

      const res3 = engine.determineResumption();
      expect(res3.setup_complete).toBe(true);
      expect(res3.next_step).toBeNull();
      expect(Object.values(res3.checklist).every(Boolean)).toBe(true);
      expect((engine.auditor as any).determineResumption()).toEqual(res3);
    });

    it("coordinates listResources, resolveResource, listPrompts, and getPrompt", () => {
      const root = mkdtempSync(join(tmpdir(), "cond-engine-resources-"));
      const engine = new ConductorEngine(root);

      const resources = engine.listResources();
      expect(Array.isArray(resources)).toBe(true);
      expect(resources.some((r) => r.uri.startsWith("conductor://tracks"))).toBe(true);

      const resolved = engine.resolveResource("conductor://tracks");
      expect(resolved.uri).toBe("conductor://tracks");
      expect(resolved.mimeType).toBe("application/json");

      const prompts = engine.listPrompts();
      expect(Array.isArray(prompts)).toBe(true);
      expect(prompts.some((p) => p.name === "conductor_track_start")).toBe(true);

      const prompt = engine.getPrompt("conductor_track_start", { track_id: "test" });
      expect(prompt).toHaveProperty("description");
      expect(prompt).toHaveProperty("messages");
    });
  });
});

