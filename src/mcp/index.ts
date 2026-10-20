import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
  ListPromptsRequestSchema,
  GetPromptRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { ConductorEngine } from "../core/engine.ts";
import {
  listMcpResources,
  resolveMcpResource,
  listMcpPrompts,
  getMcpPrompt,
} from "./resources.ts";

export function createConductorMcpServer(defaultRootDir: string = ".") {
  const defaultEngine = new ConductorEngine(defaultRootDir);
  const server = new Server(
    {
      name: "conductor",
      version: "1.2.0",
    },
    {
      capabilities: {
        tools: {},
        resources: {},
        prompts: {},
      },
    }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: [
        {
          name: "conductor_verify",
          description: "Audit conductor handshake links, track parity, and git commit reconciliation",
          inputSchema: {
            type: "object",
            properties: {
              fast: { type: "boolean", description: "Skip deep git commit checks" },
              root_dir: { type: "string", description: "Root workspace directory" },
            },
          },
        },
        {
          name: "conductor_status",
          description: "Get project status overview, progress metrics, and active track state",
          inputSchema: {
            type: "object",
            properties: {
              track_id: { type: "string", description: "Optional specific track ID" },
              root_dir: { type: "string", description: "Root workspace directory" },
            },
          },
        },
        {
          name: "conductor_list",
          description: "List all registered tracks with statuses and metadata",
          inputSchema: {
            type: "object",
            properties: {
              root_dir: { type: "string", description: "Root workspace directory" },
            },
          },
        },
        {
          name: "conductor_resume",
          description: "Audit setup resumption checklist and determine the next unblocked setup step",
          inputSchema: {
            type: "object",
            properties: {
              root_dir: { type: "string", description: "Root workspace directory" },
            },
          },
        },
        {
          name: "conductor_track_init",
          description: "Initialize a new track workspace, metadata.json, and register in tracks.md",
          inputSchema: {
            type: "object",
            properties: {
              track_id: { type: "string", description: "Unique track identifier" },
              type: { type: "string", description: "Track type (feature, bug, chore, refactor, mvp)" },
              description: { type: "string", description: "Track description" },
              root_dir: { type: "string", description: "Root workspace directory" },
            },
            required: ["track_id", "type", "description"],
          },
        },
        {
          name: "conductor_track_start",
          description: "Transition a track to in_progress in tracks.md and metadata.json",
          inputSchema: {
            type: "object",
            properties: {
              track_id: { type: "string", description: "Track identifier" },
              root_dir: { type: "string", description: "Root workspace directory" },
            },
            required: ["track_id"],
          },
        },
        {
          name: "conductor_track_reset",
          description: "Reset a track back to pending in tracks.md and metadata.json",
          inputSchema: {
            type: "object",
            properties: {
              track_id: { type: "string", description: "Track identifier" },
              root_dir: { type: "string", description: "Root workspace directory" },
            },
            required: ["track_id"],
          },
        },
        {
          name: "conductor_track_complete",
          description: "Mark a track complete in tracks.md and metadata.json",
          inputSchema: {
            type: "object",
            properties: {
              track_id: { type: "string", description: "Track identifier" },
              root_dir: { type: "string", description: "Root workspace directory" },
            },
            required: ["track_id"],
          },
        },
        {
          name: "conductor_track_resolve",
          description: "Deterministically resolve track by query substring or get next incomplete track",
          inputSchema: {
            type: "object",
            properties: {
              query: { type: "string", description: "Track name or query substring" },
              root_dir: { type: "string", description: "Root workspace directory" },
            },
          },
        },
        {
          name: "conductor_track_advance",
          description: "Advance a task status in plan.md to pending, in_progress, or done",
          inputSchema: {
            type: "object",
            properties: {
              track_id: { type: "string", description: "Track identifier" },
              task: { type: "string", description: "Task name" },
              status: { type: "string", enum: ["pending", "in_progress", "done", "complete"], description: "New status" },
              sha: { type: "string", description: "Commit SHA if done" },
              root_dir: { type: "string", description: "Root workspace directory" },
            },
            required: ["track_id", "task", "status"],
          },
        },
        {
          name: "conductor_track_finish",
          description: "Atomically attach verification git note and advance task in plan.md to done with SHA",
          inputSchema: {
            type: "object",
            properties: {
              track_id: { type: "string", description: "Track identifier" },
              task: { type: "string", description: "Task name" },
              sha: { type: "string", description: "Commit SHA" },
              summary: { type: "string", description: "Task summary for git note" },
              files: { type: "string", description: "Modified files" },
              root_dir: { type: "string", description: "Root workspace directory" },
            },
            required: ["track_id", "task", "sha", "summary"],
          },
        },
        {
          name: "conductor_track_checkpoint",
          description: "Record phase verification checkpoint in plan.md and attach verification git note",
          inputSchema: {
            type: "object",
            properties: {
              track_id: { type: "string", description: "Track identifier" },
              phase: { type: "string", description: "Phase name" },
              sha: { type: "string", description: "Commit SHA" },
              report: { type: "string", description: "Path to verification report markdown file" },
              summary: { type: "string", description: "Verification summary text" },
              root_dir: { type: "string", description: "Root workspace directory" },
            },
            required: ["track_id", "phase", "sha"],
          },
        },
        {
          name: "conductor_guard_check",
          description: "Audit repository handshake integrity and pre-commit status",
          inputSchema: {
            type: "object",
            properties: {
              root_dir: { type: "string", description: "Root workspace directory" },
            },
          },
        },
        {
          name: "conductor_worktree_create",
          description: "Create an isolated git worktree sandbox on a dedicated track branch",
          inputSchema: {
            type: "object",
            properties: {
              track_id: { type: "string", description: "Track identifier" },
              root_dir: { type: "string", description: "Root workspace directory" },
            },
            required: ["track_id"],
          },
        },
        {
          name: "conductor_worktree_list",
          description: "List all active Conductor track worktrees",
          inputSchema: {
            type: "object",
            properties: {
              root_dir: { type: "string", description: "Root workspace directory" },
            },
          },
        },
        {
          name: "conductor_worktree_remove",
          description: "Safely remove an isolated track worktree and clean up git worktree metadata",
          inputSchema: {
            type: "object",
            properties: {
              track_id: { type: "string", description: "Track identifier" },
              root_dir: { type: "string", description: "Root workspace directory" },
            },
            required: ["track_id"],
          },
        },
        {
          name: "conductor_review_verify",
          description: "Audit track plan compliance, commit git notes parity, test execution, and diff boundaries",
          inputSchema: {
            type: "object",
            properties: {
              track_id: { type: "string", description: "Target track identifier (optional, defaults to active track)" },
              skip_tests: { type: "boolean", description: "Skip test suite execution" },
              test_command: { type: "string", description: "Custom test runner command" },
              root_dir: { type: "string", description: "Root workspace directory" },
            },
          },
        },
        {
          name: "conductor_adr_list",
          description: "List all Architecture Decision Records (ADRs) with statuses and linked tracks",
          inputSchema: {
            type: "object",
            properties: {
              root_dir: { type: "string", description: "Root workspace directory" },
            },
          },
        },
        {
          name: "conductor_adr_init",
          description: "Initialize and scaffold a new numbered MADR architecture decision record",
          inputSchema: {
            type: "object",
            properties: {
              title: { type: "string", description: "ADR Title" },
              status: { type: "string", description: "Status (proposed, accepted, rejected, superseded)" },
              context: { type: "string", description: "Context and problem statement" },
              track_id: { type: "string", description: "Associated Conductor track ID" },
              root_dir: { type: "string", description: "Root workspace directory" },
            },
            required: ["title"],
          },
        },
        {
          name: "conductor_adr_link",
          description: "Link a Conductor track to an existing Architecture Decision Record",
          inputSchema: {
            type: "object",
            properties: {
              adr_number: { type: "number", description: "ADR number (e.g. 1)" },
              track_id: { type: "string", description: "Track identifier to link" },
              root_dir: { type: "string", description: "Root workspace directory" },
            },
            required: ["adr_number", "track_id"],
          },
        },
        {
          name: "conductor_agent_list",
          description: "List all configured subagents with capabilities, tools, and system prompts",
          inputSchema: {
            type: "object",
            properties: {
              root_dir: { type: "string", description: "Root workspace directory" },
            },
          },
        },
        {
          name: "conductor_agent_sync",
          description: "Compile and synchronize subagent definitions into host-native tool manifests",
          inputSchema: {
            type: "object",
            properties: {
              host: { type: "string", description: "Target host (antigravity, claude, all)" },
              target_dir: { type: "string", description: "Optional custom output directory" },
              root_dir: { type: "string", description: "Root workspace directory" },
            },
          },
        },
        {
          name: "conductor_skill_discover",
          description: "Discover and rank relevant agent skills based on project dependencies and tech stack",
          inputSchema: {
            type: "object",
            properties: {
              min_score: { type: "number", description: "Minimum relevance score threshold (default: 1)" },
              catalog_path: { type: "string", description: "Optional path to custom catalog.md" },
              root_dir: { type: "string", description: "Root workspace directory" },
            },
          },
        },
        {
          name: "conductor_skill_list",
          description: "List all curated agent skills currently registered in the project catalog",
          inputSchema: {
            type: "object",
            properties: {
              root_dir: { type: "string", description: "Root workspace directory" },
            },
          },
        },
        {
          name: "conductor_skill_install",
          description: "Register a skill into the project catalog and update handshake",
          inputSchema: {
            type: "object",
            properties: {
              name: { type: "string", description: "Skill name" },
              party: { type: "string", description: "Trust party (1p or 3p)" },
              description: { type: "string", description: "Skill description" },
              commit_sha: { type: "string", description: "Immutable commit SHA (required for 3p)" },
              path: { type: "string", description: "Path to SKILL.md" },
              source: { type: "string", description: "Source (local or remote)" },
              triggers: { type: "array", items: { type: "string" }, description: "File/path trigger globs" },
              root_dir: { type: "string", description: "Root workspace directory" },
            },
            required: ["name"],
          },
        },
      ],
    };
  });

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    const a = (args || {}) as Record<string, any>;
    const rootDir = (a.root_dir as string) || defaultRootDir;
    const engine = new ConductorEngine(rootDir);

    try {
      if (name === "conductor_verify") {
        const res = engine.auditWorkspace(Boolean(a.fast));
        return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
      }

      if (name === "conductor_status") {
        const status = engine.getStatus((a.track_id as string) || null);
        return { content: [{ type: "text", text: JSON.stringify(status, null, 2) }] };
      }

      if (name === "conductor_list") {
        const tracks = engine.listTracks();
        return { content: [{ type: "text", text: JSON.stringify(tracks, null, 2) }] };
      }

      if (name === "conductor_resume") {
        const res = engine.determineResumption();
        return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
      }

      if (name === "conductor_track_init") {
        const res = engine.initTrack(a.track_id, a.type, a.description);
        return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
      }

      if (name === "conductor_track_start") {
        const res = engine.startTrack(a.track_id);
        return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
      }

      if (name === "conductor_track_reset") {
        const res = engine.resetTrack(a.track_id);
        return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
      }

      if (name === "conductor_track_complete") {
        const res = engine.completeTrack(a.track_id);
        return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
      }

      if (name === "conductor_track_resolve") {
        const res = engine.resolveTrack(a.query || null);
        return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
      }

      if (name === "conductor_track_advance") {
        const updated = engine.advanceTask(a.track_id, a.task, a.status, a.sha || null);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                { track_id: a.track_id, task_name: a.task, status: a.status, updated },
                null,
                2
              ),
            },
          ],
        };
      }

      if (name === "conductor_track_finish") {
        const res = engine.finishTask(a.track_id, a.task, a.sha, {
          summary: a.summary,
          files: a.files || null,
        });
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  track_id: a.track_id,
                  task_name: a.task,
                  sha: a.sha,
                  status: "done",
                  note_attached: res.noteAttached,
                  updated: res.updated,
                },
                null,
                2
              ),
            },
          ],
        };
      }

      if (name === "conductor_track_checkpoint") {
        const res = engine.checkpointPhase(a.track_id, a.phase, a.sha, {
          report: a.report || null,
          summary: a.summary || null,
        });
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  track_id: a.track_id,
                  phase: a.phase,
                  sha: a.sha,
                  status: "checkpointed",
                  note_attached: res.noteAttached,
                  updated: res.updated,
                },
                null,
                2
              ),
            },
          ],
        };
      }

      if (name === "conductor_guard_check") {
        const res = engine.checkGuard();
        return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
      }

      if (name === "conductor_worktree_create") {
        const res = engine.createWorktree(a.track_id);
        return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
      }

      if (name === "conductor_worktree_list") {
        const res = engine.listWorktrees();
        return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
      }

      if (name === "conductor_worktree_remove") {
        const res = engine.removeWorktree(a.track_id);
        return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
      }

      if (name === "conductor_review_verify") {
        const res = engine.auditTrackReview(a.track_id || null, {
          skipTests: Boolean(a.skip_tests),
          testCommand: a.test_command || undefined,
        });
        return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
      }

      if (name === "conductor_adr_list") {
        const res = engine.listAdrs();
        return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
      }

      if (name === "conductor_adr_init") {
        const res = engine.initAdr(a.title, {
          status: a.status,
          context: a.context,
          trackId: a.track_id,
        });
        return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
      }

      if (name === "conductor_adr_link") {
        const res = engine.linkAdr(Number(a.adr_number), a.track_id);
        return { content: [{ type: "text", text: JSON.stringify({ adr_number: a.adr_number, track_id: a.track_id, linked: res }, null, 2) }] };
      }

      if (name === "conductor_agent_list") {
        const res = engine.listAgents();
        return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
      }

      if (name === "conductor_agent_sync") {
        const host = (a.host as "antigravity" | "claude" | "all") || "antigravity";
        const targetDir = a.target_dir as string | undefined;
        const res = engine.syncAgents({ host, targetDir });
        return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
      }

      if (name === "conductor_skill_discover") {
        const minScore = a.min_score !== undefined ? Number(a.min_score) : 1;
        const catalogPath = a.catalog_path as string | undefined;
        const res = engine.discoverSkills({ minScore, catalogPath });
        return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
      }

      if (name === "conductor_skill_list") {
        const res = engine.listSkills();
        return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
      }

      if (name === "conductor_skill_install") {
        const res = engine.installSkill({
          name: a.name,
          party: (a.party || "1p") as "1p" | "3p",
          description: a.description || `Skill ${a.name}`,
          commitSha: a.commit_sha,
          path: a.path || `.agents/skills/${a.name}/SKILL.md`,
          source: (a.source || "local") as "local" | "remote",
          triggers: a.triggers,
        });
        return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
      }

      throw new Error(`Unknown tool: ${name}`);

    } catch (err: any) {
      return {
        isError: true,
        content: [{ type: "text", text: String(err?.message || err) }],
      };
    }
  });

  server.setRequestHandler(ListResourcesRequestSchema, async () => {
    return {
      resources: defaultEngine.listResources(),
    };
  });

  server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
    const { uri } = request.params;
    const resolved = defaultEngine.resolveResource(uri);
    return {
      contents: [
        {
          uri: resolved.uri,
          mimeType: resolved.mimeType,
          text: resolved.text,
        },
      ],
    };
  });

  server.setRequestHandler(ListPromptsRequestSchema, async () => {
    return {
      prompts: defaultEngine.listPrompts(),
    };
  });

  server.setRequestHandler(GetPromptRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    const res = defaultEngine.getPrompt(name, args || {});
    return {
      description: res.description,
      messages: res.messages,
    };
  });

  return server;
}

export async function runMcpStdio(rootDir: string = ".") {
  const server = createConductorMcpServer(rootDir);
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

if (import.meta.main) {
  runMcpStdio().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
