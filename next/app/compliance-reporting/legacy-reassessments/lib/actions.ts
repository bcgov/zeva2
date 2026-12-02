"use server";

import {
  DataOrErrorActionResponse,
  ErrorOrSuccessActionResponse,
  getDataActionResponse,
  getErrorActionResponse,
  getSuccessActionResponse,
} from "@/app/lib/utils/actionResponse";
import { getUserInfo } from "@/auth";
import { ModelYear, ReassessmentStatus, Role } from "@/prisma/generated/enums";
import { getDataForReassessment } from "../../lib/model-year-reports/services";
import { prisma } from "@/lib/prisma";

export const createLegacyReassessment = async (
  organizationId: number,
  modelYear: ModelYear,
  reassessmentObjectName: string,
): Promise<DataOrErrorActionResponse<number>> => {
  let reassessmentId = NaN;
  const { userIsGov, userRoles } = await getUserInfo();
  if (!userIsGov || !userRoles.includes(Role.ZEVA_IDIR_USER)) {
    return getErrorActionResponse("Unauthorized!");
  }
  try {
    await getDataForReassessment(organizationId, modelYear);
  } catch (e) {
    return getErrorActionResponse("Invalid Action!");
  }
  const createdReassessment = await prisma.reassessment.create({
    data: {
      organizationId,
      modelYear,
      objectName: reassessmentObjectName,
      status: ReassessmentStatus.DRAFT,
    },
  });
  reassessmentId = createdReassessment.id;
  return getDataActionResponse(reassessmentId);
};

export const saveLegacyReassessment = async (
  reassessmentId: number,
  organizationId: number,
  modelYear: ModelYear,
  reassessmentObjectName: string,
): Promise<ErrorOrSuccessActionResponse> => {
  const { userIsGov, userRoles } = await getUserInfo();
  if (!userIsGov || !userRoles.includes(Role.ZEVA_IDIR_USER)) {
    return getErrorActionResponse("Unauthorized!");
  }
  const reassessment = await prisma.reassessment.findUnique({
    where: {
      id: reassessmentId,
      status: {
        in: [ReassessmentStatus.DRAFT, ReassessmentStatus.RETURNED_TO_ANALYST],
      },
    },
    select: {
      id: true,
    },
  });
  if (!reassessment) {
    return getErrorActionResponse("Invalid Action!");
  }
  try {
    await getDataForReassessment(organizationId, modelYear);
  } catch (e) {
    return getErrorActionResponse("Invalid Action!");
  }
  await prisma.reassessment.update({
    where: {
      id: reassessmentId,
    },
    data: {
      organizationId,
      modelYear,
      objectName: reassessmentObjectName,
    },
  });
  return getSuccessActionResponse();
};
