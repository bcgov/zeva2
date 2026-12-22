"use server";

import {
  DataActionResponse,
  DataOrErrorActionResponse,
  getDataActionResponse,
  getErrorActionResponse,
} from "@/app/lib/utils/actionResponse";
import {
  getAdjacentYear,
  getComplianceDate,
  getCompliancePeriod,
} from "@/app/lib/utils/complianceYear";
import { getIsoYmdString } from "@/app/lib/utils/date";
import { getUserInfo } from "@/auth";
import { prisma } from "@/lib/prisma";
import { ModelYear } from "@/prisma/generated/enums";
import {
  SerializedZevUnitBalanceRecord,
  SerializedZevUnitTransaction,
} from "./constants";
import { getEndingBalances } from "@/app/lib/services/balance";
import { getBalance, getSummedBalances } from "@/lib/utils/zevUnit";

export const getTransactionsByComplianceYear = async (
  organizationId: number,
  complianceYear: ModelYear,
  timestampOrder: "asc" | "desc",
): Promise<DataOrErrorActionResponse<SerializedZevUnitTransaction[]>> => {
  const { userIsGov, userOrgId } = await getUserInfo();
  if (!userIsGov && userOrgId !== organizationId) {
    return getErrorActionResponse("Unauthorized!");
  }
  const { closedLowerBound, openUpperBound } =
    getCompliancePeriod(complianceYear);
  const records = await prisma.zevUnitTransaction.findMany({
    where: {
      organizationId,
      timestamp: { gte: closedLowerBound, lt: openUpperBound },
    },
    orderBy: { timestamp: timestampOrder },
  });
  const recordsToReturn = records.map((record) => {
    return {
      ...record,
      numberOfUnits: record.numberOfUnits.toFixed(2),
      timestamp: getIsoYmdString(record.timestamp),
    };
  });
  return getDataActionResponse(recordsToReturn);
};

export const getBeginningBalance = async (
  organizationId: number,
  complianceYear: ModelYear,
): Promise<DataOrErrorActionResponse<SerializedZevUnitBalanceRecord[]>> => {
  const { userIsGov, userOrgId } = await getUserInfo();
  if (!userIsGov && userOrgId !== organizationId) {
    return getErrorActionResponse("Unauthorized!");
  }
  const prevYear = getAdjacentYear("prev", complianceYear);
  const records = await prisma.zevUnitEndingBalance.findMany({
    where: {
      organizationId,
      complianceYear: prevYear,
    },
  });
  const recordsToReturn = records.map((record) => {
    const { finalNumberOfUnits, initialNumberOfUnits, ...rest } = record;
    return {
      ...rest,
      numberOfUnits: finalNumberOfUnits.toFixed(2),
    };
  });
  return getDataActionResponse(recordsToReturn);
};

export const getEndingBalance = async (
  organizationId: number,
  complianceYear: ModelYear,
): Promise<DataOrErrorActionResponse<SerializedZevUnitBalanceRecord[]>> => {
  const { userIsGov, userOrgId } = await getUserInfo();
  if (!userIsGov && userOrgId !== organizationId) {
    return getErrorActionResponse("Unauthorized!");
  }
  const records = await prisma.zevUnitEndingBalance.findMany({
    where: {
      organizationId,
      complianceYear,
    },
  });
  const recordsToReturn = records.map((record) => {
    const { finalNumberOfUnits, initialNumberOfUnits, ...rest } = record;
    return {
      ...rest,
      numberOfUnits: initialNumberOfUnits.toFixed(2),
    };
  });
  return getDataActionResponse(recordsToReturn);
};

export const getReportableBalanceABUByCy = async (
  complianceYear: ModelYear,
  orgId?: number,
) => {
  const { userIsGov, userOrgId } = await getUserInfo();
  let orgIdToUse;
  if (userIsGov) {
    orgIdToUse = orgId;
  } else {
    orgIdToUse = userOrgId;
  }
  if (!orgIdToUse) {
    throw new Error("Unexpected Error!");
  }
  const endingBalances = await prisma.zevUnitEndingBalance.findMany({
    where: {
      organizationId: orgIdToUse,
    },
    select: {
      complianceYear: true,
    },
    orderBy: [{ complianceYear: "desc" }],
  });
  let mostRecentEndingBalanceBeforeCy;
  for (const balance of endingBalances) {
    if (balance.complianceYear < complianceYear) {
      mostRecentEndingBalanceBeforeCy = balance.complianceYear;
      break;
    }
  }
  const { openUpperBound: ltDate } = getCompliancePeriod(complianceYear);
  if (mostRecentEndingBalanceBeforeCy) {
    const { openUpperBound: gteDate } = getCompliancePeriod(
      mostRecentEndingBalanceBeforeCy,
    );
    const endingBalances = await getEndingBalances(
      orgIdToUse,
      mostRecentEndingBalanceBeforeCy,
    );
    const transactions = await prisma.zevUnitTransaction.findMany({
      where: {
        organizationId: orgIdToUse,
        timestamp: {
          gte: gteDate,
          lt: ltDate,
        },
      },
    });
    return getSummedBalances(getBalance(endingBalances, transactions));
  }
  const transactions = await prisma.zevUnitTransaction.findMany({
    where: {
      organizationId: orgIdToUse,
      timestamp: {
        lt: ltDate,
      },
    },
  });
  return getSummedBalances(getBalance([], transactions));
};

export const getComplianceBounds = async (
  modelYear: ModelYear,
): Promise<DataActionResponse<[string, string]>> => {
  const { closedLowerBound: startDate } = getCompliancePeriod(modelYear);
  const endDate = getComplianceDate(modelYear);
  return getDataActionResponse([
    getIsoYmdString(startDate),
    getIsoYmdString(endDate),
  ]);
};
