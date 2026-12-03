import { getOrgsMap } from "@/app/lib/data/orgs";
import { LegacyReassessmentForm } from "../lib/components/LegacyReassessmentForm";
import { getUserInfo } from "@/auth";
import { Breadcrumbs } from "@/app/lib/components";
import { Routes } from "@/app/lib/constants";

const Page = async () => {
  const { userIsGov } = await getUserInfo();
  if (!userIsGov) {
    return null;
  }
  const orgsMap = await getOrgsMap(null, true);
  return (
    <div className="flex flex-col gap-4">
      <Breadcrumbs
        items={[
          { label: "Legacy Reassessments", href: Routes.LegacyReassessments },
          { label: `New` },
        ]}
      />
      <h1 className="text-2xl font-bold bg-whisperGray p-5 rounded-t">
        Create a Legacy Reassessment
      </h1>
      <LegacyReassessmentForm type="new" orgsMap={orgsMap} />
    </div>
  );
};

export default Page;
