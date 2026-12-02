import { getUserInfo } from "@/auth";
import { getLegacyReassessment } from "../lib/services";
import { LegacyReassessment } from "../lib/components/LegacyReassessment";

const Page = async (props: { id: string }) => {
  const reassessmentId = Number.parseInt(props.id, 10);
  const { userIsGov, userOrgId, userRoles } = await getUserInfo();
  const reassessment = await getLegacyReassessment(
    reassessmentId,
    userIsGov,
    userOrgId,
    userRoles,
  );
  if (!reassessment) {
    return null;
  }
  return <LegacyReassessment />;
};

export default Page;
