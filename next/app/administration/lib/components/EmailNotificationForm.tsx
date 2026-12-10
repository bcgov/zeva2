"use client";

import { JSX, useCallback, useMemo, useState } from "react";
import { Notification, Role } from "@/prisma/generated/enums";
import { getNotificationOptions, getRequiredNotifications } from "../utils";
import { useRouter } from "next/navigation";
import { notificationCards } from "../constants";
import { saveEmailSubscriptions } from "../actions";
import { Button } from "@/app/lib/components";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Modal, ModalType } from "@/app/lib/components/Modal";
import { BackButton } from "@/app/lib/components/BackButton";
import { faFloppyDisk } from "@fortawesome/free-solid-svg-icons";

export const EmailNotificationForm = (props: {
  userIsGov: boolean;
  userRoles: Role[];
  subscriptions: Notification[];
}) => {
  const router = useRouter();
  const [error, setError] = useState<string>("");
  const [modal, setModal] = useState<JSX.Element | null>(null);
  const [checked, setChecked] = useState<Set<Notification>>(
    new Set(props.subscriptions),
  );

  const handleCheck = useCallback((notification: Notification) => {
    setChecked((prev) => {
      const prevCopy = new Set(prev);
      if (prevCopy.has(notification)) {
        prevCopy.delete(notification);
      } else {
        prevCopy.add(notification);
      }
      return prevCopy;
    });
  }, []);

  const notifications = useMemo(() => {
    const result: JSX.Element[] = [];
    const notificationOptions = getNotificationOptions(
      props.userIsGov,
      props.userRoles,
    );
    const requiredNotifications = getRequiredNotifications(
      props.userIsGov,
      props.userRoles,
    );
    for (const card of notificationCards) {
      const type = card.notificationType;
      if (notificationOptions.includes(type)) {
        const isChecked = checked.has(type);
        let isSubscribed = false;
        let isRequired = false;
        if (props.subscriptions.includes(type)) {
          isSubscribed = true;
        }
        if (requiredNotifications.includes(type)) {
          isRequired = true;
        }
        result.push(
          <div
            key={type}
            className="flex flex-col border border-dividerMedium rounded"
          >
            <h2 className="bg-infoBG p-5 font-bold text-xl">{card.label}</h2>
            <div className="p-5">
              <div className="flex flex-row items-center justify-between px-4 py-3 border border-dividerMedium rounded font-bold">
                <span className="flex flex-row items-center gap-3">
                  <input
                    className="accent-success"
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => handleCheck(type)}
                    disabled={isRequired}
                  />
                  <span>Email Notifications</span>
                </span>
                <span>
                  {isSubscribed ? (
                    <span className="text-success">Subscribed</span>
                  ) : (
                    <span className="text-error">Not Subscribed</span>
                  )}
                  {isRequired ? " (Required)" : ""}
                </span>
              </div>
            </div>
          </div>,
        );
      }
    }
    return result;
  }, [
    props.userIsGov,
    props.userRoles,
    props.subscriptions,
    checked,
    handleCheck,
  ]);

  const handleSave = useCallback(async () => {
    try {
      const response = await saveEmailSubscriptions(checked);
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
  }, [checked]);

  const showModal = useCallback(
    (type: "save") => {
      let modalType: ModalType | undefined;
      let action: (() => Promise<void>) | undefined;
      if (type === "save") {
        modalType = "confirmation";
        action = handleSave;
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
    [handleSave],
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-x-4 gap-y-4">{notifications}</div>
      {error && <span className="text-error">{error}</span>}
      <div className="flex flex-row items-center justify-between p-5 bg-lightGrey">
        <BackButton />
        <Button
          onClick={() => showModal("save")}
          variant="primary"
          icon={<FontAwesomeIcon icon={faFloppyDisk} />}
          iconPosition="right"
        >
          Save Changes
        </Button>
      </div>
      {modal}
    </div>
  );
};
