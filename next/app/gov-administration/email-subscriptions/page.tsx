import { GovAdministrationTabs } from "../lib/components/GovAdministrationTabs";
import { getUserInfo } from "@/auth";
import { getUserNotifications } from "@/app/administration/lib/services";
import { getRoleEnumsToStringsMap } from "@/app/lib/utils/enumMaps";
import { EmailNotificationForm } from "@/app/administration/lib/components/EmailNotificationForm";

const Page = async () => {
  const { userId, userRoles, userName } = await getUserInfo();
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
      <GovAdministrationTabs />
      <h1 className="flex flex-col gap-3 p-5 rounded-t bg-whisperGray">
        <span className="font-bold text-xl">
          {`Email Subscription Settings for ${userName} (${rolesToDisplay.length > 0 ? rolesToDisplay.join(", ") : "no roles"})`}
        </span>
        <span>Manage the email notifications sent to your account.</span>
      </h1>
      <EmailNotificationForm
        userIsGov={true}
        userRoles={userRoles}
        subscriptions={subscriptions}
      />
    </div>
  );
};

export default Page;
