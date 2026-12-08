"use server";

import { Directory, getAttachmentPutData } from "@/app/lib/services/s3";
import { getPresignedGetObjectUrl } from "@/app/lib/services/s3";
import {
  AssessmentTemplate,
  ForecastTemplate,
  MyrTemplate,
  VinListRecord,
  VinListTemplate,
} from "./constants";
import { getUserInfo } from "@/auth";
import {
  ModelYear,
  ModelYearReportStatus,
  Notification,
  ReassessmentStatus,
  Role,
  SupplierClass,
  TransactionType,
  VehicleClass,
  ZevClass,
} from "@/prisma/generated/enums";
import {
  ModelYearReportAttachmentWhereInput,
  SupplementaryReportAttachmentWhereInput,
  SupplyVolumeCreateManyInput,
} from "@/prisma/generated/models";
import {
  createHistory,
  createReassessmentHistory,
  createSupplementaryHistory,
  getAssessmentSystemData,
  getDataForSupplementary,
  getDataForReassessment,
  getZevUnitData,
  MyrZevUnitTransaction,
  getSupplierClassAndVolumes,
  updateOrgSupplierClass,
  assessReassessment,
  getUncoveredTransfersData,
} from "./services";
import {
  DataOrErrorActionResponse,
  ErrorOrSuccessActionResponse,
  getDataActionResponse,
  getErrorActionResponse,
  getSuccessActionResponse,
} from "@/app/lib/utils/actionResponse";
import { ZevUnitRecord } from "@/lib/utils/zevUnit";
import {
  ComplianceInfo,
  ComplianceReduction,
  getComplianceInfo,
  getSerializedMyrRecords,
  getSerializedMyrRecordsExcludeKey,
  UnitsAsString,
} from "./utilsServer";
import { prisma } from "@/lib/prisma";
import {
  getComplianceDate,
  getCompliancePeriod,
} from "@/app/lib/utils/complianceYear";
import { addJobToEmailQueue } from "@/app/lib/services/queue";
import { Attachment, AttachmentDownload } from "@/app/lib/constants/attachment";

export type NvValues = Partial<Record<VehicleClass, string>>;

export type MyrEndingBalance = UnitsAsString<ZevUnitRecord>[];

export type MyrComplianceReductions = Omit<
  UnitsAsString<ComplianceReduction>,
  "type"
>[];

export type MyrOffsets = Omit<UnitsAsString<ZevUnitRecord>, "type">[];

export type MyrCurrentTransactions = UnitsAsString<MyrZevUnitTransaction>[];

export type MyrData = {
  supplierClass: SupplierClass;
  volumes: [ModelYear, VehicleClass, number][];
  prevEndOfCdBalance: MyrEndingBalance;
  prevAfterCdBalance: MyrEndingBalance;
  complianceReductions: MyrComplianceReductions;
  offsets: MyrOffsets;
  currentTransactions: MyrCurrentTransactions;
  pendingSupplyCredits: UnitsAsString<ZevUnitRecord>[];
  prelimEndingBalance: MyrEndingBalance;
};

export const getMyrTemplateUrl = async () => {
  return await getPresignedGetObjectUrl(
    `${Directory.Templates}/${MyrTemplate.Name}`,
  );
};

export const getMyrData = async (
  modelYear: ModelYear,
  nvValues: NvValues,
  zevClassOrdering: ZevClass[],
): Promise<DataOrErrorActionResponse<MyrData>> => {
  const { userOrgId } = await getUserInfo();
  const reportableNvValue = nvValues[VehicleClass.REPORTABLE];
  if (!reportableNvValue) {
    return getErrorActionResponse("Reportable NV Value not found!");
  }
  try {
    const { supplierClass, volumes } = await getSupplierClassAndVolumes(
      userOrgId,
      modelYear,
      reportableNvValue,
    );
    const {
      prevEndOfCdBalance,
      prevAfterCdBalance,
      complianceReductions,
      offsettedCredits,
      currentTransactions,
      pendingSupplyCredits,
      endingBalance,
    } = await getZevUnitData(
      userOrgId,
      modelYear,
      supplierClass,
      nvValues,
      zevClassOrdering,
      [],
      true,
    );
    return getDataActionResponse<MyrData>({
      supplierClass,
      volumes,
      prevEndOfCdBalance:
        getSerializedMyrRecords<ZevUnitRecord>(prevEndOfCdBalance),
      prevAfterCdBalance:
        getSerializedMyrRecords<ZevUnitRecord>(prevAfterCdBalance),
      complianceReductions: getSerializedMyrRecordsExcludeKey<
        ComplianceReduction,
        "type"
      >(complianceReductions, "type"),
      offsets: getSerializedMyrRecordsExcludeKey<ZevUnitRecord, "type">(
        offsettedCredits,
        "type",
      ),
      currentTransactions:
        getSerializedMyrRecords<MyrZevUnitTransaction>(currentTransactions),
      pendingSupplyCredits:
        getSerializedMyrRecords<ZevUnitRecord>(pendingSupplyCredits),
      prelimEndingBalance:
        getSerializedMyrRecords<ZevUnitRecord>(endingBalance),
    });
  } catch (e) {
    if (e instanceof Error) {
      return getErrorActionResponse(e.message);
    }
    throw e;
  }
};

export const getForecastTemplateUrl = async () => {
  return await getPresignedGetObjectUrl(
    `${Directory.Templates}/${ForecastTemplate.Name}`,
  );
};

export const getVinListTemplateUrl = async () => {
  return await getPresignedGetObjectUrl(
    `${Directory.Templates}/${VinListTemplate.Name}`,
  );
};

export const getVinListData = async (
  modelYear: ModelYear,
): Promise<DataOrErrorActionResponse<VinListRecord[]>> => {
  const { userIsGov, userOrgId } = await getUserInfo();
  if (userIsGov) {
    return getErrorActionResponse("Unauthorized!");
  }
  const tsUpperBound = getCompliancePeriod(modelYear).openUpperBound;
  const selectFields = {
    vin: true,
    vehicleClass: true,
    zevClass: true,
    make: true,
    modelName: true,
    zevType: true,
    range: true,
  };
  const [legacyVinRecords, vinRecords] = await Promise.all([
    prisma.legacyVinRecords.findMany({
      where: {
        organizationId: userOrgId,
        modelYear,
        timestamp: {
          lt: tsUpperBound,
        },
      },
      select: selectFields,
      distinct: ["vin"],
      orderBy: {
        vin: "asc",
      },
    }),
    prisma.creditApplicationRecord.findMany({
      where: {
        creditApplication: {
          organizationId: userOrgId,
        },
        modelYear,
        timestamp: {
          lt: tsUpperBound,
        },
      },
      select: selectFields,
      orderBy: {
        vin: "asc",
      },
    }),
  ]);
  return getDataActionResponse([...vinRecords, ...legacyVinRecords]);
};

export const getMyrPutData = async () => {
  return (await getAttachmentPutData(Directory.ModelYearReport, 1))[0];
};

export const getForecastPutData = async () => {
  return (await getAttachmentPutData(Directory.Forecast, 1))[0];
};

export const getVinListPutData = async () => {
  return (await getAttachmentPutData(Directory.VinLists, 1))[0];
};

export const getMyrAttachmentsPutData = async (numberOfFiles: number) => {
  return await getAttachmentPutData(
    Directory.ModelYearReportAttachments,
    numberOfFiles,
  );
};

export const saveReports = async (
  modelYear: ModelYear,
  myrObjectName: string,
  forecastObjectName: string,
  forecastReportFileName: string,
  vinListObjectName: string,
  vinListFileName: string,
  attachments: Attachment[],
): Promise<DataOrErrorActionResponse<number>> => {
  let idOfReport = NaN;
  const { userIsGov, userId, userOrgId } = await getUserInfo();
  if (userIsGov) {
    return getErrorActionResponse("Unauthorized!");
  }
  const existingMyr = await prisma.modelYearReport.findUnique({
    where: {
      organizationId_modelYear: {
        organizationId: userOrgId,
        modelYear: modelYear,
      },
    },
    select: {
      id: true,
      status: true,
    },
  });
  if (existingMyr) {
    const status = existingMyr.status;
    if (
      status !== ModelYearReportStatus.DRAFT &&
      status !== ModelYearReportStatus.RETURNED_TO_SUPPLIER
    ) {
      return getErrorActionResponse("Invalid Action!");
    }
  }
  await prisma.$transaction(async (tx) => {
    if (existingMyr) {
      await tx.modelYearReportAttachment.deleteMany({
        where: {
          modelYearReportId: existingMyr.id,
        },
      });
      await tx.modelYearReport.update({
        where: {
          id: existingMyr.id,
        },
        data: {
          objectName: myrObjectName,
          forecastReportObjectName: forecastObjectName,
        },
      });
      idOfReport = existingMyr.id;
    } else {
      const { id: newId } = await tx.modelYearReport.create({
        data: {
          objectName: myrObjectName,
          forecastReportObjectName: forecastObjectName,
          forecastReportFileName,
          vinListObjectName,
          vinListFileName,
          status: ModelYearReportStatus.DRAFT,
          organizationId: userOrgId,
          modelYear,
        },
      });
      idOfReport = newId;
    }
    await createHistory(
      idOfReport,
      userId,
      ModelYearReportStatus.DRAFT,
      undefined,
      tx,
    );
    await tx.modelYearReportAttachment.createMany({
      data: attachments.map((attachment) => {
        return {
          modelYearReportId: idOfReport,
          fileName: attachment.fileName,
          objectName: attachment.objectName,
        };
      }),
    });
  });
  return getDataActionResponse<number>(idOfReport);
};

export const getMyrAttachmentDownloadUrls = async (
  myrId: number,
): Promise<DataOrErrorActionResponse<AttachmentDownload[]>> => {
  const { userIsGov, userOrgId } = await getUserInfo();
  const whereClause: ModelYearReportAttachmentWhereInput = {
    modelYearReportId: myrId,
  };
  if (userIsGov) {
    whereClause.modelYearReport = {
      status: {
        notIn: [
          ModelYearReportStatus.DRAFT,
          ModelYearReportStatus.RETURNED_TO_SUPPLIER,
        ],
      },
    };
  } else {
    whereClause.modelYearReport = {
      organizationId: userOrgId,
    };
  }
  const attachments = await prisma.modelYearReportAttachment.findMany({
    where: whereClause,
    select: {
      fileName: true,
      objectName: true,
    },
  });
  if (attachments.length === 0) {
    return getErrorActionResponse("No attachments found!");
  }
  const result: AttachmentDownload[] = [];
  for (const attachment of attachments) {
    if (attachment.fileName) {
      result.push({
        fileName: attachment.fileName,
        url: await getPresignedGetObjectUrl(attachment.objectName),
      });
    }
  }
  return getDataActionResponse(result);
};

export const submitReports = async (
  myrId: number,
  comment?: string,
): Promise<ErrorOrSuccessActionResponse> => {
  const { userIsGov, userOrgId, userId } = await getUserInfo();
  if (userIsGov) {
    return getErrorActionResponse("Unauthorized!");
  }
  const myr = await prisma.modelYearReport.findUnique({
    where: {
      id: myrId,
      organizationId: userOrgId,
      status: {
        in: [
          ModelYearReportStatus.DRAFT,
          ModelYearReportStatus.RETURNED_TO_SUPPLIER,
        ],
      },
    },
    select: {
      modelYear: true,
    },
  });
  if (!myr) {
    return getErrorActionResponse("Invalid Action!");
  }
  const existingLegacyAssessedReport =
    await prisma.legacyAssessedModelYearReport.findUnique({
      where: {
        organizationId_modelYear: {
          organizationId: userOrgId,
          modelYear: myr.modelYear,
        },
      },
      select: {
        id: true,
      },
    });
  if (existingLegacyAssessedReport) {
    return getErrorActionResponse("Invalid Action!");
  }
  await prisma.$transaction(async (tx) => {
    await tx.modelYearReport.update({
      where: {
        id: myrId,
      },
      data: {
        status: ModelYearReportStatus.SUBMITTED_TO_GOVERNMENT,
      },
    });
    const historyId = await createHistory(
      myrId,
      userId,
      ModelYearReportStatus.SUBMITTED_TO_GOVERNMENT,
      comment,
      tx,
    );
    await addJobToEmailQueue({
      historyId,
      notificationType: Notification.MODEL_YEAR_REPORT,
    });
  });
  return getSuccessActionResponse();
};

export const deleteReports = async (
  myrId: number,
): Promise<ErrorOrSuccessActionResponse> => {
  const { userIsGov, userOrgId } = await getUserInfo();
  if (userIsGov) {
    return getErrorActionResponse("Unauthorized!");
  }
  const myr = await prisma.modelYearReport.findUnique({
    where: {
      id: myrId,
      organizationId: userOrgId,
      status: {
        in: [
          ModelYearReportStatus.DRAFT,
          ModelYearReportStatus.RETURNED_TO_SUPPLIER,
        ],
      },
    },
    select: {
      id: true,
    },
  });
  if (!myr) {
    return getErrorActionResponse("Invalid Action!");
  }
  await prisma.$transaction(async (tx) => {
    await tx.supplementaryReportAttachment.deleteMany({
      where: {
        supplementaryReport: {
          modelYearReportId: myrId,
        },
      },
    });
    await tx.supplementaryReportHistory.deleteMany({
      where: {
        supplementaryReport: {
          modelYearReportId: myrId,
        },
      },
    });
    await tx.supplementaryReportReassessment.deleteMany({
      where: {
        supplementaryReport: {
          modelYearReportId: myrId,
        },
      },
    });
    await tx.supplementaryReport.deleteMany({
      where: {
        modelYearReportId: myrId,
      },
    });
    await tx.modelYearReportAttachment.deleteMany({
      where: {
        modelYearReportId: myrId,
      },
    });
    await tx.modelYearReportHistory.deleteMany({
      where: {
        modelYearReportId: myrId,
      },
    });
    await tx.modelYearReport.delete({
      where: {
        id: myrId,
      },
    });
  });
  return getSuccessActionResponse();
};

export const getAssessmentTemplateUrl = async () => {
  return await getPresignedGetObjectUrl(
    `${Directory.Templates}/${AssessmentTemplate.Name}`,
  );
};

export type AdjustmentPayload = Omit<ZevUnitRecord, "numberOfUnits"> & {
  numberOfUnits: string;
};

export type AssessmentData = {
  supplierClass: SupplierClass;
  complianceReductions: MyrComplianceReductions;
  beginningBalance: MyrEndingBalance;
  currentTransactions: MyrCurrentTransactions;
  offsets: MyrOffsets;
  endingBalance: MyrEndingBalance;
  complianceInfo: ComplianceInfo;
};

export const getAssessmentData = async (
  orgId: number,
  modelYear: ModelYear,
  adjustments: AdjustmentPayload[],
  nvValues: NvValues,
  zevClassOrdering: ZevClass[],
): Promise<DataOrErrorActionResponse<AssessmentData>> => {
  const { userIsGov } = await getUserInfo();
  if (!userIsGov) {
    return getErrorActionResponse("Unauthorized!");
  }
  const reportableNvValue = nvValues[VehicleClass.REPORTABLE];
  if (!reportableNvValue) {
    return getErrorActionResponse("Reportable NV Value not found!");
  }
  try {
    const { supplierClass } = await getSupplierClassAndVolumes(
      orgId,
      modelYear,
      reportableNvValue,
    );
    const {
      prevEndOfCdBalance,
      prevAfterCdBalance,
      complianceReductions,
      endingBalance,
      offsettedCredits,
      currentTransactions,
    } = await getZevUnitData(
      orgId,
      modelYear,
      supplierClass,
      nvValues,
      zevClassOrdering,
      adjustments,
      false,
    );
    const complianceInfo = getComplianceInfo(
      supplierClass,
      modelYear,
      prevEndOfCdBalance,
      endingBalance,
    );
    return getDataActionResponse<AssessmentData>({
      supplierClass,
      complianceInfo,
      beginningBalance:
        getSerializedMyrRecords<ZevUnitRecord>(prevAfterCdBalance),
      complianceReductions: getSerializedMyrRecordsExcludeKey<
        ComplianceReduction,
        "type"
      >(complianceReductions, "type"),
      endingBalance: getSerializedMyrRecords<ZevUnitRecord>(endingBalance),
      offsets: getSerializedMyrRecordsExcludeKey<ZevUnitRecord, "type">(
        offsettedCredits,
        "type",
      ),
      currentTransactions:
        getSerializedMyrRecords<MyrZevUnitTransaction>(currentTransactions),
    });
  } catch (e) {
    if (e instanceof Error) {
      return getErrorActionResponse(e.message);
    }
    throw e;
  }
};

export const getAssessmentPutData = async () => {
  return (await getAttachmentPutData(Directory.Assessment, 1))[0];
};

export const createOrSaveAssessment = async (
  myrId: number,
  assessmentObjectName: string,
): Promise<ErrorOrSuccessActionResponse> => {
  const { userIsGov, userRoles } = await getUserInfo();
  if (!userIsGov || !userRoles.includes(Role.ZEVA_IDIR_USER)) {
    return getErrorActionResponse("Unauthorized!");
  }
  const myr = await prisma.modelYearReport.findUnique({
    where: {
      id: myrId,
      status: {
        in: [
          ModelYearReportStatus.SUBMITTED_TO_GOVERNMENT,
          ModelYearReportStatus.RETURNED_TO_ANALYST,
        ],
      },
    },
  });
  if (!myr) {
    return getErrorActionResponse("Invalid Action!");
  }
  await prisma.assessment.upsert({
    where: {
      modelYearReportId: myrId,
    },
    create: {
      modelYearReportId: myrId,
      objectName: assessmentObjectName,
    },
    update: {
      objectName: assessmentObjectName,
    },
  });
  return getSuccessActionResponse();
};

export const submitAssessment = async (
  myrId: number,
  comment?: string,
): Promise<ErrorOrSuccessActionResponse> => {
  const { userIsGov, userId, userRoles } = await getUserInfo();
  if (!userIsGov || !userRoles.includes(Role.ZEVA_IDIR_USER)) {
    return getErrorActionResponse("Unauthorized!");
  }
  const myr = await prisma.modelYearReport.findUnique({
    where: {
      id: myrId,
      status: {
        in: [
          ModelYearReportStatus.SUBMITTED_TO_GOVERNMENT,
          ModelYearReportStatus.RETURNED_TO_ANALYST,
        ],
      },
      assessment: {
        isNot: null,
      },
    },
    select: {
      organizationId: true,
      modelYear: true,
    },
  });
  if (!myr) {
    return getErrorActionResponse("Invalid Action!");
  }
  await prisma.$transaction(async (tx) => {
    await tx.modelYearReport.update({
      where: {
        id: myrId,
      },
      data: {
        status: ModelYearReportStatus.SUBMITTED_TO_DIRECTOR,
      },
    });
    const historyId = await createHistory(
      myrId,
      userId,
      ModelYearReportStatus.SUBMITTED_TO_DIRECTOR,
      comment,
      tx,
    );
    await addJobToEmailQueue({
      historyId,
      notificationType: Notification.MODEL_YEAR_REPORT,
    });
  });
  return getSuccessActionResponse();
};

export const returnModelYearReport = async (
  myrId: number,
  returnType: ModelYearReportStatus,
  comment?: string,
): Promise<ErrorOrSuccessActionResponse> => {
  const { userIsGov, userId, userRoles } = await getUserInfo();
  if (!userIsGov) {
    return getErrorActionResponse("Unauthorized!");
  }
  const myr = await prisma.modelYearReport.findUnique({
    where: { id: myrId },
    select: {
      status: true,
      assessment: {
        select: {
          id: true,
        },
      },
    },
  });
  if (!myr) {
    return getErrorActionResponse("Model Year Report not found!");
  }
  const status = myr.status;
  if (
    (status === ModelYearReportStatus.SUBMITTED_TO_DIRECTOR &&
      returnType === ModelYearReportStatus.RETURNED_TO_ANALYST &&
      userRoles.includes(Role.DIRECTOR)) ||
    ((status === ModelYearReportStatus.SUBMITTED_TO_GOVERNMENT ||
      status === ModelYearReportStatus.RETURNED_TO_ANALYST) &&
      returnType === ModelYearReportStatus.RETURNED_TO_SUPPLIER &&
      userRoles.includes(Role.ZEVA_IDIR_USER))
  ) {
    await prisma.$transaction(async (tx) => {
      if (returnType === ModelYearReportStatus.RETURNED_TO_SUPPLIER) {
        await tx.supplementaryReportAttachment.deleteMany({
          where: {
            supplementaryReport: {
              modelYearReportId: myrId,
            },
          },
        });
        await tx.supplementaryReportHistory.deleteMany({
          where: {
            supplementaryReport: {
              modelYearReportId: myrId,
            },
          },
        });
        await tx.supplementaryReportReassessment.deleteMany({
          where: {
            supplementaryReport: {
              modelYearReportId: myrId,
            },
          },
        });
        await tx.supplementaryReport.deleteMany({
          where: {
            modelYearReportId: myrId,
          },
        });
      }
      await tx.modelYearReport.update({
        where: {
          id: myrId,
        },
        data: {
          status: returnType,
        },
      });
      const historyId = await createHistory(
        myrId,
        userId,
        returnType,
        comment,
        tx,
      );
      if (
        returnType === ModelYearReportStatus.RETURNED_TO_SUPPLIER &&
        myr.assessment
      ) {
        await tx.assessment.delete({
          where: {
            modelYearReportId: myrId,
          },
        });
      }
      await addJobToEmailQueue({
        historyId,
        notificationType: Notification.MODEL_YEAR_REPORT,
      });
    });
    return getSuccessActionResponse();
  }
  return getErrorActionResponse("Invalid Action!");
};

export const assessModelYearReport = async (
  myrId: number,
  comment?: string,
): Promise<ErrorOrSuccessActionResponse> => {
  const { userIsGov, userId, userRoles } = await getUserInfo();
  if (!userIsGov || !userRoles.includes(Role.DIRECTOR)) {
    return getErrorActionResponse("Unauthorized!");
  }
  const myr = await prisma.modelYearReport.findUnique({
    where: {
      id: myrId,
      status: ModelYearReportStatus.SUBMITTED_TO_DIRECTOR,
    },
    include: {
      assessment: true,
    },
  });
  if (!myr || !myr.assessment) {
    return getErrorActionResponse("Assessable Model Year Report not found!");
  }
  const modelYear = myr.modelYear;
  const organizationId = myr.organizationId;
  try {
    const complianceDate = getComplianceDate(modelYear);
    const assessmentData = await getAssessmentSystemData(
      myr.assessment.objectName,
    );
    const endingBalance = assessmentData.endingBalance.map((record) => {
      return { ...record, numberOfUnits: record.finalNumberOfUnits };
    });
    const {
      idsOfTransfersAwayThatShouldBecomeDebits,
      transferAwayUpdateData,
      newDebits,
    } = await getUncoveredTransfersData(
      organizationId,
      modelYear,
      endingBalance,
    );
    const nvData: SupplyVolumeCreateManyInput[] = [];
    assessmentData.nvValues.forEach(([vehicleClass, volume]) => {
      nvData.push({
        organizationId,
        modelYear,
        vehicleClass,
        volume,
      });
    });
    await prisma.$transaction(async (tx) => {
      await tx.supplyVolume.createMany({
        data: nvData,
      });
      await updateOrgSupplierClass(
        organizationId,
        modelYear,
        assessmentData.supplierClass,
        true,
        tx,
      );
      await tx.zevUnitTransaction.createMany({
        data: assessmentData.transactions.map((transaction) => {
          return {
            ...transaction,
            organizationId,
            referenceId: myr.id,
            timestamp: complianceDate,
          };
        }),
      });
      await tx.zevUnitTransaction.updateMany({
        where: {
          id: {
            in: idsOfTransfersAwayThatShouldBecomeDebits,
          },
        },
        data: {
          type: TransactionType.DEBIT,
        },
      });
      for (const record of transferAwayUpdateData) {
        await tx.zevUnitTransaction.update({
          where: {
            id: record.id,
          },
          data: {
            numberOfUnits: record.numberOfUnits,
          },
        });
      }
      await tx.zevUnitTransaction.createMany({
        data: newDebits,
      });
      await tx.zevUnitEndingBalance.createMany({
        data: assessmentData.endingBalance.map((record) => {
          return { ...record, organizationId, complianceYear: modelYear };
        }),
      });
      await tx.modelYearReport.update({
        where: {
          id: myrId,
        },
        data: {
          status: ModelYearReportStatus.ASSESSED,
          compliant: assessmentData.compliant,
          reportableNvValue: assessmentData.reportableNvValue,
          supplierClass: assessmentData.supplierClass,
        },
      });
      const historyId = await createHistory(
        myrId,
        userId,
        ModelYearReportStatus.ASSESSED,
        comment,
        tx,
      );
      await addJobToEmailQueue({
        historyId,
        notificationType: Notification.MODEL_YEAR_REPORT,
      });
    });
  } catch (e) {
    if (e instanceof Error) {
      return getErrorActionResponse(e.message);
    }
    throw e;
  }
  return getSuccessActionResponse();
};

export const getReassessmentPutData = async () => {
  return (await getAttachmentPutData(Directory.Reassessment, 1))[0];
};

export const createReassessment = async (
  organizationId: number,
  modelYear: ModelYear,
  reassessmentObjectName: string,
): Promise<DataOrErrorActionResponse<number>> => {
  let reassessmentId = NaN;
  const { userIsGov, userRoles } = await getUserInfo();
  if (!userIsGov || !userRoles.includes(Role.ZEVA_IDIR_USER)) {
    return getErrorActionResponse("Unauthorized!");
  }
  let myrId;
  try {
    myrId = await getDataForReassessment(organizationId, modelYear);
  } catch (e) {
    return getErrorActionResponse("Invalid Action!");
  }
  const createdReassessment = await prisma.reassessment.create({
    data: {
      organizationId,
      modelYear,
      objectName: reassessmentObjectName,
      status: ReassessmentStatus.DRAFT,
      modelYearReportId: myrId,
    },
  });
  reassessmentId = createdReassessment.id;
  return getDataActionResponse(reassessmentId);
};

export const saveReassessment = async (
  reassessmentId: number,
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
  await prisma.reassessment.update({
    where: {
      id: reassessmentId,
    },
    data: {
      objectName: reassessmentObjectName,
    },
  });
  return getSuccessActionResponse();
};

export const deleteReassessment = async (
  reassessmentId: number,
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
      modelYearReportId: true,
    },
  });
  if (!reassessment) {
    return getErrorActionResponse("Valid Reassessment not found!");
  }
  await prisma.$transaction(async (tx) => {
    await tx.reassessmentHistory.deleteMany({
      where: {
        reassessmentId,
      },
    });
    await tx.reassessment.delete({
      where: {
        id: reassessmentId,
      },
    });
  });
  return getSuccessActionResponse();
};

export const submitReassessment = async (
  reassessmentId: number,
  comment?: string,
): Promise<ErrorOrSuccessActionResponse> => {
  const { userIsGov, userId, userRoles } = await getUserInfo();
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
      organizationId: true,
      modelYear: true,
    },
  });
  if (!reassessment) {
    return getErrorActionResponse("Invalid Action!");
  }
  const organizationId = reassessment.organizationId;
  try {
    await getDataForReassessment(organizationId, reassessment.modelYear);
  } catch {
    return getErrorActionResponse("Invalid Action!");
  }
  const historyId = await prisma.$transaction(async (tx) => {
    await tx.reassessment.update({
      where: {
        id: reassessmentId,
      },
      data: {
        status: ReassessmentStatus.SUBMITTED_TO_DIRECTOR,
      },
    });
    return await createReassessmentHistory(
      reassessmentId,
      userId,
      ReassessmentStatus.SUBMITTED_TO_DIRECTOR,
      comment,
      tx,
    );
  });
  await addJobToEmailQueue({
    notificationType: Notification.STANDALONE_REASSESSMENT,
    historyId,
  });
  return getSuccessActionResponse();
};

export const returnReassessment = async (
  reassessmentId: number,
  comment?: string,
): Promise<ErrorOrSuccessActionResponse> => {
  const { userIsGov, userId, userRoles } = await getUserInfo();
  if (!userIsGov || !userRoles.includes(Role.DIRECTOR)) {
    return getErrorActionResponse("Unauthorized!");
  }
  const reassessment = await prisma.reassessment.findUnique({
    where: {
      id: reassessmentId,
      status: ReassessmentStatus.SUBMITTED_TO_DIRECTOR,
    },
    select: {
      id: true,
      organizationId: true,
    },
  });
  if (!reassessment) {
    return getErrorActionResponse("Valid Reassessment not found!");
  }
  const historyId = await prisma.$transaction(async (tx) => {
    await tx.reassessment.update({
      where: {
        id: reassessmentId,
      },
      data: {
        status: ReassessmentStatus.RETURNED_TO_ANALYST,
      },
    });
    return await createReassessmentHistory(
      reassessmentId,
      userId,
      ReassessmentStatus.RETURNED_TO_ANALYST,
      comment,
      tx,
    );
  });
  await addJobToEmailQueue({
    notificationType: Notification.STANDALONE_REASSESSMENT,
    historyId,
  });
  return getSuccessActionResponse();
};

export const issueReassessment = async (
  reassessmentId: number,
  comment?: string,
): Promise<ErrorOrSuccessActionResponse> => {
  const { userIsGov, userId, userRoles } = await getUserInfo();
  if (!userIsGov || !userRoles.includes(Role.DIRECTOR)) {
    return getErrorActionResponse("Unauthorized!");
  }
  const reassessment = await prisma.reassessment.findUnique({
    where: {
      id: reassessmentId,
      status: ReassessmentStatus.SUBMITTED_TO_DIRECTOR,
    },
  });
  if (!reassessment) {
    return getErrorActionResponse("Invalid Action");
  }
  const organizationId = reassessment.organizationId;
  const modelYear = reassessment.modelYear;
  try {
    await getDataForReassessment(organizationId, modelYear);
  } catch {
    return getErrorActionResponse("Invalid Action");
  }
  const historyId = await prisma.$transaction(async (tx) => {
    await assessReassessment(
      reassessment.modelYearReportId,
      organizationId,
      modelYear,
      reassessment.objectName,
      tx,
    );
    await tx.reassessment.update({
      where: {
        id: reassessment.id,
      },
      data: {
        status: ReassessmentStatus.ISSUED,
      },
    });
    return await createReassessmentHistory(
      reassessment.id,
      userId,
      ReassessmentStatus.ISSUED,
      comment,
      tx,
    );
  });
  await addJobToEmailQueue({
    notificationType: Notification.STANDALONE_REASSESSMENT,
    historyId,
  });
  return getSuccessActionResponse();
};

export const getSuppPutData = async () => {
  return (await getAttachmentPutData(Directory.Supplementary, 1))[0];
};

export const getSuppAttachmentsPutData = async (numberOfFiles: number) => {
  return await getAttachmentPutData(
    Directory.SupplementaryAttachments,
    numberOfFiles,
  );
};

export const createSupplementary = async (
  modelYear: ModelYear,
  suppObjectName: string,
  vinListObjectName: string,
  vinListFileName: string,
  attachments: Attachment[],
): Promise<DataOrErrorActionResponse<number>> => {
  let supplementaryId = NaN;
  const { userIsGov, userOrgId } = await getUserInfo();
  if (userIsGov) {
    return getErrorActionResponse("Unauthorized!");
  }
  let myrId;
  try {
    myrId = await getDataForSupplementary(userOrgId, modelYear);
  } catch (e) {
    return getErrorActionResponse("Invalid Action!");
  }
  await prisma.$transaction(async (tx) => {
    const createdReport = await tx.supplementaryReport.create({
      data: {
        organizationId: userOrgId,
        modelYear,
        objectName: suppObjectName,
        vinListObjectName,
        vinListFileName,
        status: ModelYearReportStatus.DRAFT,
        modelYearReportId: myrId,
      },
    });
    supplementaryId = createdReport.id;
    await tx.supplementaryReportAttachment.createMany({
      data: attachments.map((attachment) => {
        return {
          supplementaryReportId: supplementaryId,
          fileName: attachment.fileName,
          objectName: attachment.objectName,
        };
      }),
    });
  });
  return getDataActionResponse(supplementaryId);
};

export const getSuppAttachmentDownloadUrls = async (
  suppId: number,
): Promise<DataOrErrorActionResponse<AttachmentDownload[]>> => {
  const { userIsGov, userOrgId } = await getUserInfo();
  const whereClause: SupplementaryReportAttachmentWhereInput = {
    supplementaryReportId: suppId,
  };
  if (userIsGov) {
    whereClause.supplementaryReport = {
      status: {
        notIn: [
          ModelYearReportStatus.DRAFT,
          ModelYearReportStatus.RETURNED_TO_SUPPLIER,
        ],
      },
    };
  } else {
    whereClause.supplementaryReport = {
      organizationId: userOrgId,
    };
  }
  const attachments = await prisma.supplementaryReportAttachment.findMany({
    where: whereClause,
    select: {
      fileName: true,
      objectName: true,
    },
  });
  if (attachments.length === 0) {
    return getErrorActionResponse("No attachments found!");
  }
  const result: AttachmentDownload[] = [];
  for (const attachment of attachments) {
    if (attachment.fileName) {
      result.push({
        fileName: attachment.fileName,
        url: await getPresignedGetObjectUrl(attachment.objectName),
      });
    }
  }
  return getDataActionResponse(result);
};

export const saveSupplementary = async (
  supplementaryId: number,
  suppObjectName: string,
  vinListObjectName: string,
  vinListFileName: string,
  attachments: Attachment[],
): Promise<ErrorOrSuccessActionResponse> => {
  const { userIsGov, userOrgId } = await getUserInfo();
  if (userIsGov) {
    return getErrorActionResponse("Unauthorized!");
  }
  const suppReport = await prisma.supplementaryReport.findUnique({
    where: {
      id: supplementaryId,
      organizationId: userOrgId,
      status: ModelYearReportStatus.DRAFT,
    },
    select: {
      id: true,
    },
  });
  if (!suppReport) {
    return getErrorActionResponse("Invalid Action!");
  }
  await prisma.$transaction(async (tx) => {
    await tx.supplementaryReport.update({
      where: {
        id: supplementaryId,
      },
      data: {
        objectName: suppObjectName,
        vinListObjectName,
        vinListFileName,
      },
    });
    await tx.supplementaryReportAttachment.deleteMany({
      where: {
        supplementaryReportId: supplementaryId,
      },
    });
    await tx.supplementaryReportAttachment.createMany({
      data: attachments.map((attachment) => {
        return {
          supplementaryReportId: supplementaryId,
          fileName: attachment.fileName,
          objectName: attachment.objectName,
        };
      }),
    });
  });
  return getSuccessActionResponse();
};

export const deleteSupplementary = async (
  supplementaryId: number,
): Promise<ErrorOrSuccessActionResponse> => {
  const { userIsGov, userOrgId } = await getUserInfo();
  if (userIsGov) {
    return getErrorActionResponse("Unauthorized!");
  }
  const suppReport = await prisma.supplementaryReport.findUnique({
    where: {
      id: supplementaryId,
      organizationId: userOrgId,
      status: {
        in: [
          ModelYearReportStatus.DRAFT,
          ModelYearReportStatus.RETURNED_TO_SUPPLIER,
        ],
      },
    },
    select: {
      id: true,
    },
  });
  if (!suppReport) {
    return getErrorActionResponse("Invalid Action!");
  }
  await prisma.$transaction(async (tx) => {
    await tx.supplementaryReportAttachment.deleteMany({
      where: {
        supplementaryReportId: supplementaryId,
      },
    });
    await tx.supplementaryReportHistory.deleteMany({
      where: {
        supplementaryReportId: supplementaryId,
      },
    });
    await tx.supplementaryReport.delete({
      where: {
        id: supplementaryId,
      },
    });
  });

  return getSuccessActionResponse();
};

export const submitSupplementaryToGovernment = async (
  supplementaryId: number,
  comment?: string,
): Promise<ErrorOrSuccessActionResponse> => {
  const { userIsGov, userOrgId, userId } = await getUserInfo();
  if (userIsGov) {
    return getErrorActionResponse("Unauthorized!");
  }
  const suppReport = await prisma.supplementaryReport.findUnique({
    where: {
      id: supplementaryId,
      organizationId: userOrgId,
      status: {
        in: [
          ModelYearReportStatus.DRAFT,
          ModelYearReportStatus.RETURNED_TO_SUPPLIER,
        ],
      },
    },
    select: {
      id: true,
    },
  });
  if (!suppReport) {
    return getErrorActionResponse("Invalid Action!");
  }
  const historyId = await prisma.$transaction(async (tx) => {
    await tx.supplementaryReport.update({
      where: {
        id: supplementaryId,
      },
      data: {
        status: ModelYearReportStatus.SUBMITTED_TO_GOVERNMENT,
      },
    });
    return await createSupplementaryHistory(
      supplementaryId,
      userId,
      ModelYearReportStatus.SUBMITTED_TO_GOVERNMENT,
      comment,
      tx,
    );
  });
  await addJobToEmailQueue({
    notificationType: Notification.SUPPLEMENTARY_REPORT,
    historyId,
  });
  return getSuccessActionResponse();
};

export const returnSupplementaryToSupplier = async (
  suppId: number,
  comment?: string,
): Promise<ErrorOrSuccessActionResponse> => {
  const { userIsGov, userId, userRoles } = await getUserInfo();
  if (!userIsGov || !userRoles.includes(Role.ZEVA_IDIR_USER)) {
    return getErrorActionResponse("Unauthorized!");
  }
  const supp = await prisma.supplementaryReport.findUnique({
    where: {
      id: suppId,
      status: ModelYearReportStatus.SUBMITTED_TO_GOVERNMENT,
    },
    select: {
      id: true,
      supplementaryReportReassessment: {
        select: {
          id: true,
        },
      },
    },
  });
  if (!supp) {
    return getErrorActionResponse("Invalid Action!");
  }
  const historyId = await prisma.$transaction(async (tx) => {
    if (supp.supplementaryReportReassessment) {
      await tx.supplementaryReportReassessment.delete({
        where: {
          id: supp.supplementaryReportReassessment.id,
        },
      });
    }
    await tx.supplementaryReport.update({
      where: {
        id: suppId,
      },
      data: {
        status: ModelYearReportStatus.RETURNED_TO_SUPPLIER,
      },
    });
    return await createSupplementaryHistory(
      suppId,
      userId,
      ModelYearReportStatus.RETURNED_TO_SUPPLIER,
      comment,
      tx,
    );
  });
  await addJobToEmailQueue({
    notificationType: Notification.SUPPLEMENTARY_REPORT,
    historyId,
  });
  return getSuccessActionResponse();
};

export const getSupplementaryReassessmentPutData = async () => {
  return (
    await getAttachmentPutData(Directory.SupplementaryReassessment, 1)
  )[0];
};

export const createOrSaveSupplementaryReassessment = async (
  suppId: number,
  reassessmentObjectName: string,
): Promise<ErrorOrSuccessActionResponse> => {
  const { userIsGov, userRoles } = await getUserInfo();
  if (!userIsGov || !userRoles.includes(Role.ZEVA_IDIR_USER)) {
    return getErrorActionResponse("Unauthorized!");
  }
  const supp = await prisma.supplementaryReport.findUnique({
    where: {
      id: suppId,
      status: {
        in: [
          ModelYearReportStatus.SUBMITTED_TO_GOVERNMENT,
          ModelYearReportStatus.RETURNED_TO_ANALYST,
        ],
      },
    },
    select: {
      id: true,
    },
  });
  if (!supp) {
    return getErrorActionResponse("Invalid Action!");
  }
  await prisma.supplementaryReportReassessment.upsert({
    where: {
      supplementaryReportId: suppId,
    },
    create: {
      supplementaryReportId: suppId,
      objectName: reassessmentObjectName,
    },
    update: {
      objectName: reassessmentObjectName,
    },
  });
  return getSuccessActionResponse();
};

export const submitSupplementaryToDirector = async (
  suppId: number,
  comment?: string,
) => {
  const { userIsGov, userId, userRoles } = await getUserInfo();
  if (!userIsGov || !userRoles.includes(Role.ZEVA_IDIR_USER)) {
    return getErrorActionResponse("Unauthorized!");
  }
  const supp = await prisma.supplementaryReport.findUnique({
    where: {
      id: suppId,
      status: {
        in: [
          ModelYearReportStatus.SUBMITTED_TO_GOVERNMENT,
          ModelYearReportStatus.RETURNED_TO_ANALYST,
        ],
      },
      supplementaryReportReassessment: {
        isNot: null,
      },
    },
    select: {
      organizationId: true,
      modelYear: true,
    },
  });
  if (!supp) {
    return getErrorActionResponse("Invalid Action!");
  }
  try {
    await getDataForReassessment(supp.organizationId, supp.modelYear);
  } catch {
    return getErrorActionResponse("Invalid Action!");
  }
  const historyId = await prisma.$transaction(async (tx) => {
    await tx.supplementaryReport.update({
      where: {
        id: suppId,
      },
      data: {
        status: ModelYearReportStatus.SUBMITTED_TO_DIRECTOR,
      },
    });
    return await createSupplementaryHistory(
      suppId,
      userId,
      ModelYearReportStatus.SUBMITTED_TO_DIRECTOR,
      comment,
      tx,
    );
  });
  await addJobToEmailQueue({
    notificationType: Notification.SUPPLEMENTARY_REPORT,
    historyId,
  });
  return getSuccessActionResponse();
};

export const returnSupplementaryToAnalyst = async (
  suppId: number,
  comment?: string,
): Promise<ErrorOrSuccessActionResponse> => {
  const { userIsGov, userId, userRoles } = await getUserInfo();
  if (!userIsGov || !userRoles.includes(Role.DIRECTOR)) {
    return getErrorActionResponse("Unauthorized!");
  }
  const supp = await prisma.supplementaryReport.findUnique({
    where: {
      id: suppId,
      status: ModelYearReportStatus.SUBMITTED_TO_DIRECTOR,
    },
    select: {
      organizationId: true,
    },
  });
  if (!supp) {
    return getErrorActionResponse("Invalid Action!");
  }
  const historyId = await prisma.$transaction(async (tx) => {
    await tx.supplementaryReport.update({
      where: {
        id: suppId,
      },
      data: {
        status: ModelYearReportStatus.RETURNED_TO_ANALYST,
      },
    });
    return await createSupplementaryHistory(
      suppId,
      userId,
      ModelYearReportStatus.RETURNED_TO_ANALYST,
      comment,
      tx,
    );
  });
  await addJobToEmailQueue({
    notificationType: Notification.SUPPLEMENTARY_REPORT,
    historyId,
  });
  return getSuccessActionResponse();
};

export const assessSupplementary = async (
  suppId: number,
  comment?: string,
): Promise<ErrorOrSuccessActionResponse> => {
  const { userIsGov, userId, userRoles } = await getUserInfo();
  if (!userIsGov || !userRoles.includes(Role.DIRECTOR)) {
    return getErrorActionResponse("Unauthorized!");
  }
  const supp = await prisma.supplementaryReport.findUnique({
    where: {
      id: suppId,
      status: ModelYearReportStatus.SUBMITTED_TO_DIRECTOR,
    },
    select: {
      modelYearReportId: true,
      organizationId: true,
      modelYear: true,
      supplementaryReportReassessment: {
        select: {
          objectName: true,
        },
      },
    },
  });
  if (!supp) {
    return getErrorActionResponse("Invalid Action");
  }
  const suppReassessment = supp.supplementaryReportReassessment;
  if (!suppReassessment) {
    return getErrorActionResponse("Invalid Action");
  }
  const organizationId = supp.organizationId;
  const modelYear = supp.modelYear;
  try {
    await getDataForReassessment(organizationId, modelYear);
  } catch {
    return getErrorActionResponse("Invalid Action");
  }
  const historyId = await prisma.$transaction(async (tx) => {
    await assessReassessment(
      supp.modelYearReportId,
      organizationId,
      modelYear,
      suppReassessment.objectName,
      tx,
    );
    await tx.supplementaryReport.update({
      where: {
        id: suppId,
      },
      data: {
        status: ModelYearReportStatus.ASSESSED,
      },
    });
    return await createSupplementaryHistory(
      suppId,
      userId,
      ModelYearReportStatus.ASSESSED,
      comment,
      tx,
    );
  });
  await addJobToEmailQueue({
    notificationType: Notification.SUPPLEMENTARY_REPORT,
    historyId,
  });
  return getSuccessActionResponse();
};

export const getVinListDownloadInfo = async (
  type: "myr" | "supp",
  id: number,
): Promise<DataOrErrorActionResponse<AttachmentDownload>> => {
  const { userIsGov, userOrgId } = await getUserInfo();
  let objectName: string | null = null;
  let fileName: string | null = null;
  if (type === "myr" && userIsGov) {
    const myr = await prisma.modelYearReport.findUnique({
      where: {
        id,
        status: {
          notIn: [
            ModelYearReportStatus.DRAFT,
            ModelYearReportStatus.RETURNED_TO_SUPPLIER,
          ],
        },
      },
      select: {
        vinListObjectName: true,
        vinListFileName: true,
      },
    });
    if (myr) {
      objectName = myr.vinListObjectName;
      fileName = myr.vinListFileName;
    }
  } else if (type === "myr" && !userIsGov) {
    const myr = await prisma.modelYearReport.findUnique({
      where: {
        id,
        organizationId: userOrgId,
      },
      select: {
        vinListObjectName: true,
        vinListFileName: true,
      },
    });
    if (myr) {
      objectName = myr.vinListObjectName;
      fileName = myr.vinListFileName;
    }
  } else if (type === "supp" && userIsGov) {
    const supp = await prisma.supplementaryReport.findUnique({
      where: {
        id,
        status: {
          notIn: [
            ModelYearReportStatus.DRAFT,
            ModelYearReportStatus.RETURNED_TO_SUPPLIER,
          ],
        },
      },
      select: {
        vinListObjectName: true,
        vinListFileName: true,
      },
    });
    if (supp) {
      objectName = supp.vinListObjectName;
      fileName = supp.vinListFileName;
    }
  } else if (type === "supp" && !userIsGov) {
    const supp = await prisma.supplementaryReport.findUnique({
      where: {
        id,
        organizationId: userOrgId,
      },
      select: {
        vinListObjectName: true,
        vinListFileName: true,
      },
    });
    if (supp) {
      objectName = supp.vinListObjectName;
      fileName = supp.vinListFileName;
    }
  }
  if (!objectName || !fileName) {
    return getErrorActionResponse("VIN List not found!");
  }
  const url = await getPresignedGetObjectUrl(objectName);
  return getDataActionResponse({
    url,
    fileName,
  });
};
