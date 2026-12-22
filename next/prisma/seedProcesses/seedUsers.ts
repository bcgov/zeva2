import { getStringsToRoleEnumsMap } from "@/app/lib/utils/enumMaps";
import { prismaOld } from "@/lib/prismaOld";
import { TransactionClient } from "@/types/prisma";
import { Idp, Role } from "../generated/enums";
import {
  getRequiredNotifications,
  validateRoles,
} from "@/app/administration/lib/utils";

export const seedUsers = async (
  tx: TransactionClient,
  mapOfOldOrgIdsToNewOrgIds: Partial<Record<number, number>>,
) => {
  const mapOfOldUserIdsToNewUserIds: Partial<Record<number, number>> = {};
  const usersOld = await prismaOld.user_profile.findMany({
    include: {
      organization: true,
    },
  });
  const rolesMap = getStringsToRoleEnumsMap();
  const legacyRoleMap: Partial<Record<string, Role>> = {
    "Engineer/Analyst": Role.ZEVA_IDIR_USER,
    "ZEVA User": Role.ZEVA_BCEID_USER,
  };
  const markSupplierUsersAsInactive =
    process.env.SEED_SUPPLIER_USERS_AS_INACTIVE === "true";
  for (const userOld of usersOld) {
    if (!userOld.organization_id || !userOld.organization) {
      throw new Error("user " + userOld.id + " with no org id!");
    }
    const orgIdNew = mapOfOldOrgIdsToNewOrgIds[userOld.organization_id];
    if (!orgIdNew) {
      throw new Error("user " + userOld.id + " with unknown org id!");
    }
    const idpEmail = userOld.keycloak_email;
    if (!idpEmail) {
      throw new Error("user " + userOld.id + " with no keycloak email!");
    }
    const userIsGov = userOld.organization.is_government;
    let idpSub = userOld.keycloak_user_id;
    if (userIsGov && idpSub) {
      idpSub = idpSub.split("@")[0] + "@azureidir";
    }
    const userRolesOld = await prismaOld.user_role.findMany({
      where: {
        user_profile_id: userOld.id,
      },
      include: {
        role: true,
      },
    });
    let roles: Role[] = [];
    userRolesOld.forEach((userRole) => {
      const role = userRole.role;
      if (
        (userIsGov && role.is_government_role) ||
        (!userIsGov && !role.is_government_role)
      ) {
        const roleEnum =
          rolesMap[role.role_code] ?? legacyRoleMap[role.role_code];
        if (!roleEnum) {
          throw new Error("Encountered unknown role " + role.role_code + "!");
        }
        if (!roles.includes(roleEnum)) {
          roles.push(roleEnum);
        }
      }
    });
    try {
      validateRoles(roles, userIsGov);
    } catch {
      throw new Error("user " + userOld.id + " with invalid roles!");
    }
    const notifications = getRequiredNotifications(userIsGov, roles);
    const userNew = await tx.user.create({
      data: {
        contactEmail: userOld.email,
        idpSub,
        idp: userIsGov ? Idp.AZURE_IDIR : Idp.BCEID_BUSINESS,
        idpUsername: userOld.username,
        idpEmail,
        isActive:
          !userIsGov && markSupplierUsersAsInactive ? false : userOld.is_active,
        organizationId: orgIdNew,
        firstName: userOld.first_name ?? "",
        lastName: userOld.last_name ?? "",
        title: userOld.title ?? "",
        roles,
        notifications: Array.from(notifications),
      },
    });
    mapOfOldUserIdsToNewUserIds[userOld.id] = userNew.id;
  }
  return mapOfOldUserIdsToNewUserIds;
};
