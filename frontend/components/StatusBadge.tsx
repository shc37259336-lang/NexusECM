import type { LifecycleStatus } from "@/types/domain";
import { t } from "@/lib/i18n";

const styles: Record<LifecycleStatus, string> = {
  IFA: "bg-amber-100 text-amber-800 border border-amber-200",
  IFR: "bg-sky-100 text-sky-800 border border-sky-200",
  IFC: "bg-emerald-100 text-emerald-800 border border-emerald-200",
  AS_BUILT: "bg-indigo-100 text-indigo-800 border border-indigo-200",
  SUPERSEDED: "bg-slate-200 text-slate-700 border border-slate-300",
  VOID: "bg-rose-100 text-rose-800 border border-rose-200",
};

export function StatusBadge({ status }: { status: LifecycleStatus | null | undefined }) {
  if (!status) {
    return <span className="status-pill border border-line bg-white text-slate-500">{t("noCurrent")}</span>;
  }

  return <span className={`status-pill ${styles[status]}`}>{status}</span>;
}
