import { getPresignedGetObjectUrl } from "@/app/lib/services/s3";
import { LegacyReassessmentForm } from "../../lib/components/LegacyReassessmentForm";
import { getReassessment } from "@/app/compliance-reporting/lib/services";
import { getUserInfo } from "@/auth";
import { ReassessmentStatus } from "@/prisma/generated/enums";
import { getOrgsMap } from "@/app/lib/data/orgs";

const Page = async (props: { id: string }) => {
  const { userIsGov, userOrgId, userRoles } = await getUserInfo();
  if (!userIsGov) {
    return null;
  }
  const reassessmentId = Number.parseInt(props.id, 10);
  const [orgsMap, reassessment] = await Promise.all([
    getOrgsMap(null, true),
    getReassessment(reassessmentId, userIsGov, userOrgId, userRoles),
  ])
  if (
    !reassessment ||
    (reassessment.status !== ReassessmentStatus.DRAFT &&
      reassessment.status !== ReassessmentStatus.RETURNED_TO_ANALYST)
  ) {
    return null;
  }
  return (
    <div className="p-4">
      <h1 className="text-xl font-bold mb-4">Edit a Legacy Reassessment</h1>
      <LegacyReassessmentForm
        type="saved"
        orgsMap={orgsMap}
        reassessmentId={reassessmentId}
        orgId={reassessment.organizationId}
        modelYear={reassessment.modelYear}
        url={await getPresignedGetObjectUrl(reassessment.objectName)}
      />
    </div>
  );
};

export default Page;