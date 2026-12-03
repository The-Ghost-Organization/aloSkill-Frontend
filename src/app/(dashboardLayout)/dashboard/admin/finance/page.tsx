import FinanceWorkspace from "../../../../../components/finance/FinanceWorkspace";

const ADMIN_TABS = new Set(["overview", "transactions", "instructors", "payouts", "history", "settings"]);

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  return <FinanceWorkspace admin initialTab={tab && ADMIN_TABS.has(tab) ? tab : "overview"} />;
}
