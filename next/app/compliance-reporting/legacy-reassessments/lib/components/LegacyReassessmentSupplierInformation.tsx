import { getModelYearEnumsToStringsMap } from "@/app/lib/utils/enumMaps";
import { ModelYear } from "@/prisma/generated/enums";

export const LegacyReassessmentSupplierInformation = (props: {
  supplierName: string;
  modelYear: ModelYear;
  classification: string;
}) => {
  const modelYearsMap = getModelYearEnumsToStringsMap();
  return (
    <div className="flex flex-col border border-dividerMedium rounded">
      <div className="px-5 py-4 text-xl font-bold bg-disabledBG">
        Supplier Information
      </div>
      <div className="p-5 grid grid-cols-2 gap-y-3">
        <div className="font-bold">Supplier:</div>
        <div>{props.supplierName}</div>
        <hr className="col-span-2 border-disabledBG"></hr>
        <div className="font-bold">Model Year:</div>
        <div>{modelYearsMap[props.modelYear]}</div>
        <hr className="col-span-2 border-disabledBG"></hr>
        <div className="font-bold">Classification:</div>
        <div>{props.classification}</div>
      </div>
    </div>
  );
};
