import { Breadcrumbs } from "@/app/lib/components";
import { AuditHistory } from "@/app/lib/components/audit-history";
import { SecondaryNavbar } from "@/app/lib/components/SecondaryNavbar";
import { Routes } from "@/app/lib/constants";
import { processAuditHistories } from "@/app/lib/utils/auditHistory";
import { getReassessmentStatusEnumsToStringsMap } from "@/app/lib/utils/enumMaps";
import { getUserInfo } from "@/auth";
import { getLegacyReassessmentHistories } from "../../lib/services";

const Page = async (props: { params: Promise<{ id: string }> }) => {
  const { userIsGov, userOrgId, userRoles } = await getUserInfo();
  const args = await props.params;
  const reassessmentId = Number.parseInt(args.id, 10);
  const histories = await getLegacyReassessmentHistories(
    reassessmentId,
    userIsGov,
    userOrgId,
    userRoles,
  );
  const statusMap = getReassessmentStatusEnumsToStringsMap();

  const { entries, summary, statusOptions, roleOptions } =
    processAuditHistories("reassessment", {
      histories,
      userIsGov,
      statusMap,
    });

  if (histories.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-col gap-4">
      <Breadcrumbs
        items={[
          { label: "Legacy Reassessments", href: Routes.LegacyReassessments },
          { label: `Legacy Reassessment ID ${reassessmentId}` },
        ]}
      />
      <SecondaryNavbar
        items={[
          {
            label: "Details",
            route: `${Routes.LegacyReassessments}/${reassessmentId}`,
          },
          {
            label: `Audit History`,
            route: `${Routes.LegacyReassessments}/${reassessmentId}/audit-history`,
          },
        ]}
        activeIndex={1}
      />
      <AuditHistory
        title={`Audit History for Reassessment ${reassessmentId}`}
        summary={summary}
        entries={entries}
        statusOptions={statusOptions}
        roleOptions={roleOptions}
        printable={true}
      />
    </div>
  );
};

export default Page;
