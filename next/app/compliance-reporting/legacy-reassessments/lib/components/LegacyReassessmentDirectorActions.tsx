"use client";

import {
  issueReassessment,
  returnReassessment,
} from "@/app/compliance-reporting/lib/model-year-reports/actions";
import { CommentBox } from "@/app/lib/components/CommentBox";
import { Modal, ModalType } from "@/app/lib/components/Modal";
import { Routes } from "@/app/lib/constants";
import { getNormalizedComment } from "@/app/lib/utils/comment";
import { useRouter } from "next/navigation";
import { JSX, useCallback, useState } from "react";
import { LegacyReassessmentStatements } from "./LegacyReassessmentStatements";
import { Button } from "@/app/lib/components";
import { ReassessmentStatus } from "@/prisma/generated/enums";

export const LegacyReassessmentDirectorActions = (props: {
  reassessmentId: number;
  status: ReassessmentStatus;
  statements: string[];
}) => {
  const router = useRouter();
  const [comment, setComment] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [modal, setModal] = useState<JSX.Element | null>(null);
  const [checkboxes, setCheckboxes] = useState<boolean[]>(
    props.statements.map(() => true),
  );

  const handleReturn = useCallback(async () => {
    setError("");
    const response = await returnReassessment(
      props.reassessmentId,
      getNormalizedComment(comment),
    );
    if (response.responseType === "error") {
      setError(response.message);
    } else {
      router.push(Routes.LegacyReassessments);
    }
    setModal(null);
  }, [props.reassessmentId, comment]);

  const handleIssue = useCallback(async () => {
    setError("");
    const response = await issueReassessment(
      props.reassessmentId,
      getNormalizedComment(comment),
    );
    if (response.responseType === "error") {
      setError(response.message);
    } else {
      router.refresh();
    }
    setModal(null);
  }, [props.reassessmentId, comment]);

  const showModal = useCallback(
    (type: "return" | "issue") => {
      let modalType: ModalType | undefined;
      let action: (() => Promise<void>) | undefined;
      if (type === "return") {
        modalType = "error";
        action = handleReturn;
      } else if (type === "issue") {
        modalType = "confirmation";
        action = handleIssue;
      }
      if (modalType && action) {
        setModal(
          <Modal
            showModal={true}
            modalType={modalType}
            handleSubmit={action}
            handleCancel={() => setModal(null)}
          />,
        );
      }
    },
    [handleReturn, handleIssue],
  );

  return (
    <div className="flex flex-col gap-4">
      {props.status === ReassessmentStatus.SUBMITTED_TO_DIRECTOR && (
        <CommentBox
          comment={comment}
          setComment={setComment}
          warningSubSentence="issue the reassessment"
        />
      )}
      <LegacyReassessmentStatements
        statements={props.statements}
        checkboxes={{
          disabled: true,
          checked: checkboxes,
          setChecked: setCheckboxes,
        }}
      />
      {error && <span className="text-red-600">{error}</span>}
      {props.status === ReassessmentStatus.SUBMITTED_TO_DIRECTOR && (
        <div className="flex flex-row items-center justify-between">
          <Button onClick={() => showModal("return")} variant="secondary">
            Return To Analyst
          </Button>
          <Button onClick={() => showModal("issue")} variant="primary">
            Issue Reassessment
          </Button>
        </div>
      )}
      {modal}
    </div>
  );
};
