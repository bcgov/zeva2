import Excel from "exceljs";
import { getUserInfo } from "@/auth";
import { getLegacyReassessment } from "../lib/services";
import { LegacyReassessment } from "../lib/components/LegacyReassessment";
import { Breadcrumbs } from "@/app/lib/components";
import { SecondaryNavbar } from "@/app/lib/components/SecondaryNavbar";
import { Routes } from "@/app/lib/constants";
import { getObjectAsBuffer } from "@/app/lib/services/s3";
import { parseAssessment } from "../../lib/model-year-reports/utils";
import { LegacyReassessmentStatusBanner } from "../lib/components/LegacyReassessmentStatusBanner";
import { LegacyReassessmentAnalystActions } from "../lib/components/LegacyReassessmentAnalystActions";
import { Role } from "@/prisma/generated/enums";
import { LegacyReassessmentDirectorActions } from "../lib/components/LegacyReassessmentDirectorActions";
import { LegacyReassessmentStatements } from "../lib/components/LegacyReassessmentStatements";

const Page = async (props: { params: Promise<{ id: string }> }) => {
  const { userIsGov, userOrgId, userRoles } = await getUserInfo();
  const args = await props.params;
  const reassessmentId = Number.parseInt(args.id, 10);
  const reassessment = await getLegacyReassessment(
    reassessmentId,
    userIsGov,
    userOrgId,
    userRoles,
  );
  if (!reassessment) {
    return null;
  }
  const assmntBuf = await getObjectAsBuffer(reassessment.objectName);
  const assmntWorkbook = new Excel.Workbook();
  await assmntWorkbook.xlsx.load(assmntBuf);
  const parsedAssessment = parseAssessment(assmntWorkbook);
  let bottomComponent;
  if (userIsGov) {
    if (userRoles.includes(Role.ZEVA_IDIR_USER)) {
      bottomComponent = (
        <LegacyReassessmentAnalystActions
          reassessmentId={reassessmentId}
          status={reassessment.status}
          statements={parsedAssessment.statements}
        />
      );
    } else if (userRoles.includes(Role.DIRECTOR)) {
      bottomComponent = (
        <LegacyReassessmentDirectorActions
          reassessmentId={reassessmentId}
          status={reassessment.status}
          statements={parsedAssessment.statements}
        />
      );
    }
  } else {
    bottomComponent = (
      <LegacyReassessmentStatements statements={parsedAssessment.statements} />
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <Breadcrumbs
        items={[
          { label: "Legacy Reassessments", href: Routes.LegacyReassessments },
          { label: `Legacy Reassessment ID ${reassessmentId}` },
        ]}
      />
      <SecondaryNavbar
        items={[
          {
            label: "Details",
            route: `${Routes.LegacyReassessments}/${reassessmentId}`,
          },
          {
            label: `Audit History`,
            route: `${Routes.LegacyReassessments}/${reassessmentId}/audit-history`,
          },
        ]}
        activeIndex={0}
      />
      <h1 className="p-5 rounded-t bg-whisperGray text-2xl font-bold">
        Legacy Reassessment ID {reassessmentId}
      </h1>
      <LegacyReassessmentStatusBanner status={reassessment.status} />
      <LegacyReassessment
        supplierName={reassessment.organization.name}
        modelYear={reassessment.modelYear}
        assessment={parsedAssessment}
      />
      {bottomComponent}
    </div>
  );
};

export default Page;
