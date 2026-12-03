"use client";

import { Button, StatusBanner } from "@/app/lib/components";
import { CommentBox } from "@/app/lib/components/CommentBox";
import { useRouter } from "next/navigation";
import { JSX, useCallback, useEffect, useState } from "react";
import { LegacyReassessmentStatements } from "./LegacyReassessmentStatements";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPaperPlane, faTrash } from "@fortawesome/free-solid-svg-icons";
import { Routes } from "@/app/lib/constants";
import {
  deleteReassessment,
  submitReassessment,
} from "@/app/compliance-reporting/lib/model-year-reports/actions";
import { getNormalizedComment } from "@/app/lib/utils/comment";
import { Modal, ModalType } from "@/app/lib/components/Modal";
import { ReassessmentStatus } from "@/prisma/generated/enums";

export const LegacyReassessmentAnalystActions = (props: {
  reassessmentId: number;
  status: ReassessmentStatus;
  statements: string[];
}) => {
  const router = useRouter();
  const [comment, setComment] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [modal, setModal] = useState<JSX.Element | null>(null);
  const [checkboxes, setCheckboxes] = useState<boolean[]>([]);

  useEffect(() => {
    if (
      props.status === ReassessmentStatus.DRAFT ||
      props.status === ReassessmentStatus.RETURNED_TO_ANALYST
    ) {
      setCheckboxes(props.statements.map(() => false));
    } else if (
      props.status === ReassessmentStatus.SUBMITTED_TO_DIRECTOR ||
      props.status === ReassessmentStatus.ISSUED
    ) {
      setCheckboxes(props.statements.map(() => true));
    }
  }, [props.status, props.statements]);

  const handleGoToEdit = useCallback(() => {
    router.push(`${Routes.LegacyReassessments}/${props.reassessmentId}/edit`);
  }, [props.reassessmentId]);

  const handleSubmit = useCallback(async () => {
    setError("");
    try {
      const response = await submitReassessment(
        props.reassessmentId,
        getNormalizedComment(comment),
      );
      if (response.responseType === "error") {
        throw new Error(response.message);
      }
      router.refresh();
    } catch (e) {
      if (e instanceof Error) {
        setError(e.message);
      }
    }
    setModal(null);
  }, [props.reassessmentId, comment]);

  const handleDelete = useCallback(async () => {
    setError("");
    try {
      const response = await deleteReassessment(props.reassessmentId);
      if (response.responseType === "error") {
        throw new Error(response.message);
      }
      router.push(Routes.LegacyReassessments);
    } catch (e) {
      if (e instanceof Error) {
        setError(e.message);
      }
    }
    setModal(null);
  }, [props.reassessmentId]);

  const showModal = useCallback(
    (type: "submit" | "delete") => {
      let modalType: ModalType | undefined;
      let action: (() => Promise<void>) | undefined;
      if (type === "submit") {
        modalType = "confirmation";
        action = handleSubmit;
      } else if (type === "delete") {
        modalType = "error";
        action = handleDelete;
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
    [handleSubmit, handleDelete],
  );

  return (
    <div className="flex flex-col gap-4">
      {(props.status === ReassessmentStatus.DRAFT ||
        props.status === ReassessmentStatus.RETURNED_TO_ANALYST) && (
        <CommentBox comment={comment} setComment={setComment} />
      )}
      <div className="flex flex-col border border-dividerMedium rounded">
        <div className="flex flex-col gap-2 p-5 bg-disabledBG">
          <h2 className="text-bold text-xl">Confirmation before Submission</h2>
          <StatusBanner
            variant="warning"
            title="Before submitting, please review the statements below and confirm that they are true."
            primaryText={null}
          />
        </div>
        <hr className="border-dividerMedium"></hr>
        <div className="p-5">
          <LegacyReassessmentStatements
            statements={props.statements}
            checkboxes={{
              disabled:
                props.status === ReassessmentStatus.SUBMITTED_TO_DIRECTOR ||
                props.status === ReassessmentStatus.ISSUED,
              checked: checkboxes,
              setChecked: setCheckboxes,
            }}
          />
        </div>
      </div>
      {error && <span className="text-red-600">{error}</span>}
      {(props.status === ReassessmentStatus.DRAFT ||
        props.status === ReassessmentStatus.RETURNED_TO_ANALYST) && (
        <div className="flex flex-row items-center justify-between">
          <div className="flex flex-row gap-3 items-center">
            <Button
              onClick={() => showModal("delete")}
              variant="danger"
              icon={<FontAwesomeIcon icon={faTrash} />}
              iconPosition="right"
            >
              Delete
            </Button>
            <Button onClick={handleGoToEdit} variant="secondary">
              Edit
            </Button>
          </div>
          <Button
            onClick={() => showModal("submit")}
            variant="primary"
            icon={<FontAwesomeIcon icon={faPaperPlane} />}
            iconPosition="right"
            disabled={checkboxes.includes(false)}
          >
            Submit To Director
          </Button>
        </div>
      )}
      {modal}
    </div>
  );
};
