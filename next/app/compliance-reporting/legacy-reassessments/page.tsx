import { getUserInfo } from "@/auth";
import Link from "next/link";
import { Button } from "@/app/lib/components";
import { Routes } from "@/app/lib/constants";
import { Role } from "@/prisma/generated/enums";
import { LegacyReassessmentsTable } from "./lib/components/LegacyReassessmentsTable";
import { getSerializedLegacyReassessments } from "./lib/utilsServer";
import { getLegacyReassessments } from "./lib/services";

const Page = async () => {
  const { userIsGov, userOrgId, userRoles } = await getUserInfo();
  let canSubmitReassessment = false;
  if (userIsGov && userRoles.includes(Role.ZEVA_IDIR_USER)) {
    canSubmitReassessment = true;
  }
  const reassessments = await getLegacyReassessments(
    userIsGov,
    userOrgId,
    userRoles,
  );
  const serializedReassessments = getSerializedLegacyReassessments(
    reassessments,
    userIsGov,
  );
  return (
    <LegacyReassessmentsTable
      reassessments={serializedReassessments}
      userIsGov={userIsGov}
      headerContent={
        canSubmitReassessment ? (
          <Link href={`${Routes.LegacyReassessments}/new`}>
            <Button>Create a Legacy Reassessment</Button>
          </Link>
        ) : undefined
      }
    />
  );
};

export default Page;
