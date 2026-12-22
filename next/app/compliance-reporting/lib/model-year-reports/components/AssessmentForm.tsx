"use client";

import axios from "axios";
import { ModelYear, VehicleClass, ZevClass } from "@/prisma/generated/enums";
import { useRouter } from "next/navigation";
import {
  JSX,
  useCallback,
  useEffect,
  useMemo,
  useState,
  useTransition,
} from "react";
import {
  createOrSaveAssessment,
  createOrSaveSupplementaryReassessment,
  createReassessment,
  getAssessmentData,
  getAssessmentPutData,
  getAssessmentTemplateUrl,
  getReassessmentPutData,
  getSupplementaryReassessmentPutData,
  saveReassessment,
} from "../actions";
import { NvValuesSubmission } from "./NvValuesSubmission";
import { Button } from "@/app/lib/components";
import {
  generateAssessment,
  getAdjustmentsPayload,
  getNvValuesFromZevAndIceCounts,
  getWorkbook,
} from "../utilsClient";
import { Adjustment, Adjustments } from "./Adjustments";
import { Routes } from "@/app/lib/constants";
import { Workbook } from "exceljs";
import {
  getZevAndIceCounts,
  getZevClassOrder,
  parseAssessment,
  parseMyr,
} from "../utils";
import { ZevAndIceCounts } from "../constants";
import { ZevClassOrder } from "./ZevClassOrder";
import { getFiles } from "@/app/lib/utils/download";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFileArrowUp } from "@fortawesome/free-solid-svg-icons";

type NewAssessmentProps = {
  type: "newAssessment";
  orgName: string;
  modelYear: ModelYear;
  orgId: number;
  myrId: number;
  url: string;
};

type SavedAssessmentProps = {
  type: "savedAssessment";
  orgName: string;
  modelYear: ModelYear;
  orgId: number;
  myrId: number;
  url: string;
};

type NonLegacyNewReassessmentProps = {
  type: "nonLegacyNewReassessment";
  orgName: string;
  modelYear: ModelYear;
  orgId: number;
  myrId: number;
};

type NonLegacySavedReassessmentProps = {
  type: "nonLegacySavedReassessment";
  reassessmentId: number;
  orgName: string;
  modelYear: ModelYear;
  orgId: number;
  myrId: number;
  url: string;
};

type LegacyNewSuppReassessmentProps = {
  type: "legacyNewSuppReassessment";
  suppId: number;
  orgName: string;
  modelYear: ModelYear;
  orgId: number;
  url: string;
};

type NonLegacyNewSuppReassessmentProps = {
  type: "nonLegacyNewSuppReassessment";
  suppId: number;
  orgName: string;
  modelYear: ModelYear;
  orgId: number;
  myrId: number;
  url: string;
};

type LegacySavedSuppReassessmentProps = {
  type: "legacySavedSuppReassessment";
  suppId: number;
  orgName: string;
  modelYear: ModelYear;
  orgId: number;
  url: string;
};

type NonLegacySavedSuppReassessmentProps = {
  type: "nonLegacySavedSuppReassessment";
  suppId: number;
  orgName: string;
  modelYear: ModelYear;
  orgId: number;
  myrId: number;
  url: string;
};

export const AssessmentForm = (
  props:
    | NewAssessmentProps
    | SavedAssessmentProps
    | NonLegacyNewReassessmentProps
    | NonLegacySavedReassessmentProps
    | LegacyNewSuppReassessmentProps
    | NonLegacyNewSuppReassessmentProps
    | LegacySavedSuppReassessmentProps
    | NonLegacySavedSuppReassessmentProps,
) => {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string>("");
  const [orgId, setOrgId] = useState<number>();
  const [modelYear, setModelYear] = useState<ModelYear>();
  const [myrId, setMyrId] = useState<number>();
  const [orgName, setOrgName] = useState<string>();
  const [reassessmentId, setReassessmentId] = useState<number>();
  const [suppId, setSuppId] = useState<number>();
  const [zevAndIceCounts, setZevAndIceCounts] = useState<ZevAndIceCounts>({});
  const [zevClassOrder, setZevClassOrder] = useState<ZevClass[]>([
    ZevClass.UNSPECIFIED,
    ZevClass.B,
    ZevClass.A,
    ZevClass.C,
  ]);
  const [adjustments, setAdjustments] = useState<Adjustment[]>([]);

  useEffect(() => {
    switch (props.type) {
      case "newAssessment":
      case "savedAssessment":
      case "nonLegacyNewReassessment":
        setOrgName(props.orgName);
        setModelYear(props.modelYear);
        setOrgId(props.orgId);
        setMyrId(props.myrId);
        break;
      case "nonLegacySavedReassessment":
        setReassessmentId(props.reassessmentId);
        setOrgName(props.orgName);
        setModelYear(props.modelYear);
        setOrgId(props.orgId);
        setMyrId(props.myrId);
        break;
      case "legacyNewSuppReassessment":
      case "legacySavedSuppReassessment":
        setSuppId(props.suppId);
        setOrgName(props.orgName);
        setModelYear(props.modelYear);
        setOrgId(props.orgId);
        break;
      case "nonLegacyNewSuppReassessment":
      case "nonLegacySavedSuppReassessment":
        setSuppId(props.suppId);
        setOrgName(props.orgName);
        setModelYear(props.modelYear);
        setOrgId(props.orgId);
        setMyrId(props.myrId);
        break;
    }
  }, []);

  useEffect(() => {
    if (
      props.type === "newAssessment" ||
      props.type === "legacyNewSuppReassessment" ||
      props.type === "nonLegacyNewSuppReassessment"
    ) {
      const loadMyr = async () => {
        const files = await getFiles([{ fileName: "_", url: props.url }]);
        if (files.length === 1) {
          const myr = files[0];
          const myrWorkbook = await getWorkbook(myr.data);
          const parsedMyr = parseMyr(myrWorkbook);
          setZevAndIceCounts(getZevAndIceCounts(parsedMyr.zevAndIceCounts));
          setZevClassOrder(
            getZevClassOrder(parsedMyr.supplierDetails.zevClassOrdering),
          );
        }
      };
      loadMyr();
    } else if (
      props.type === "savedAssessment" ||
      props.type === "nonLegacySavedReassessment" ||
      props.type === "legacySavedSuppReassessment" ||
      props.type === "nonLegacySavedSuppReassessment"
    ) {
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
  }, []);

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
      let response;
      switch (props.type) {
        case "newAssessment":
        case "savedAssessment":
          if (myrId) {
            const { url, objectName } = await getAssessmentPutData();
            await axios.put(url, assessmentBuf, {
              headers: { "if-none-match": "*" },
            });
            response = await createOrSaveAssessment(myrId, objectName);
          }
          break;
        case "nonLegacyNewReassessment":
          const { url, objectName } = await getReassessmentPutData();
          await axios.put(url, assessmentBuf, {
            headers: { "if-none-match": "*" },
          });
          response = await createReassessment(orgId, modelYear, objectName);
          break;
        case "nonLegacySavedReassessment":
          if (reassessmentId) {
            const { url, objectName } = await getReassessmentPutData();
            await axios.put(url, assessmentBuf, {
              headers: { "if-none-match": "*" },
            });
            response = await saveReassessment(reassessmentId, objectName);
          }
          break;
        case "legacyNewSuppReassessment":
        case "nonLegacyNewSuppReassessment":
        case "legacySavedSuppReassessment":
        case "nonLegacySavedSuppReassessment":
          if (suppId) {
            const { url, objectName } =
              await getSupplementaryReassessmentPutData();
            await axios.put(url, assessmentBuf, {
              headers: { "if-none-match": "*" },
            });
            response = await createOrSaveSupplementaryReassessment(
              suppId,
              objectName,
            );
          }
          break;
      }
      if (response) {
        const responseType = response.responseType;
        if (responseType === "error") {
          throw new Error(response.message);
        } else {
          switch (props.type) {
            case "newAssessment":
            case "savedAssessment":
              if (myrId) {
                router.push(`${Routes.ModelYearReports}/${myrId}/assessment`);
              }
              break;
            case "nonLegacyNewReassessment":
              if (myrId && responseType === "data") {
                router.push(
                  `${Routes.ModelYearReports}/${myrId}/reassessment/${response.data}`,
                );
              }
              break;
            case "nonLegacySavedReassessment":
              if (myrId && reassessmentId) {
                router.push(
                  `${Routes.ModelYearReports}/${myrId}/reassessment/${reassessmentId}`,
                );
              }
              break;
            case "legacyNewSuppReassessment":
            case "legacySavedSuppReassessment":
              if (suppId) {
                router.push(`${Routes.LegacySupplementary}/${suppId}`);
              }
              break;
            case "nonLegacyNewSuppReassessment":
            case "nonLegacySavedSuppReassessment":
              if (myrId && suppId) {
                router.push(
                  `${Routes.ModelYearReports}/${myrId}/supplementary/${suppId}`,
                );
              }
              break;
          }
        }
      }
    },
    [props.type, orgId, modelYear, myrId, reassessmentId, suppId],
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

  const orgsComponent: JSX.Element | null = useMemo(() => {
    if (orgName) {
      return (
        <div className="flex items-center py-2 my-2">
          <label className="w-72" htmlFor="org">
            Supplier
          </label>
          <input
            disabled={true}
            name="org"
            type="text"
            value={orgName}
            className="border p-2 w-full"
          />
        </div>
      );
    }
    return null;
  }, [props.type, orgName, orgId, isPending]);

  return (
    <div className="flex flex-col gap-2">
      {orgsComponent}
      {modelYear && (
        <NvValuesSubmission
          modelYear={modelYear}
          zevAndIceCounts={zevAndIceCounts}
          handleZevAndIceCountsChange={handleZevAndIceCountsChange}
          disabled={isPending}
        />
      )}
      {modelYear && (
        <ZevClassOrder
          modelYear={modelYear}
          zevClassOrder={zevClassOrder}
          setZevClassOrder={setZevClassOrder}
          disabled={isPending || props.type === "newAssessment"}
        />
      )}
      <Adjustments
        type="assessment"
        adjustments={adjustments}
        setAdjustments={setAdjustments}
        disabled={isPending}
      />
      <div className="flex flex-row p-2 bg-gray-50 justify-between">
        <span></span>
        <div className="flex flex-row gap-1 items-center">
          {error && <span className="text-red-600">{error}</span>}
          <Button
            onClick={handleGenerateAndSaveAssmnt}
            variant="primary"
            disabled={isPending}
            icon={<FontAwesomeIcon icon={faFileArrowUp} />}
            iconPosition="right"
          >
            {(props.type === "legacyNewSuppReassessment" ||
              props.type === "nonLegacyNewReassessment" ||
              props.type === "nonLegacyNewSuppReassessment") &&
              "Generate Reassessment"}
            {(props.type === "legacySavedSuppReassessment" ||
              props.type === "nonLegacySavedReassessment" ||
              props.type === "nonLegacySavedSuppReassessment") &&
              "Regenerate Reassessment"}
            {props.type === "newAssessment" && "Generate Assessment"}
            {props.type === "savedAssessment" && "Regenerate Assessment"}
          </Button>
        </div>
      </div>
    </div>
  );
};
