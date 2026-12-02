import { prisma } from "@/lib/prisma";
import { ReassessmentStatus, Role } from "@/prisma/generated/enums";
import { ReassessmentHistoryWhereInput, ReassessmentWhereUniqueInput } from "@/prisma/generated/models";

export const getReassessment = async (
    reassessmentId: number,
    userIsGov: boolean,
      userOrgId: number,
      userRoles: Role[],
) => {
  const whereClause: ReassessmentWhereUniqueInput = {
    id: reassessmentId,
  };
  if (userIsGov && userRoles.includes(Role.DIRECTOR)) {
    whereClause.status = {
      notIn: [ReassessmentStatus.DRAFT, ReassessmentStatus.RETURNED_TO_ANALYST],
    };
  } else if (!userIsGov) {
    whereClause.organizationId = userOrgId;
    whereClause.status = ReassessmentStatus.ISSUED;
  }
  return await prisma.reassessment.findUnique({
    where: whereClause,
    include: {
      organization: {
        select: {
          name: true,
        },
      },
    },
  });
};

export const getReassessmentHistory = async (
    reassessmentId: number,
    userIsGov: boolean,
      userOrgId: number,
) => {
  const whereClause: ReassessmentHistoryWhereInput = {
    reassessmentId,
  };
  if (!userIsGov) {
    whereClause.reassessment = {
      organizationId: userOrgId,
    };
    whereClause.userAction = ReassessmentStatus.ISSUED;
  }
  return await prisma.reassessmentHistory.findMany({
    where: whereClause,
    include: {
      user: {
        select: {
          firstName: true,
          lastName: true,
          organization: {
            select: {
              isGovernment: true,
            },
          },
        },
      },
    },
    orderBy: {
      timestamp: "asc",
    },
  });
};