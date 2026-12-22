import { prisma } from "@/lib/prisma";
import { Notification } from "@/prisma/generated/enums";

export const orgIsGovernment = async (orgId: number) => {
  const org = await prisma.organization.findUnique({
    where: {
      id: orgId,
    },
  });
  if (!org) {
    throw new Error("Organization does not exist!");
  }
  return org.isGovernment;
};

export const getUserNotifications = async (
  userId: number,
): Promise<Notification[]> => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { notifications: true },
  });
  if (!user) {
    return [];
  }
  return user.notifications;
};
