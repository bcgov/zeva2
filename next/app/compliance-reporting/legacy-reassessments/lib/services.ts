import { prisma } from "@/lib/prisma";
import { ReassessmentStatus, Role } from "@/prisma/generated/enums";
import {
  ReassessmentHistoryWhereInput,
  ReassessmentWhereInput,
  ReassessmentWhereUniqueInput,
} from "@/prisma/generated/models";
import { LegacyReassessment } from "./constants";

export const getLegacyReassessments = async (
  userIsGov: boolean,
  userOrgId: number,
  userRoles: Role[],
): Promise<LegacyReassessment[]> => {
  const whereClause: ReassessmentWhereInput = {
    modelYearReportId: null,
  };
  if (userIsGov && userRoles.includes(Role.DIRECTOR)) {
    whereClause.status = {
      notIn: [ReassessmentStatus.DRAFT, ReassessmentStatus.RETURNED_TO_ANALYST],
    };
  } else if (!userIsGov) {
    whereClause.organizationId = userOrgId;
    whereClause.status = ReassessmentStatus.ISSUED;
  }
  return await prisma.reassessment.findMany({
    where: whereClause,
    select: {
      id: true,
      modelYear: true,
      status: true,
      organization: { select: { name: true } },
      ReassessmentHistory: {
        select: {
          userAction: true,
          timestamp: true,
        },
      },
    },
    orderBy: { id: "asc" },
  });
};

export const getLegacyReassessment = async (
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
    select: {
      organizationId: true,
      status: true,
      modelYear: true,
      objectName: true,
      organization: {
        select: {
          name: true,
        },
      },
    },
  });
};

export const getLegacyReassessmentHistories = async (
  reassessmentId: number,
  userIsGov: boolean,
  userOrgId: number,
  userRoles: Role[],
) => {
  const whereClause: ReassessmentHistoryWhereInput = {
    reassessmentId,
  };
  if (userIsGov && userRoles.includes(Role.DIRECTOR)) {
    whereClause.reassessment = {
      status: {
        notIn: [
          ReassessmentStatus.DRAFT,
          ReassessmentStatus.RETURNED_TO_ANALYST,
        ],
      },
    };
  } else if (!userIsGov) {
    whereClause.reassessment = {
      organizationId: userOrgId,
      status: ReassessmentStatus.ISSUED,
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
