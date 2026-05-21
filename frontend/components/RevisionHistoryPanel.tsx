"use client";

import { Download, RotateCcw } from "lucide-react";
import { useState } from "react";

import { revisionDownloadUrl, voidRevision } from "@/services/api";
import type { DrawingRevision } from "@/types/domain";
import { StatusBadge } from "@/components/StatusBadge";
import { t } from "@/lib/i18n";

export function RevisionHistoryPanel({
  revisions,
  onChanged,
}: {
  revisions: DrawingRevision[];
  onChanged?: () => void;
}) {
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleVoid(revision: DrawingRevision) {
    const reason = window.prompt(`${t("voidRevision")} ${revision.revision_no}：${t("voidRevisionPrompt")}`);
    if (!reason) return;
    setBusyId(revision.id);
    setError(null);
    try {
      await voidRevision(revision.id, { reason, void_by: "frontend" });
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("revisionVoidFailed"));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <aside className="w-full border-l border-line bg-white lg:w-96">
      <div className="border-b border-line px-4 py-3">
        <h2 className="text-sm font-semibold">{t("revisionHistory")}</h2>
        <p className="mt-1 text-xs text-slate-500">{revisions.length} {t("revision")}</p>
      </div>
      {error ? <div className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">{error}</div> : null}
      <div className="max-h-[calc(100vh-145px)] overflow-auto">
        {revisions.map((revision) => (
          <div key={revision.id} className="border-b border-line px-4 py-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-mono text-sm font-semibold">{revision.revision_no}</div>
                <div className="mt-1 text-xs text-slate-500">{revision.file_name}</div>
              </div>
              <StatusBadge status={revision.lifecycle_status} />
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
              <dt className="text-slate-500">{t("current")}</dt>
              <dd className="text-right font-medium">{revision.is_current ? t("yes") : t("no")}</dd>
              <dt className="text-slate-500">{t("issueDate")}</dt>
              <dd className="text-right">{revision.issue_date ?? "-"}</dd>
              <dt className="text-slate-500">{t("hash")}</dt>
              <dd className="truncate text-right font-mono" title={revision.file_hash}>
                {revision.file_hash.slice(0, 12)}
              </dd>
            </dl>
            {revision.change_note ? <p className="mt-2 text-xs text-slate-600">{revision.change_note}</p> : null}
            {revision.void_reason ? <p className="mt-2 text-xs text-rose-700">{revision.void_reason}</p> : null}
            <div className="mt-3 flex items-center gap-2">
              <a className="text-button" href={revisionDownloadUrl(revision.id)}>
                <Download className="h-4 w-4" />
                {t("download")}
              </a>
              {!revision.is_void ? (
                <button
                  className="text-button"
                  disabled={busyId === revision.id}
                  onClick={() => handleVoid(revision)}
                  title={t("voidRevision")}
                >
                  <RotateCcw className="h-4 w-4" />
                  {t("voidRevision")}
                </button>
              ) : null}
            </div>
          </div>
        ))}
        {revisions.length === 0 ? <div className="px-4 py-8 text-sm text-slate-500">{t("noRevisions")}</div> : null}
      </div>
    </aside>
  );
}
