"use client";

import { useEffect, useState, useTransition } from "react";
import { useNavigationGuard } from "next-navigation-guard";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFloppyDisk } from "@fortawesome/free-solid-svg-icons";
import { BackButton } from "@/app/lib/components/BackButton";
import { Button } from "@/app/lib/components";
import { Notification } from "@/prisma/generated/enums";
import { saveEmailSubscriptions } from "../actions";
import { FormChangeWarning } from "./FormChangeWarning";
import {
  EmailSubscriptionSection,
  emailSubscriptionDescription,
  emailSubscriptionTitle,
  getInitialSubscriptions,
} from "../emailSubscriptions";

const SubscriptionStatus = (props: {
  subscribed: boolean;
  required: boolean;
}) => {
  if (!props.subscribed) {
    return <span className="font-semibold text-error">Not Subscribed</span>;
  }
  return (
    <span>
      <span className="font-semibold text-success">Subscribed</span>
      {props.required && (
        <span className="font-semibold text-primaryText"> (Required)</span>
      )}
    </span>
  );
};

export const EmailSubscriptionSettings = (props: {
  sections: EmailSubscriptionSection[];
  savedNotifications: Notification[];
}) => {
  const [initialSubscriptions] = useState<Record<string, boolean>>(() =>
    getInitialSubscriptions(props.sections, props.savedNotifications),
  );
  const [subscriptions, setSubscriptions] =
    useState<Record<string, boolean>>(initialSubscriptions);
  const [savedSubscriptions, setSavedSubscriptions] =
    useState<Record<string, boolean>>(initialSubscriptions);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const hasChanges = Object.keys(subscriptions).some(
    (key) => subscriptions[key] !== savedSubscriptions[key],
  );
  const navGuard = useNavigationGuard({ enabled: hasChanges });

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasChanges) {
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasChanges]);

  const handleToggle = (key: string, checked: boolean) => {
    setMessage(null);
    setSubscriptions((prev) => ({ ...prev, [key]: checked }));
  };

  const handleSave = () => {
    startTransition(async () => {
      try {
        const subscribed = Object.keys(subscriptions).filter(
          (key) => subscriptions[key],
        );
        const response = await saveEmailSubscriptions(subscribed);
        if (response.responseType === "error") {
          throw new Error(response.message);
        }
        setSavedSubscriptions(subscriptions);
        setMessage({
          type: "success",
          text: "Your email subscription settings have been saved.",
        });
        if (navGuard.active) {
          navGuard.accept();
        }
      } catch (e) {
        setMessage({
          type: "error",
          text:
            e instanceof Error && e.message
              ? e.message
              : "Unable to save your email subscription settings.",
        });
        if (navGuard.active) {
          navGuard.reject();
        }
      }
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded bg-whiteSmoke px-4 py-4">
        <h2 className="text-base font-bold text-primaryText">
          {emailSubscriptionTitle}
        </h2>
        <p className="mt-2 text-sm text-primaryText">
          {emailSubscriptionDescription}
        </p>
      </div>

      {message && (
        <p
          role={message.type === "error" ? "alert" : "status"}
          className={
            "rounded border px-3 py-2 text-sm " +
            (message.type === "error"
              ? "border-error/40 bg-errorBG text-error"
              : "border-success/40 bg-successBG text-success")
          }
        >
          {message.text}
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {props.sections.map((section) => (
          <section
            key={section.id}
            className="overflow-hidden rounded border border-dividerMedium/40 bg-white"
          >
            <h3 className="border-b border-dividerMedium/40 bg-infoBG px-4 py-3.5 text-base font-bold text-primaryText">
              {section.title}
            </h3>
            <div className="flex flex-col gap-3 p-3">
              {section.notifications.map((notification) => {
                const key = notification.type;
                const required = !!notification.required;
                const subscribed = required || !!subscriptions[key];
                return (
                  <label
                    key={key}
                    className={
                      "flex items-center justify-between gap-3 rounded border border-dividerMedium/40 bg-white px-3 py-2 text-sm " +
                      (required ? "cursor-default" : "cursor-pointer")
                    }
                  >
                    <span className="flex items-center gap-2 font-semibold text-primaryText">
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-success"
                        checked={subscribed}
                        disabled={required || isPending}
                        onChange={(e) => handleToggle(key, e.target.checked)}
                      />
                      {notification.label}
                    </span>
                    <SubscriptionStatus
                      subscribed={subscribed}
                      required={required}
                    />
                  </label>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      <FormChangeWarning
        showWarningModal={navGuard.active}
        handleSaveAndNavigate={handleSave}
        handleNavigateWithoutSaving={navGuard.accept}
        handleClose={navGuard.reject}
        description="You've made changes to your email subscriptions, but haven't saved them yet. You can save now and safely exit, or leave without saving."
      />

      <div className="flex flex-row items-center justify-between bg-lightGrey p-4">
        <BackButton />
        <Button
          type="button"
          onClick={handleSave}
          disabled={isPending}
          icon={<FontAwesomeIcon icon={faFloppyDisk} />}
          iconPosition="right"
          className="px-5"
        >
          Save Changes
        </Button>
      </div>
    </div>
  );
};
