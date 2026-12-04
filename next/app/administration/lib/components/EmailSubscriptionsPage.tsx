import { getUserInfo } from "@/auth";
import {
  getEmailSubscriptionAudience,
  getEmailSubscriptionSections,
} from "../emailSubscriptions";
import { getUserNotifications } from "../data";
import { EmailSubscriptionSettings } from "./EmailSubscriptionSettings";

export const EmailSubscriptionsPage = async () => {
  const { userIsGov, userRoles } = await getUserInfo();
  const audience = getEmailSubscriptionAudience(userIsGov, userRoles);
  const savedNotifications = await getUserNotifications();
  return (
    <EmailSubscriptionSettings
      sections={getEmailSubscriptionSections(audience)}
      savedNotifications={savedNotifications}
    />
  );
};
