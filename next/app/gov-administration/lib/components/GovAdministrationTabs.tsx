import { SecondaryNavbar } from "@/app/lib/components/SecondaryNavbar";
import { Routes } from "@/app/lib/constants";

export const GovAdministrationTabs = () => {
  const items = [
    { label: "IDIR", route: `${Routes.GovAdministration}/idir` },
    { label: "BCeID", route: `${Routes.GovAdministration}/bceid` },
    { label: "Inactive", route: `${Routes.GovAdministration}/inactive` },
    {
      label: "Email Subscription Settings",
      route: `${Routes.GovAdministration}/email-subscriptions`,
    },
  ];
  return <SecondaryNavbar items={items} />;
};
