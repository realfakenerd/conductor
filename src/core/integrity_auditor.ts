import { Auditor, type BrokenTrack, type GhostCommit, type WorkspaceAuditResult } from "./auditor.ts";

export type { BrokenTrack, GhostCommit };
export type AuditResult = WorkspaceAuditResult;

export class IntegrityAuditor {
  private auditor: Auditor;

  constructor(rootDir: string = ".") {
    this.auditor = new Auditor(rootDir);
  }

  audit(fast: boolean = false): AuditResult {
    return this.auditor.auditWorkspace(fast);
  }
}
