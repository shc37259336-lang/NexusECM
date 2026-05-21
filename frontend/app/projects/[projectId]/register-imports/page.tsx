"use client";

import Link from "next/link";
import { Download, FileSpreadsheet, RefreshCw, Upload } from "lucide-react";
import { FormEvent, use, useEffect, useState } from "react";

import { AppShell } from "@/components/AppShell";
import { Toolbar } from "@/components/Toolbar";
import {
  getProject,
  listRegisterImports,
  registerTemplateUrl,
  uploadRegisterImport,
} from "@/services/api";
import type { Project, RegisterImport, RegisterImportResult } from "@/types/domain";
import { t } from "@/lib/i18n";

export default function RegisterImportsPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId: projectIdParam } = use(params);
  const projectId = Number(projectIdParam);
  const [project, setProject] = useState<Project | null>(null);
  const [imports, setImports] = useState<RegisterImport[]>([]);
  const [result, setResult] = useState<RegisterImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  async function load() {
    setError(null);
    try {
      const [projectData, importData] = await Promise.all([
        getProject(projectId),
        listRegisterImports(projectId),
      ]);
      setProject(projectData);
      setImports(importData);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("registerImportFailed"));
    }
  }

  useEffect(() => {
    void load();
  }, [projectId]);

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setUploading(true);
    setError(null);
    try {
      const uploadResult = await uploadRegisterImport(projectId, formData);
      setResult(uploadResult);
      form.reset();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("registerImportFailed"));
    } finally {
      setUploading(false);
    }
  }

  return (
    <AppShell>
      <Toolbar
        crumbs={[
          { label: t("projects"), href: "/" },
          { label: project?.code ?? `${t("project")} ${projectId}`, href: `/projects/${projectId}` },
          { label: t("registerImport") },
        ]}
        actions={
          <>
            <button className="text-button" onClick={load} title={t("refresh")}>
              <RefreshCw className="h-4 w-4" />
              {t("refresh")}
            </button>
            <a className="primary-button" href={registerTemplateUrl()}>
              <Download className="h-4 w-4" />
              {t("template")}
            </a>
            <Link className="text-button" href={`/projects/${projectId}/register-imports/diff`}>{t("importDiff")}</Link>
          </>
        }
      />
      <main className="grid min-h-[calc(100vh-93px)] grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)_380px]">
        <aside className="border-r border-line bg-panel p-4">
          <div className="text-xs uppercase text-slate-500">{t("drawingRegister")}</div>
          <h1 className="mt-1 text-lg font-semibold">{t("registerImport")}</h1>
          <div className="mt-4 space-y-3 text-sm text-slate-600">
            <p>{t("registerImportHint1")}</p>
            <p>{t("registerImportHint2")}</p>
          </div>
          <a className="text-button mt-5 w-full justify-center" href={registerTemplateUrl()}>
            <Download className="h-4 w-4" />
            {t("downloadTemplate")}
          </a>
        </aside>

        <section className="overflow-auto bg-white">
          {error ? <div className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">{error}</div> : null}
          <div className="border-b border-line px-4 py-3">
            <h2 className="text-sm font-semibold">{t("uploadRegister")}</h2>
            <p className="mt-1 text-xs text-slate-500">{t("uploadRegisterHint")}</p>
          </div>
          <form className="grid grid-cols-1 gap-3 border-b border-line p-4 md:grid-cols-2" onSubmit={handleUpload}>
            <label className="text-sm font-medium">
              {t("registerName")}
              <input className="field mt-1" name="register_name" placeholder="主图纸台账" />
            </label>
            <label className="text-sm font-medium">
              {t("registerVersion")}
              <input className="field mt-1" name="register_version" placeholder="2026-06" />
            </label>
            <label className="text-sm font-medium">
              {t("importedBy")}
              <input className="field mt-1" name="imported_by" placeholder="计划 / 文控" />
            </label>
            <label className="text-sm font-medium">
              Excel {t("file")}
              <input className="mt-1 block w-full rounded border border-line bg-white px-3 py-2 text-sm" name="file" type="file" accept=".xlsx" required />
            </label>
            <label className="text-sm font-medium md:col-span-2">
              {t("remark")}
              <textarea className="min-h-20 w-full rounded border border-line bg-white px-3 py-2 text-sm" name="remark" />
            </label>
            <div className="md:col-span-2">
              <button className="primary-button" disabled={uploading} type="submit">
                <Upload className="h-4 w-4" />
                {uploading ? t("uploading") : t("upload")}
              </button>
            </div>
          </form>

          {result ? (
            <section className="border-b border-line p-4">
              <h2 className="text-sm font-semibold">{t("latestImportSummary")}</h2>
              <SummaryGrid result={result} />
              <Warnings result={result} />
            </section>
          ) : null}

          <section>
            <div className="border-b border-line px-4 py-3">
              <h2 className="text-sm font-semibold">{t("registerImportHistory")}</h2>
            </div>
            <table className="w-full table-fixed text-left text-sm">
              <thead className="bg-slate-100 text-xs uppercase text-slate-600">
                <tr>
                  <th className="w-40 px-3 py-2">{t("importedAt")}</th>
                  <th className="w-52 px-3 py-2">{t("drawingRegister")}</th>
                  <th className="w-28 px-3 py-2">{t("version")}</th>
                  <th className="px-3 py-2">{t("file")}</th>
                  <th className="w-28 px-3 py-2">{t("by")}</th>
                  <th className="w-28 px-3 py-2">{t("hash")}</th>
                  <th className="w-24 px-3 py-2">{t("action")}</th>
                </tr>
              </thead>
              <tbody>
                {imports.map((item) => (
                  <tr key={item.id} className="border-b border-line hover:bg-slate-50">
                    <td className="px-3 py-2">{formatDateTime(item.imported_at)}</td>
                    <td className="truncate px-3 py-2">{item.register_name}</td>
                    <td className="px-3 py-2">{item.register_version ?? "-"}</td>
                    <td className="truncate px-3 py-2">{item.file_name}</td>
                    <td className="px-3 py-2">{item.imported_by ?? "-"}</td>
                    <td className="font-mono px-3 py-2">{item.file_hash.slice(0, 10)}</td>
                    <td className="px-3 py-2">
                      <Link className="text-button" href={`/register-imports/${item.id}`}>{t("detail")}</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {imports.length === 0 ? <div className="p-8 text-sm text-slate-500">{t("noRegisterImports")}</div> : null}
          </section>
        </section>

        <aside className="border-l border-line bg-white p-4">
          <h2 className="text-sm font-semibold">{t("workflowCheck")}</h2>
          <dl className="mt-3 space-y-3 text-sm">
            <div>
              <dt className="text-xs uppercase text-slate-500">{t("identity")}</dt>
              <dd className="font-mono">drawing_no</dd>
            </div>
            <div>
              <dt className="text-xs uppercase text-slate-500">{t("currentIssue")}</dt>
              <dd>{t("currentIssueRule")}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase text-slate-500">{t("packages")}</dt>
              <dd>{t("packageRule")}</dd>
            </div>
          </dl>
          <Link className="primary-button mt-5 w-full justify-center" href={`/projects/${projectId}/drawings`}>
            <FileSpreadsheet className="h-4 w-4" />
            {t("drawingRepository")}
          </Link>
        </aside>
      </main>
    </AppShell>
  );
}

function SummaryGrid({ result }: { result: RegisterImportResult }) {
  const items = [
    [t("rows"), result.summary.total_rows],
    [t("drawingsCreated"), result.summary.drawings_created],
    [t("drawingsUpdated"), result.summary.drawings_updated],
    [t("issuesCreated"), result.summary.issues_created],
    [t("duplicateIssues"), result.summary.issues_skipped_as_duplicates],
    [t("packagesCreated"), result.summary.packages_created],
    [t("snapshots"), result.summary.package_snapshots_created],
    [t("filesMatched"), result.summary.files_matched],
    [t("filesUnmatched"), result.summary.files_unmatched],
  ];
  return (
    <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-5">
      {items.map(([label, value]) => (
        <div key={label} className="rounded border border-line bg-panel px-3 py-2">
          <div className="text-xs text-slate-500">{label}</div>
          <div className="mt-1 font-mono text-lg font-semibold">{value}</div>
        </div>
      ))}
    </div>
  );
}

function Warnings({ result }: { result: RegisterImportResult }) {
  if (result.summary.warnings.length === 0 && result.summary.errors.length === 0) {
    return null;
  }
  return (
    <div className="mt-3 grid gap-2 text-sm">
      {result.summary.warnings.map((item) => (
        <div key={item} className="rounded border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900">{item}</div>
      ))}
      {result.summary.errors.map((item) => (
        <div key={item} className="rounded border border-rose-200 bg-rose-50 px-3 py-2 text-rose-900">{item}</div>
      ))}
    </div>
  );
}

function formatDateTime(value: string): string {
  return new Date(value).toLocaleString();
}
