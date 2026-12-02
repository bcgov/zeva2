import { getPresignedGetObjectUrl } from "@/app/lib/services/s3";
import { LegacyReassessmentForm } from "../../lib/components/LegacyReassessmentForm";
import { getLegacyReassessment } from "../../lib/services";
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
    getLegacyReassessment(reassessmentId, userIsGov, userOrgId, userRoles),
  ]);
  if (
    !reassessment ||
    (reassessment.status !== ReassessmentStatus.DRAFT &&
      reassessment.status !== ReassessmentStatus.RETURNED_TO_ANALYST)
  ) {
    return null;
  }
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold bg-whisperGray p-5 rounded">
        Edit a Legacy Reassessment
      </h1>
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
