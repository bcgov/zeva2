import { Notification, Role } from "@/prisma/generated/enums";
import {
  analystNotificationOptions,
  analystRequiredNotifications,
  directorNotificationOptions,
  directorRequiredNotifications,
  govRoles,
  supplierNotificationOptions,
  supplierRequiredNotifications,
  supplierRoles,
} from "./constants";

export const validateRoles = (roles: Role[], rolesAreForGovUser: boolean) => {
  const rolesSet = new Set<Role>(roles);
  if (rolesSet.size !== roles.length) {
    throw new Error("Duplicate roles detected!");
  }
  if (
    rolesAreForGovUser &&
    roles.some((role) => supplierRoles.includes(role))
  ) {
    throw new Error("Invalid Role detected!");
  }
  if (!rolesAreForGovUser && roles.some((role) => govRoles.includes(role))) {
    throw new Error("Invalid Role detected!");
  }

  const hasReadOnlyRole = roles.includes(Role.ZEVA_IDIR_USER_READ_ONLY);
  if (hasReadOnlyRole && roles.length > 1) {
    throw new Error(
      "ZEVA IDIR User (read-only) cannot be combined with other roles.",
    );
  }

  if (roles.includes(Role.ZEVA_IDIR_USER)) {
    const allowedRoles: Role[] = [Role.ZEVA_IDIR_USER, Role.ADMINISTRATOR];
    const incompatibleRoles = roles.filter(
      (role) => !allowedRoles.includes(role),
    );
    if (incompatibleRoles.length > 0) {
      throw new Error(
        "ZEVA IDIR User can only be combined with the Administrator role.",
      );
    }
  }

  if (roles.includes(Role.DIRECTOR)) {
    const allowedRoles: Role[] = [Role.DIRECTOR, Role.ADMINISTRATOR];
    const incompatibleRoles = roles.filter(
      (role) => !allowedRoles.includes(role),
    );
    if (incompatibleRoles.length > 0) {
      throw new Error(
        "Director role can only be combined with the Administrator role.",
      );
    }
  }
};

export const getNotificationOptions = (
  userIsGov: boolean,
  userRoles: Role[],
) => {
  let result: readonly Notification[] = [];
  if (userIsGov) {
    if (userRoles.includes(Role.DIRECTOR)) {
      result = directorNotificationOptions;
    } else if (userRoles.includes(Role.ZEVA_IDIR_USER)) {
      result = analystNotificationOptions;
    }
  } else {
    result = supplierNotificationOptions;
  }
  return result;
};

export const getRequiredNotifications = (
  userIsGov: boolean,
  userRoles: Role[],
) => {
  let result: readonly Notification[] = [];
  if (userIsGov) {
    if (userRoles.includes(Role.DIRECTOR)) {
      result = directorRequiredNotifications;
    } else if (userRoles.includes(Role.ZEVA_IDIR_USER)) {
      result = analystRequiredNotifications;
    }
  } else {
    result = supplierRequiredNotifications;
  }
  return result;
};
