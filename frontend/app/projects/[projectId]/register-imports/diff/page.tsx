"use client";

import { GitCompare, RefreshCw } from "lucide-react";
import { FormEvent, use, useEffect, useState } from "react";

import { AppShell } from "@/components/AppShell";
import { Toolbar } from "@/components/Toolbar";
import { getProject, getRegisterImportDiff, listRegisterImports } from "@/services/api";
import type { Project, RegisterImport, RegisterImportDiff } from "@/types/domain";
import { t } from "@/lib/i18n";

export default function RegisterImportDiffPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId: projectIdParam } = use(params);
  const projectId = Number(projectIdParam);
  const [project, setProject] = useState<Project | null>(null);
  const [imports, setImports] = useState<RegisterImport[]>([]);
  const [diff, setDiff] = useState<RegisterImportDiff | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setError(null);
    try {
      const [projectData, importData] = await Promise.all([getProject(projectId), listRegisterImports(projectId)]);
      setProject(projectData);
      setImports(importData);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("registerImportFailed"));
    }
  }

  useEffect(() => {
    void load();
  }, [projectId]);

  async function compare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const fromId = Number(formData.get("from_import_id"));
    const toId = Number(formData.get("to_import_id"));
    try {
      setDiff(await getRegisterImportDiff(projectId, fromId, toId));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("failed"));
    }
  }

  return (
    <AppShell>
      <Toolbar
        crumbs={[
          { label: t("projects"), href: "/" },
          { label: project?.code ?? `${t("project")} ${projectId}`, href: `/projects/${projectId}` },
          { label: t("registerImport"), href: `/projects/${projectId}/register-imports` },
          { label: t("importDiff") },
        ]}
        actions={<button className="text-button" onClick={load}><RefreshCw className="h-4 w-4" />{t("refresh")}</button>}
      />
      <main className="grid min-h-[calc(100vh-93px)] grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="border-r border-line bg-panel p-4">
          <GitCompare className="h-5 w-5 text-steel" />
          <h1 className="mt-2 text-lg font-semibold">{t("importDiff")}</h1>
          <form className="mt-4 space-y-3" onSubmit={compare}>
            <select className="field" name="from_import_id" required>
              <option value="">{t("fromImport")}</option>
              {imports.map((item) => <option key={item.id} value={item.id}>{item.register_name} #{item.id}</option>)}
            </select>
            <select className="field" name="to_import_id" required>
              <option value="">{t("toImport")}</option>
              {imports.map((item) => <option key={item.id} value={item.id}>{item.register_name} #{item.id}</option>)}
            </select>
            <button className="primary-button w-full justify-center" type="submit">
              <GitCompare className="h-4 w-4" />
              {t("compare")}
            </button>
          </form>
        </aside>
        <section className="overflow-auto bg-white p-4">
          {error ? <div className="mb-4 rounded border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">{error}</div> : null}
          {diff ? (
            <div className="grid gap-4 xl:grid-cols-2">
              <ListPanel title={t("newDrawings")} items={diff.new_drawings} />
              <ListPanel title={t("removedDrawings")} items={diff.removed_drawings} />
              <ChangeTable title={t("titleChanges")} rows={diff.title_changes.map((item) => [item.drawing_no, item.from_title, item.to_title])} />
              <ChangeTable title={t("latestRevisionChanges")} rows={diff.latest_revision_changes.map((item) => [item.drawing_no, item.from_revision ?? "-", item.to_revision ?? "-"])} />
              <ChangeTable title={t("packageOwnershipChanges")} rows={diff.package_ownership_changes.map((item) => [item.drawing_no, item.from_packages ?? "-", item.to_packages ?? "-"])} />
              <ChangeTable title={t("issueHistoryAdditions")} rows={diff.issue_history_additions.map((item) => [item.drawing_no, item.issue_revision, item.issue_purpose ?? "-"])} />
            </div>
          ) : (
            <div className="text-sm text-slate-500">{t("selectImportsToCompare")}</div>
          )}
        </section>
      </main>
    </AppShell>
  );
}

function ListPanel({ title, items }: { title: string; items: string[] }) {
  return <section className="rounded border border-line"><div className="border-b border-line px-3 py-2 text-sm font-semibold">{title}</div>{items.map((item) => <div key={item} className="border-b border-line px-3 py-2 font-mono text-sm">{item}</div>)}{items.length === 0 ? <div className="px-3 py-6 text-sm text-slate-500">{t("noChanges")}</div> : null}</section>;
}

function ChangeTable({ title, rows }: { title: string; rows: string[][] }) {
  return (
    <section className="rounded border border-line">
      <div className="border-b border-line px-3 py-2 text-sm font-semibold">{title}</div>
      <table className="w-full table-fixed text-left text-sm">
        <tbody>{rows.map((row) => <tr key={row.join("|")} className="border-b border-line">{row.map((cell) => <td key={cell} className="truncate px-3 py-2">{cell}</td>)}</tr>)}</tbody>
      </table>
      {rows.length === 0 ? <div className="px-3 py-6 text-sm text-slate-500">{t("noChanges")}</div> : null}
    </section>
  );
}
