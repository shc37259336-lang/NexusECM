"use client";

import Link from "next/link";
import { RefreshCw, ShieldCheck } from "lucide-react";
import { use, useEffect, useMemo, useState } from "react";

import { AppShell } from "@/components/AppShell";
import { Toolbar } from "@/components/Toolbar";
import { getProject, getRegisterVsFilesReport } from "@/services/api";
import type { Project, RegisterVsFilesReport } from "@/types/domain";
import { matchStatusLabel, t } from "@/lib/i18n";

export default function ValidationPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId: projectIdParam } = use(params);
  const projectId = Number(projectIdParam);
  const [project, setProject] = useState<Project | null>(null);
  const [report, setReport] = useState<RegisterVsFilesReport | null>(null);
  const [filter, setFilter] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setError(null);
    try {
      const [projectData, reportData] = await Promise.all([
        getProject(projectId),
        getRegisterVsFilesReport(projectId),
      ]);
      setProject(projectData);
      setReport(reportData);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("failed"));
    }
  }

  useEffect(() => {
    void load();
  }, [projectId]);

  const rows = useMemo(() => {
    if (!report) return [];
    return report.rows.filter((row) => !filter || row.match_status === filter);
  }, [report, filter]);

  return (
    <AppShell>
      <Toolbar
        crumbs={[
          { label: t("projects"), href: "/" },
          { label: project?.code ?? `${t("project")} ${projectId}`, href: `/projects/${projectId}` },
          { label: t("validation") },
        ]}
        actions={
          <>
            <button className="text-button" onClick={load} title={t("refresh")}>
              <RefreshCw className="h-4 w-4" />
              {t("refresh")}
            </button>
            <Link className="text-button" href={`/projects/${projectId}/file-inventory`}>{t("fileInventory")}</Link>
          </>
        }
      />
      <main className="grid min-h-[calc(100vh-93px)] grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)_360px]">
        <aside className="border-r border-line bg-panel p-4">
          <ShieldCheck className="h-5 w-5 text-steel" />
          <h1 className="mt-2 text-lg font-semibold">{t("validation")}</h1>
          <select className="field mt-4" value={filter} onChange={(event) => setFilter(event.target.value)}>
            <option value="">{t("allRows")}</option>
            <option value="MATCHED">{t("matched")}</option>
            <option value="MISSING">{t("missing")}</option>
            <option value="DUPLICATE_HASH">{t("duplicateHash")}</option>
            <option value="AMBIGUOUS">{t("ambiguous")}</option>
          </select>
          <div className="mt-5 space-y-2 text-sm text-slate-600">
            <p>{t("validationHint")}</p>
          </div>
        </aside>
        <section className="overflow-auto bg-white">
          {error ? <div className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">{error}</div> : null}
          <div className="grid grid-cols-2 gap-3 border-b border-line p-4 md:grid-cols-6">
            <Metric label={t("drawingRegister")} value={report?.registered_drawings_total ?? 0} />
            <Metric label={t("matched")} value={report?.matched_files ?? 0} />
            <Metric label={t("missing")} value={report?.missing_files ?? 0} />
            <Metric label={t("unregistered")} value={report?.unregistered_files ?? 0} />
            <Metric label={t("duplicate")} value={report?.duplicate_files ?? 0} />
            <Metric label={t("ambiguous")} value={report?.ambiguous_files ?? 0} />
          </div>
          <table className="w-full table-fixed text-left text-sm">
            <thead className="sticky top-0 bg-slate-100 text-xs uppercase text-slate-600">
              <tr>
                <th className="w-36 px-3 py-2">{t("drawingNo")}</th>
                <th className="w-24 px-3 py-2">{t("latestRevision")}</th>
                <th className="w-40 px-3 py-2">{t("fileStatus")}</th>
                <th className="px-3 py-2">{t("expectedFile")}</th>
                <th className="px-3 py-2">{t("matchedFile")}</th>
                <th className="w-40 px-3 py-2">{t("warning")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.drawing_no} className="border-b border-line">
                  <td className="px-3 py-2 font-mono font-semibold">{row.drawing_no}</td>
                  <td className="px-3 py-2 font-mono">{row.latest_revision ?? "-"}</td>
                  <td className="px-3 py-2"><MatchBadge status={row.match_status} /></td>
                  <td className="truncate px-3 py-2">{row.expected_file_name ?? "-"}</td>
                  <td className="truncate px-3 py-2">{row.matched_file_name ?? "-"}</td>
                  <td className="px-3 py-2 text-xs text-amber-700">{row.warning ?? "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <aside className="border-l border-line bg-white p-4">
          <h2 className="text-sm font-semibold">{t("exceptionLists")}</h2>
          <ExceptionList title={t("unregisteredFiles")} items={report?.unregistered_file_details ?? []} />
          <ExceptionList title={t("duplicateHashFiles")} items={report?.duplicate_file_details ?? []} />
          <ExceptionList title={t("ambiguousFiles")} items={report?.ambiguous_file_details ?? []} />
        </aside>
      </main>
    </AppShell>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return <div className="rounded border border-line bg-panel px-3 py-2"><div className="text-xs text-slate-500">{label}</div><div className="mt-1 font-mono text-lg font-semibold">{value}</div></div>;
}

function MatchBadge({ status }: { status: string }) {
  const color = status === "MATCHED" ? "bg-emerald-100 text-emerald-800" : status === "MISSING" || status === "UNMATCHED" ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-800";
  return <span className={`status-pill ${color}`}>{matchStatusLabel(status)}</span>;
}

function ExceptionList({ title, items }: { title: string; items: Array<{ file_name: string; file_path: string }> }) {
  return (
    <section className="mt-4 border-t border-line pt-3">
      <h3 className="text-sm font-semibold">{title}</h3>
      <div className="mt-2 max-h-40 overflow-auto text-sm">
        {items.map((item) => (
          <div key={item.file_path} className="border-b border-line py-2">
            <div className="truncate font-medium">{item.file_name}</div>
            <div className="truncate text-xs text-slate-500">{item.file_path}</div>
          </div>
        ))}
        {items.length === 0 ? <div className="py-3 text-sm text-slate-500">{t("none")}</div> : null}
      </div>
    </section>
  );
}
