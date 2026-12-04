import { Notification, Role } from "@/prisma/generated/enums";

export type EmailSubscriptionNotification = {
  type: Notification;
  label: string;
  required?: boolean;
};

export type EmailSubscriptionSection = {
  id: string;
  title: string;
  notifications: EmailSubscriptionNotification[];
};

export type EmailSubscriptionAudience = "bceid" | "idir" | "idirDirector";

export const emailSubscriptionTitle = "Email Subscription Settings";
export const emailSubscriptionDescription =
  "Manage the email notifications sent to your account. These notifications keep you informed about important updates and decisions related to your organization.";

const section = (
  id: string,
  title: string,
  type: Notification,
  required = false,
): EmailSubscriptionSection => ({
  id,
  title,
  notifications: [{ type, label: "Email Notifications", required }],
});

// The approved mockups are identical for BCeID, IDIR and IDIR Director for now.
// Eligibility and mandatory rules are defined in follow-up work
const bceidSections: EmailSubscriptionSection[] = [
  section("credit-transfers", "Credit Transfers", Notification.CREDIT_TRANSFER),
  section(
    "supplementary-reports",
    "Supplementary Reports",
    Notification.SUPPLEMENTARY_REPORT,
    true,
  ),
  section(
    "credit-applications",
    "Credit Applications",
    Notification.CREDIT_APPLICATION,
    true,
  ),
  section("reassessment", "Reassessment", Notification.REASSESSMENT, true),
  section(
    "model-year-reports",
    "Model Year Reports",
    Notification.MODEL_YEAR_REPORT,
    true,
  ),
  section(
    "credit-agreements",
    "Credit Agreements",
    Notification.CREDIT_AGREEMENT,
  ),
  section("zev-models", "ZEV Models", Notification.ZEV_MODEL, true),
  section(
    "penalty-credits",
    "Penalty Credits",
    Notification.PENALTY_CREDIT,
    true,
  ),
];

const sectionsByAudience: Record<
  EmailSubscriptionAudience,
  EmailSubscriptionSection[]
> = {
  bceid: bceidSections,
  idir: bceidSections,
  idirDirector: bceidSections,
};

export const getEmailSubscriptionAudience = (
  userIsGov: boolean,
  userRoles: readonly Role[],
): EmailSubscriptionAudience => {
  if (!userIsGov) {
    return "bceid";
  }
  return userRoles.includes(Role.DIRECTOR) ? "idirDirector" : "idir";
};

export const getEmailSubscriptionSections = (
  audience: EmailSubscriptionAudience,
): EmailSubscriptionSection[] => sectionsByAudience[audience];

export const getEditableNotificationTypes = (
  sections: EmailSubscriptionSection[],
): Notification[] =>
  sections.flatMap((sec) =>
    sec.notifications.filter((n) => !n.required).map((n) => n.type),
  );

export const getInitialSubscriptions = (
  sections: EmailSubscriptionSection[],
  savedNotifications: readonly Notification[],
): Record<string, boolean> => {
  const subscriptions: Record<string, boolean> = {};
  for (const sec of sections) {
    for (const notification of sec.notifications) {
      subscriptions[notification.type] =
        !!notification.required ||
        savedNotifications.includes(notification.type);
    }
  }
  return subscriptions;
};
