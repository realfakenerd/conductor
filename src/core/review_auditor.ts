import { Auditor, type ReviewAuditOptions, type ReviewAuditResult } from "./auditor.ts";

export type { ReviewAuditOptions, ReviewAuditResult };

export class ReviewAuditor {
  private auditor: Auditor;

  constructor(rootDir: string = ".") {
    this.auditor = new Auditor(rootDir);
  }

  audit(trackId?: string | null, options: ReviewAuditOptions = {}): ReviewAuditResult {
    return this.auditor.auditTrackReview(trackId, options);
  }
}
