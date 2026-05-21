import Link from "next/link";
import { ChevronRight, Home } from "lucide-react";
import { t } from "@/lib/i18n";

interface Crumb {
  label: string;
  href?: string;
}

export function Toolbar({ crumbs, actions }: { crumbs: Crumb[]; actions?: React.ReactNode }) {
  return (
    <div className="border-b border-line bg-white px-4 py-2">
      <div className="flex min-h-9 items-center justify-between gap-3">
        <nav className="flex min-w-0 items-center gap-1 text-sm">
          <Link href="/" className="icon-button" title={t("projects")}>
            <Home className="h-4 w-4" />
          </Link>
          {crumbs.map((crumb) => (
            <div key={`${crumb.label}-${crumb.href ?? "current"}`} className="flex min-w-0 items-center gap-1">
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              {crumb.href ? (
                <Link href={crumb.href} className="truncate font-medium text-steel hover:text-ink">
                  {crumb.label}
                </Link>
              ) : (
                <span className="truncate font-semibold text-ink">{crumb.label}</span>
              )}
            </div>
          ))}
        </nav>
        {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
      </div>
    </div>
  );
}
