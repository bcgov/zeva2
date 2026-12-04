import { getIsoYmdString, getTimeWithTz } from "@/app/lib/utils/date";
import { IAuditEntry, IAuditSummary } from "@/app/lib/components/audit-history";

export const getStatusVariant = (
  type:
    | "agreement"
    | "creditApplication"
    | "myr"
    | "penaltyCredits"
    | "reassessment"
    | "transfer"
    | "zevModel",
  status: string,
): IAuditEntry["statusVariant"] => {
  const lowerStatus = status.toLowerCase();
  if (
    lowerStatus === "approved" ||
    (lowerStatus === "approved_by_gov" && type === "transfer") ||
    (lowerStatus === "validated" && type === "zevModel") ||
    lowerStatus === "issued" ||
    lowerStatus === "assessed"
  ) {
    return "approved";
  }
  if (lowerStatus.includes("submitted")) {
    return "submitted";
  }
  if (lowerStatus.includes("returned") || lowerStatus.includes("rejected")) {
    return "returned";
  }
  return "default";
};

interface HistoryRecord {
  id: number;
  timestamp: Date;
  userAction: string;
  comment?: string | null;
  user: {
    firstName: string;
    lastName: string;
    organization: {
      isGovernment: boolean;
    };
  };
}

interface ProcessAuditHistoriesParams {
  histories: HistoryRecord[];
  userIsGov: boolean;
  statusMap: Record<string, string>;
}

interface ProcessedAuditData {
  entries: IAuditEntry[];
  summary: IAuditSummary | undefined;
  statusOptions: { value: string; label: string }[];
  roleOptions: { value: string; label: string }[];
}

export const processAuditHistories = (
  type:
    | "agreement"
    | "creditApplication"
    | "myr"
    | "penaltyCredits"
    | "reassessment"
    | "transfer"
    | "zevModel",
  params: ProcessAuditHistoriesParams,
): ProcessedAuditData => {
  const { histories, userIsGov, statusMap } = params;

  const entries: IAuditEntry[] = histories
    .slice()
    .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
    .map((history) => {
      let name = `${history.user.firstName} ${history.user.lastName}`;
      if (!userIsGov && history.user.organization.isGovernment) {
        name = "Government of BC";
      }

      const status = statusMap[history.userAction] || history.userAction;

      return {
        id: history.id,
        timestamp: `${getIsoYmdString(history.timestamp)}, ${getTimeWithTz(history.timestamp)}`,
        actor: name,
        role: name,
        status: status,
        statusVariant: getStatusVariant(type, status),
        comment: history.comment || undefined,
      };
    });

  const approvedEntry = entries.find(
    (entry) => entry.statusVariant === "approved",
  );

  const summary: IAuditSummary | undefined = approvedEntry
    ? {
        status: approvedEntry.status,
        finalDecisionDate: approvedEntry.timestamp.split(",")[0],
        decisionMaker: approvedEntry.role,
      }
    : undefined;

  const statusOptions = Array.from(new Set(entries.map((e) => e.status))).map(
    (status) => ({ value: status, label: status }),
  );

  const roleOptions = Array.from(
    new Set(entries.map((e) => e.role).filter(Boolean)),
  ).map((role) => ({ value: role!, label: role! }));

  return {
    entries,
    summary,
    statusOptions,
    roleOptions,
  };
};
