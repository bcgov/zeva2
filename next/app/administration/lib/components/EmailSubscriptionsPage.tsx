import { getUserInfo } from "@/auth";
import { EmailNotificationForm } from "./EmailNotificationForm";
import { getUserNotifications } from "../services";
import { getRoleEnumsToStringsMap } from "@/app/lib/utils/enumMaps";

export const EmailSubscriptionsPage = async () => {
  const { userId, userIsGov, userRoles, userName } = await getUserInfo();
  const subscriptions = await getUserNotifications(userId);
  const rolesMap = getRoleEnumsToStringsMap();
  const rolesToDisplay: string[] = [];
  for (const role of userRoles) {
    const roleString = rolesMap[role];
    if (roleString) {
      rolesToDisplay.push(roleString);
    }
  }
  return (
    <div className="flex flex-col gap-4">
      <h1 className="flex flex-col gap-3 p-5 rounded-t bg-whisperGray">
        <span className="font-bold text-xl">
          {userIsGov
            ? `Email Subscription Settings for ${userName} (${rolesToDisplay.length > 0 ? rolesToDisplay.join(", ") : "no roles"})`
            : "Email Subscription Settings"}
        </span>
        <span>
          {userIsGov
            ? "Manage the email notifications sent to your account."
            : "Manage the email notifications sent to your account. These notifications keep you informed about important updates  and decisions related to your organization."}
        </span>
      </h1>
      <EmailNotificationForm
        userIsGov={userIsGov}
        userRoles={userRoles}
        subscriptions={subscriptions}
      />
    </div>
  );
};
