"use client";

import { Dispatch, SetStateAction, useCallback } from "react";

export const LegacyReassessmentStatements = (props: {
  statements: string[];
  checkboxes?: {
    disabled: boolean;
    checked: boolean[];
    setChecked: Dispatch<SetStateAction<boolean[]>>;
  };
}) => {
  const handleCheckboxClick = useCallback(
    (index: number) => {
      if (props.checkboxes) {
        props.checkboxes.setChecked((prev) => {
          const prevCopy = [...prev];
          prevCopy[index] = !prevCopy[index];
          return prevCopy;
        });
      }
    },
    [props.checkboxes],
  );

  if (
    props.checkboxes &&
    props.statements.length !== props.checkboxes.checked.length
  ) {
    return null;
  }
  return (
    <div className="flex flex-col gap-5">
      {props.statements.map((statement, index) => {
        if (props.checkboxes) {
          return (
            <span
              key={index}
              className="flex flex-row items-center gap-3 px-4 py-3 font-bold border border-dividerMedium rounded"
            >
              <input
                type="checkbox"
                checked={props.checkboxes.checked[index]}
                onChange={() => handleCheckboxClick(index)}
                disabled={props.checkboxes.disabled}
              />
              {statement}
            </span>
          );
        }
        return (
          <span
            key={index}
            className="px-4 py-3 font-bold border border-dividerMedium rounded"
          >
            {statement}
          </span>
        );
      })}
    </div>
  );
};
