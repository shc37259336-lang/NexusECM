import Link from "next/link";
import { Database, FolderKanban } from "lucide-react";
import { GlobalSearch } from "@/components/GlobalSearch";
import { t } from "@/lib/i18n";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#eef1f5] text-ink">
      <header className="border-b border-line bg-white">
        <div className="flex h-12 items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <Database className="h-5 w-5 text-steel" />
            <span>{t("appTitle")}</span>
          </Link>
          <div className="flex flex-1 justify-center px-4">
            <GlobalSearch />
          </div>
          <div className="hidden items-center gap-2 text-xs text-slate-500 md:flex">
            <FolderKanban className="h-4 w-4" />
            <span>{t("engineeringConfigurationManagement")}</span>
          </div>
        </div>
      </header>
      {children}
    </div>
  );
}
