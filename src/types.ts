// Los tipos compartidos con el servidor viven en server/shared/contract.ts
export * from "../server/shared/contract";

import type {
  Account,
  Commit,
  Project,
  PullRequest,
  Session,
} from "../server/shared/contract";

// Tipos exclusivos del frontend
export interface ReportData {
  month: number;
  year: number;
  sessions: Session[];
  projects: Project[];
  prs: PullRequest[];
  commits?: Commit[];
  accounts?: Account[];
  dateRange?: boolean;
}
