import { getUserInfo } from "@/auth";
import { Reassessment } from "../../lib/model-year-reports/components/Reassessment";
import { getReassessment } from "../../lib/services";

const Page = async (props: { id: string }) => {
  const reassessmentId = Number.parseInt(props.id, 10);
  const { userIsGov, userOrgId, userRoles } = await getUserInfo();
  const reassessment = await getReassessment(reassessmentId, userIsGov, userOrgId, userRoles);
  if (!reassessment) {
    return null;
  }
  return (
    <Reassessment
      reassessmentId={reassessment.id}
      orgName={reassessment.organization.name}
      modelYear={reassessment.modelYear}
      status={reassessment.status}
    />
  );
};

export default Page;