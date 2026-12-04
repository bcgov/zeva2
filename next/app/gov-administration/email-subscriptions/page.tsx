import { EmailSubscriptionsPage } from "@/app/administration/lib/components/EmailSubscriptionsPage";
import { GovAdministrationTabs } from "../lib/components/GovAdministrationTabs";

const Page = async () => {
  return (
    <div className="flex flex-col gap-6">
      <GovAdministrationTabs />
      <EmailSubscriptionsPage />
    </div>
  );
};

export default Page;
