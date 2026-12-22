import { getUserInfo } from "@/auth";
import { EmailNotificationForm } from "../../lib/components/EmailNotificationForm";
import { getUserNotifications } from "../../lib/services";

const Page = async () => {
  const { userId, userRoles } = await getUserInfo();
  const subscriptions = await getUserNotifications(userId);
  return (
    <div className="flex flex-col gap-4">
      <h1 className="flex flex-col gap-3 p-5 rounded-t bg-whisperGray">
        <span className="font-bold text-xl">Email Subscription Settings</span>
        <span>
          Manage the email notifications sent to your account. These
          notifications keep you informed about important updates and decisions
          related to your organization.
        </span>
      </h1>
      <EmailNotificationForm
        userIsGov={false}
        userRoles={userRoles}
        subscriptions={subscriptions}
      />
    </div>
  );
};

export default Page;
