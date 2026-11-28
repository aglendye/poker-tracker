import { Sidebar, TabBar } from "@/components/nav";
import { requireUser } from "@/lib/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await requireUser();
  return (
    <div className="shell">
      <Sidebar username={me.username} />
      <div className="shell-main">{children}</div>
      <TabBar />
    </div>
  );
}
