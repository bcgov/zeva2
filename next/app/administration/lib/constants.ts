import { Notification, Role } from "@/prisma/generated/enums";

export const govRoles: readonly Role[] = [
  Role.ADMINISTRATOR,
  Role.ZEVA_IDIR_USER,
  Role.ZEVA_IDIR_USER_READ_ONLY,
  Role.DIRECTOR,
];

export const supplierRoles: readonly Role[] = [
  Role.ORGANIZATION_ADMINISTRATOR,
  Role.SIGNING_AUTHORITY,
  Role.ZEVA_BCEID_USER,
];

export const notificationCards: readonly {
  notificationType: Notification;
  label: string;
}[] = [
  {
    notificationType: Notification.CREDIT_TRANSFER,
    label: "Credit Transfers",
  },
  {
    notificationType: Notification.SUPPLEMENTARY_REPORT,
    label: "Supplementary Reports",
  },
  {
    notificationType: Notification.CREDIT_APPLICATION,
    label: "Credit Applications",
  },
  {
    notificationType: Notification.REASSESSMENT,
    label: "Reassessments",
  },
  {
    notificationType: Notification.MODEL_YEAR_REPORT,
    label: "Model Year Reports",
  },
  {
    notificationType: Notification.CREDIT_AGREEMENT,
    label: "Credit Agreements",
  },
  {
    notificationType: Notification.ZEV_MODEL,
    label: "ZEV Models",
  },
  {
    notificationType: Notification.PENALTY_CREDIT,
    label: "Penalty Credits",
  },
];

export const analystNotificationOptions: readonly Notification[] =
  Object.values(Notification);

export const directorNotificationOptions: readonly Notification[] =
  Object.values(Notification);

export const supplierNotificationOptions: readonly Notification[] =
  Object.values(Notification);

export const analystRequiredNotifications: readonly Notification[] = [];

export const directorRequiredNotifications: readonly Notification[] = [];

export const supplierRequiredNotifications: readonly Notification[] = [
  Notification.CREDIT_TRANSFER,
  Notification.MODEL_YEAR_REPORT,
];
