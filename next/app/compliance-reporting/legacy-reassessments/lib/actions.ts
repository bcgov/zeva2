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
import {
  createReassessmentHistory,
  getDataForReassessment,
} from "../../lib/model-year-reports/services";
import { prisma } from "@/lib/prisma";

export const createLegacyReassessment = async (
  organizationId: number,
  modelYear: ModelYear,
  reassessmentObjectName: string,
): Promise<DataOrErrorActionResponse<number>> => {
  let reassessmentId = Number.NaN;
  const { userIsGov, userRoles, userId } = await getUserInfo();
  if (!userIsGov || !userRoles.includes(Role.ZEVA_IDIR_USER)) {
    return getErrorActionResponse("Unauthorized!");
  }
  try {
    await getDataForReassessment(organizationId, modelYear);
  } catch (e) {
    return getErrorActionResponse("Invalid Action!");
  }
  await prisma.$transaction(async (tx) => {
    const createdReassessment = await tx.reassessment.create({
      data: {
        organizationId,
        modelYear,
        objectName: reassessmentObjectName,
        status: ReassessmentStatus.DRAFT,
      },
    });
    reassessmentId = createdReassessment.id;
    await createReassessmentHistory(
      reassessmentId,
      userId,
      ReassessmentStatus.DRAFT,
      undefined,
      tx,
    );
  });
  return getDataActionResponse(reassessmentId);
};

export const saveLegacyReassessment = async (
  reassessmentId: number,
  organizationId: number,
  modelYear: ModelYear,
  reassessmentObjectName: string,
): Promise<ErrorOrSuccessActionResponse> => {
  const { userIsGov, userRoles, userId } = await getUserInfo();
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
  await prisma.$transaction(async (tx) => {
    await tx.reassessment.update({
      where: {
        id: reassessmentId,
      },
      data: {
        organizationId,
        modelYear,
        objectName: reassessmentObjectName,
      },
    });
    await createReassessmentHistory(
      reassessmentId,
      userId,
      ReassessmentStatus.DRAFT,
      undefined,
      tx,
    );
  });
  return getSuccessActionResponse();
};
