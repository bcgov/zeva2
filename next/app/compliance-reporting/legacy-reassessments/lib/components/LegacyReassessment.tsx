import { ParsedComplianceReductions } from "@/app/compliance-reporting/lib/model-year-reports/components/ParsedComplianceReductions";
import { ParsedZevUnitRecords } from "@/app/compliance-reporting/lib/model-year-reports/components/ParsedZevUnitRecords";
import {
  getZevClassOrder,
  ParsedAssmnt,
} from "@/app/compliance-reporting/lib/model-year-reports/utils";
import { ParsedFinalEndingBalance } from "./ParsedFinalEndingBalance";
import { ZevClassOrder } from "@/app/compliance-reporting/lib/model-year-reports/components/ZevClassOrder";
import { ModelYear } from "@/prisma/generated/enums";
import {
  getAdjacentYear,
  getComplianceDate,
} from "@/app/lib/utils/complianceYear";
import { getIsoYmdString } from "@/app/lib/utils/date";
import { LegacyReassessmentSupplierInformation } from "./LegacyReassessmentSupplierInformation";

export const LegacyReassessment = (props: {
  supplierName: string;
  modelYear: ModelYear;
  assessment: ParsedAssmnt;
}) => {
  const prevCy = getAdjacentYear("prev", props.modelYear);
  const prevCd = getComplianceDate(prevCy);
  const prevCdString = getIsoYmdString(prevCd);
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-x-6">
        <LegacyReassessmentSupplierInformation
          supplierName={props.supplierName}
          modelYear={props.modelYear}
          classification={props.assessment.details.classification}
        />
        <ZevClassOrder
          modelYear={props.modelYear}
          zevClassOrder={getZevClassOrder(
            props.assessment.details.zevClassOrdering,
          )}
          disabled={true}
        />
      </div>
      <ParsedComplianceReductions
        reductions={props.assessment.complianceReductions}
        zevAndIceCounts={props.assessment.zevAndIceCounts}
      />
      <ParsedZevUnitRecords
        caption={`Balance immediately after ${prevCdString}`}
        records={props.assessment.beginningBalance}
      />
      <ParsedZevUnitRecords
        caption="Adjustments"
        records={props.assessment.adjustments}
        hideIfEmpty={true}
      />
      <ParsedZevUnitRecords
        caption="Credit Activity"
        records={props.assessment.credits}
      />
      <ParsedZevUnitRecords
        caption="Debits"
        records={props.assessment.debits}
        hideIfEmpty={true}
      />
      <ParsedZevUnitRecords
        caption="Offsets and Transfers Away"
        records={props.assessment.offsetsAndTransfersAway}
      />
      <ParsedFinalEndingBalance
        caption="Final Ending Balance"
        records={props.assessment.finalEndingBalance}
      />
    </div>
  );
};
