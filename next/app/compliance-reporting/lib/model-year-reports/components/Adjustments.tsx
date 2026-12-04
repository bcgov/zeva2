"use client";

import { Dispatch, JSX, SetStateAction, useCallback, useMemo } from "react";
import { Button } from "@/app/lib/components";
import { Dropdown } from "@/app/lib/components/inputs";
import {
  getBalanceTypeEnumsToStringsMap,
  getModelYearEnumsToStringsMap,
  getStringsToBalanceTypeEnumsMap,
  getStringsToModelYearsEnumsMap,
  getStringsToZevClassEnumsMap,
  getVehicleClassEnumsToStringsMap,
  getZevClassEnumsToStringsMap,
} from "@/app/lib/utils/enumMaps";
import {
  ModelYear,
  TransactionType,
  VehicleClass,
  ZevClass,
} from "@/prisma/generated/enums";
import { ZevUnitRecord } from "@/lib/utils/zevUnit";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPlus, faTrash } from "@fortawesome/free-solid-svg-icons";

export type Adjustment = Record<keyof ZevUnitRecord, string>;

export const Adjustments = (props: {
  type: "myr" | "assessment";
  adjustments: Adjustment[];
  setAdjustments: Dispatch<SetStateAction<Adjustment[]>>;
  disabled: boolean;
}) => {
  const balanceTypesMaps = useMemo(() => {
    return {
      enumsToStrings: getBalanceTypeEnumsToStringsMap(),
      stringsToEnums: getStringsToBalanceTypeEnumsMap(),
    };
  }, []);

  const vehicleClassMap = useMemo(() => {
    return getVehicleClassEnumsToStringsMap();
  }, []);

  const zevClassesMaps = useMemo(() => {
    return {
      enumsToStrings: getZevClassEnumsToStringsMap(),
      stringsToEnums: getStringsToZevClassEnumsMap(),
    };
  }, []);

  const modelYearsMaps = useMemo(() => {
    return {
      enumsToStrings: getModelYearEnumsToStringsMap(),
      stringsToEnums: getStringsToModelYearsEnumsMap(),
    };
  }, []);

  const headerClasses = useMemo(() => {
    return "px-4 py-3 border-b border-dividerMedium font-bold text-sm";
  }, []);

  const addAdjustment = useCallback(() => {
    const type = balanceTypesMaps.enumsToStrings[TransactionType.CREDIT];
    const vehicleClass = vehicleClassMap[VehicleClass.REPORTABLE];
    const zevClass = zevClassesMaps.enumsToStrings[ZevClass.A];
    const modelYear = modelYearsMaps.enumsToStrings[ModelYear.MY_2019];
    if (type && vehicleClass && zevClass && modelYear) {
      props.setAdjustments((prev) => {
        return [
          ...prev,
          {
            type,
            vehicleClass,
            zevClass,
            modelYear,
            numberOfUnits: "0",
          },
        ];
      });
    }
  }, [balanceTypesMaps, vehicleClassMap, zevClassesMaps, modelYearsMaps]);

  const removeAdjustment = useCallback((index: number) => {
    props.setAdjustments((prev) => {
      return prev.filter((_adjustment, adjIndex) => adjIndex !== index);
    });
  }, []);

  const handleAdjustmentChange = useCallback(
    (index: number, key: string, value: string) => {
      props.setAdjustments((prev) => {
        return prev.map((adjustment, adjIndex) => {
          if (adjIndex === index) {
            return { ...adjustment, [key]: value };
          }
          return adjustment;
        });
      });
    },
    [],
  );

  const entries = useMemo(() => {
    const result: JSX.Element[] = [];
    const cellClasses = "px-4 py-3 text-sm";
    for (const [index, adjustment] of props.adjustments.entries()) {
      const borderClasses =
        index === props.adjustments.length - 1
          ? ""
          : "border-b border-dividerMedium";
      const backgroundClasses = "bg-infoBG";
      result.push(
        <div
          key={`${index}-zc`}
          className={`${cellClasses} ${borderClasses} ${backgroundClasses}`}
        >
          <Dropdown
            options={Object.keys(zevClassesMaps.stringsToEnums).map((zc) => ({
              value: zc,
              label: zc,
            }))}
            value={adjustment.zevClass}
            onChange={(value) =>
              handleAdjustmentChange(index, "zevClass", value)
            }
            disabled={props.disabled}
          />
        </div>,
        <div
          key={`${index}-my`}
          className={`${cellClasses} ${borderClasses} ${backgroundClasses}`}
        >
          <Dropdown
            options={Object.entries(modelYearsMaps.stringsToEnums)
              .filter(
                ([_key, value]) =>
                  value &&
                  value >= ModelYear.MY_2019 &&
                  value <= ModelYear.MY_2035,
              )
              .map(([key]) => ({
                value: key,
                label: key,
              }))}
            value={adjustment.modelYear}
            onChange={(value) =>
              handleAdjustmentChange(index, "modelYear", value)
            }
            disabled={props.disabled}
          />
        </div>,
        <div
          key={`${index}-nou`}
          className={`${cellClasses} ${borderClasses} ${backgroundClasses}`}
        >
          <input
            type="text"
            id="numberOfUnits"
            value={adjustment.numberOfUnits}
            onChange={(e) =>
              handleAdjustmentChange(index, "numberOfUnits", e.target.value)
            }
            disabled={props.disabled}
          />
        </div>,
        <div
          key={`${index}-delete`}
          className={`${cellClasses} ${borderClasses} ${backgroundClasses}`}
        >
          {props.disabled ? (
            <FontAwesomeIcon icon={faTrash} className="text-gray-500" />
          ) : (
            <FontAwesomeIcon
              icon={faTrash}
              className="text-primaryRed cursor-pointer"
              onClick={() => removeAdjustment(index)}
            />
          )}
        </div>,
      );
    }
    return result;
  }, [
    props.adjustments,
    props.disabled,
    handleAdjustmentChange,
    zevClassesMaps,
    modelYearsMaps,
  ]);

  return (
    <div className="flex flex-col border border-dividerMedium rounded">
      <h2 className="px-5 py-4 font-bold text-xl bg-disabledBG">Adjustments</h2>
      <div className="flex flex-col gap-5 p-5">
        {entries.length === 0 ? (
          <div className="flex flex-row justify-start">
            <Button
              variant="secondary"
              icon={<FontAwesomeIcon icon={faPlus} />}
              onClick={addAdjustment}
              disabled={props.disabled}
            >
              Add a Line
            </Button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-4 border border-dividerMedium rounded">
              <div className={headerClasses}>ZEV Class</div>
              <div className={headerClasses}>Model Year</div>
              <div className={headerClasses}>Number of Units</div>
              <div className={headerClasses}>Delete</div>
              {entries}
            </div>
            <div className="flex flex-row justify-start">
              <Button
                variant="secondary"
                icon={<FontAwesomeIcon icon={faPlus} />}
                onClick={addAdjustment}
                disabled={props.disabled}
              >
                Add a Line
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
