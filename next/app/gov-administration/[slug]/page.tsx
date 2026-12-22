import { fetchUsers } from "@/app/administration/lib/data";
import { UserTable } from "../lib/components/UserTable";
import { userIsAdmin } from "@/app/administration/lib/utilsServer";
import { GovAdministrationTabs } from "../lib/components/GovAdministrationTabs";

const Page = async (props: { params: Promise<{ slug: string }> }) => {
  const args = await props.params;
  const slug = args.slug;
  const isAdmin = await userIsAdmin();
  if (slug === "idir" || slug === "bceid" || slug === "inactive") {
    const users = await fetchUsers(slug);
    return (
      <div className="flex flex-col gap-6">
        <GovAdministrationTabs />
        <UserTable users={users} category={slug} isAdmin={isAdmin} />
      </div>
    );
  }
  return null;
};

export default Page;
