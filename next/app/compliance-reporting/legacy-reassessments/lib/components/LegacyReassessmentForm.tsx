"use client";

import axios from "axios";
import { ModelYear, VehicleClass, ZevClass } from "@/prisma/generated/enums";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useTransition } from "react";
import { createLegacyReassessment, saveLegacyReassessment } from "../actions";
import { NvValuesSubmission } from "@/app/compliance-reporting/lib/model-year-reports/components/NvValuesSubmission";
import { Button } from "@/app/lib/components";
import { Dropdown } from "@/app/lib/components/inputs";
import {
  generateAssessment,
  getAdjustmentsPayload,
  getNvValuesFromZevAndIceCounts,
  getWorkbook,
} from "@/app/compliance-reporting/lib/model-year-reports/utilsClient";
import {
  Adjustment,
  Adjustments,
} from "@/app/compliance-reporting/lib/model-year-reports/components/Adjustments";
import { Routes } from "@/app/lib/constants";
import { Workbook } from "exceljs";
import {
  getZevAndIceCounts,
  getZevClassOrder,
  parseAssessment,
} from "@/app/compliance-reporting/lib/model-year-reports/utils";
import { isModelYear } from "@/app/lib/utils/typeGuards";
import {
  legacyModelYearsMap,
  ZevAndIceCounts,
} from "@/app/compliance-reporting/lib/model-year-reports/constants";
import { ZevClassOrder } from "@/app/compliance-reporting/lib/model-year-reports/components/ZevClassOrder";
import { getFiles } from "@/app/lib/utils/download";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFileArrowUp } from "@fortawesome/free-solid-svg-icons";
import {
  getAssessmentData,
  getAssessmentTemplateUrl,
  getReassessmentPutData,
} from "@/app/compliance-reporting/lib/model-year-reports/actions";
import { BackButton } from "@/app/lib/components/BackButton";

type NewProps = {
  type: "new";
  orgsMap: Partial<Record<number, string>>;
};

type SavedProps = {
  type: "saved";
  reassessmentId: number;
  orgsMap: Partial<Record<number, string>>;
  orgId: number;
  modelYear: ModelYear;
  url: string;
};

export const LegacyReassessmentForm = (props: NewProps | SavedProps) => {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string>("");
  const [orgsMap, setOrgsMap] = useState<Partial<Record<number, string>>>();
  const [orgId, setOrgId] = useState<number>();
  const [modelYear, setModelYear] = useState<ModelYear>();
  const [reassessmentId, setReassessmentId] = useState<number>();
  const [zevAndIceCounts, setZevAndIceCounts] = useState<ZevAndIceCounts>({});
  const [zevClassOrder, setZevClassOrder] = useState<ZevClass[]>([
    ZevClass.UNSPECIFIED,
    ZevClass.B,
    ZevClass.A,
    ZevClass.C,
  ]);
  const [adjustments, setAdjustments] = useState<Adjustment[]>([]);

  useEffect(() => {
    setOrgsMap(props.orgsMap);
    if (props.type === "saved") {
      setReassessmentId(props.reassessmentId);
      setOrgId(props.orgId);
      setModelYear(props.modelYear);
    }
  }, [props.type]);

  useEffect(() => {
    if (props.type === "saved") {
      const loadAssessment = async () => {
        const files = await getFiles([{ fileName: "_", url: props.url }]);
        if (files.length === 1) {
          const assmnt = files[0];
          const assmntWorkbook = await getWorkbook(assmnt.data);
          const parsedAssmnt = parseAssessment(assmntWorkbook);
          setZevAndIceCounts(getZevAndIceCounts(parsedAssmnt.zevAndIceCounts));
          setZevClassOrder(
            getZevClassOrder(parsedAssmnt.details.zevClassOrdering),
          );
          setAdjustments(parsedAssmnt.adjustments);
        }
      };
      loadAssessment();
    }
  }, [props.type]);

  const handleZevAndIceCountsChange = useCallback(
    (vc: VehicleClass, type: "zev" | "ice", value: string) => {
      setZevAndIceCounts((prev) => {
        const prevCounts = prev[vc];
        const countsCopy = prevCounts
          ? { ...prevCounts }
          : { zev: "", ice: "" };
        if (type === "zev") {
          countsCopy["zev"] = value;
        } else {
          countsCopy["ice"] = value;
        }
        return { ...prev, [vc]: countsCopy };
      });
    },
    [],
  );

  const generateAssmnt = useCallback(async () => {
    if (!orgId || !modelYear) {
      throw new Error("Supplier and Model Year are required!");
    }
    const nvValues = getNvValuesFromZevAndIceCounts(zevAndIceCounts);
    const adjustmentsPayload = getAdjustmentsPayload(adjustments);
    const [templateUrl, assessmentResponse] = await Promise.all([
      getAssessmentTemplateUrl(),
      getAssessmentData(
        orgId,
        modelYear,
        adjustmentsPayload,
        nvValues,
        zevClassOrder,
      ),
    ]);
    if (assessmentResponse.responseType === "error") {
      throw new Error(assessmentResponse.message);
    }
    const templateResponse = await axios.get(templateUrl, {
      responseType: "arraybuffer",
    });
    const template = templateResponse.data;
    const assessment = await generateAssessment(
      template,
      assessmentResponse.data,
      modelYear,
      zevAndIceCounts,
      zevClassOrder,
      adjustmentsPayload,
    );
    return assessment;
  }, [
    props.type,
    orgId,
    modelYear,
    zevAndIceCounts,
    zevClassOrder,
    adjustments,
  ]);

  const saveAssmnt = useCallback(
    async (assessment: Workbook) => {
      if (!orgId || !modelYear) {
        throw new Error("Invalid supplier or model year!");
      }
      const assessmentBuf = await assessment.xlsx.writeBuffer();
      const { url, objectName } = await getReassessmentPutData();
      await axios.put(url, assessmentBuf, {
        headers: { "if-none-match": "*" },
      });
      let response;
      if (props.type === "new") {
        response = await createLegacyReassessment(orgId, modelYear, objectName);
      } else if (props.type === "saved" && reassessmentId) {
        response = await saveLegacyReassessment(
          reassessmentId,
          orgId,
          modelYear,
          objectName,
        );
      }
      if (response) {
        const responseType = response.responseType;
        if (responseType === "error") {
          throw new Error(response.message);
        } else if (props.type === "new" && responseType === "data") {
          router.push(`${Routes.LegacyReassessments}/${response.data}`);
        } else if (props.type === "saved" && reassessmentId) {
          router.push(`${Routes.LegacyReassessments}/${reassessmentId}`);
        }
      }
    },
    [props.type, orgId, modelYear, reassessmentId],
  );

  const handleGenerateAndSaveAssmnt = useCallback(() => {
    setError("");
    startTransition(async () => {
      try {
        const assmnt = await generateAssmnt();
        await saveAssmnt(assmnt);
      } catch (e) {
        if (e instanceof Error) {
          setError(e.message);
        }
      }
    });
  }, [generateAssmnt, saveAssmnt]);

  const handleOrgSelect = useCallback(
    (selectedOrgId: string) => {
      if (orgsMap) {
        const orgIdNumber = Number.parseInt(selectedOrgId, 10);
        if (orgsMap[orgIdNumber]) {
          setOrgId(orgIdNumber);
        } else {
          setOrgId(undefined);
        }
      }
    },
    [orgsMap],
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col border border-dividerMedium rounded">
        <h2 className="px-5 py-4 font-bold text-xl bg-disabledBG">
          Legacy Reassessment Details
        </h2>
        <div className="w-1/2 p-5 grid grid-cols-2 gap-x-5">
          {orgsMap && (
            <Dropdown
              label="Supplier"
              placeholder="Select an Option"
              options={Object.entries(orgsMap).map(([key, value]) => ({
                value: key,
                label: value ?? "",
              }))}
              value={orgId?.toString()}
              onChange={(value) => {
                handleOrgSelect(value);
              }}
              disabled={isPending}
            />
          )}
          <Dropdown
            label="Model Year"
            placeholder="Select an Option"
            options={Object.entries(legacyModelYearsMap).map(
              ([key, value]) => ({
                value: value as string,
                label: key,
              }),
            )}
            value={modelYear ?? ""}
            onChange={(value) => {
              setModelYear(isModelYear(value) ? value : undefined);
            }}
            disabled={isPending}
          />
        </div>
      </div>
      <Adjustments
        type="assessment"
        adjustments={adjustments}
        setAdjustments={setAdjustments}
        disabled={isPending}
      />
      {orgId && modelYear && (
        <NvValuesSubmission
          modelYear={modelYear}
          zevAndIceCounts={zevAndIceCounts}
          handleZevAndIceCountsChange={handleZevAndIceCountsChange}
          disabled={isPending}
        />
      )}
      {orgId && modelYear && (
        <ZevClassOrder
          modelYear={modelYear}
          zevClassOrder={zevClassOrder}
          setZevClassOrder={setZevClassOrder}
          disabled={isPending}
          balance={{
            orgId,
            complianceYear: modelYear,
          }}
        />
      )}
      <div className="flex flex-row p-2 bg-gray-50 justify-between">
        <BackButton />
        <div className="flex flex-row gap-1 items-center">
          {error && <span className="text-red-600">{error}</span>}
          <Button
            onClick={handleGenerateAndSaveAssmnt}
            variant="primary"
            disabled={isPending}
            icon={<FontAwesomeIcon icon={faFileArrowUp} />}
            iconPosition="right"
          >
            {props.type === "new" && "Generate Legacy Reassessment"}
            {props.type === "saved" && "Regenerate Legacy Reassessment"}
          </Button>
        </div>
      </div>
    </div>
  );
};
