"use client";

import Link from "next/link";
import { FileSpreadsheet, RefreshCw, RotateCcw } from "lucide-react";
import { use, useEffect, useState } from "react";

import { AppShell } from "@/components/AppShell";
import { Toolbar } from "@/components/Toolbar";
import { getRegisterImport, reprocessRegisterImport } from "@/services/api";
import type { RegisterImportResult } from "@/types/domain";

export default function RegisterImportDetailPage({ params }: { params: Promise<{ importId: string }> }) {
  const { importId: importIdParam } = use(params);
  const importId = Number(importIdParam);
  const [item, setItem] = useState<RegisterImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function load() {
    setError(null);
    try {
      setItem(await getRegisterImport(importId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load import detail.");
    }
  }

  useEffect(() => {
    void load();
  }, [importId]);

  async function handleReprocess() {
    setError(null);
    setMessage(null);
    try {
      const result = await reprocessRegisterImport(importId);
      setItem(result);
      setMessage("Register reprocessed from the saved Excel file.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reprocess failed.");
    }
  }

  return (
    <AppShell>
      <Toolbar
        crumbs={[
          { label: "Projects", href: "/" },
          { label: item ? `Project ${item.project_id}` : "Project", href: item ? `/projects/${item.project_id}` : undefined },
          { label: "Register Imports", href: item ? `/projects/${item.project_id}/register-imports` : undefined },
          { label: item?.register_name ?? `Import ${importId}` },
        ]}
        actions={
          <>
            <button className="text-button" onClick={load} title="Refresh import detail">
              <RefreshCw className="h-4 w-4" />
              Refresh
            </button>
            <button className="primary-button" onClick={handleReprocess} type="button">
              <RotateCcw className="h-4 w-4" />
              Reprocess
            </button>
          </>
        }
      />
      <main className="grid min-h-[calc(100vh-93px)] grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="border-r border-line bg-panel p-4">
          <div className="text-xs uppercase text-slate-500">Register Import</div>
          <h1 className="mt-1 text-lg font-semibold">{item?.register_name ?? "Loading"}</h1>
          <dl className="mt-4 space-y-2 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Version</dt>
              <dd>{item?.register_version ?? "-"}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Imported At</dt>
              <dd>{item ? formatDateTime(item.imported_at) : "-"}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Imported By</dt>
              <dd>{item?.imported_by ?? "-"}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">File</dt>
              <dd className="break-words font-mono text-xs">{item?.file_name ?? "-"}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">SHA-256</dt>
              <dd className="break-all font-mono text-xs">{item?.file_hash ?? "-"}</dd>
            </div>
          </dl>
          {item ? (
            <Link className="primary-button mt-5 w-full justify-center" href={`/projects/${item.project_id}/drawings`}>
              <FileSpreadsheet className="h-4 w-4" />
              Drawing Repository
            </Link>
          ) : null}
        </aside>
        <section className="overflow-auto bg-white">
          {error ? <div className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">{error}</div> : null}
          {message ? <div className="border-b border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{message}</div> : null}
          {item ? (
            <div>
              <div className="border-b border-line px-4 py-3">
                <h2 className="text-sm font-semibold">Processing Summary</h2>
              </div>
              <div className="grid grid-cols-2 gap-3 p-4 md:grid-cols-4 xl:grid-cols-6">
                {summaryItems(item).map(([label, value]) => (
                  <div key={label} className="rounded border border-line bg-panel px-3 py-2">
                    <div className="text-xs text-slate-500">{label}</div>
                    <div className="mt-1 font-mono text-lg font-semibold">{value}</div>
                  </div>
                ))}
              </div>
              <div className="grid gap-4 p-4 pt-0 lg:grid-cols-2">
                <section className="rounded border border-line">
                  <div className="border-b border-line px-3 py-2 text-sm font-semibold">Warnings</div>
                  {item.summary.warnings.length > 0 ? (
                    item.summary.warnings.map((warning) => (
                      <div key={warning} className="border-b border-line px-3 py-2 text-sm text-amber-900">{warning}</div>
                    ))
                  ) : (
                    <div className="px-3 py-6 text-sm text-slate-500">No warnings.</div>
                  )}
                </section>
                <section className="rounded border border-line">
                  <div className="border-b border-line px-3 py-2 text-sm font-semibold">Errors</div>
                  {item.summary.errors.length > 0 ? (
                    item.summary.errors.map((errorItem) => (
                      <div key={errorItem} className="border-b border-line px-3 py-2 text-sm text-rose-900">{errorItem}</div>
                    ))
                  ) : (
                    <div className="px-3 py-6 text-sm text-slate-500">No errors.</div>
                  )}
                </section>
              </div>
            </div>
          ) : (
            <div className="p-8 text-sm text-slate-500">Loading import detail.</div>
          )}
        </section>
      </main>
    </AppShell>
  );
}

function summaryItems(item: RegisterImportResult): [string, number][] {
  return [
    ["Rows", item.summary.total_rows],
    ["Drawings Created", item.summary.drawings_created],
    ["Drawings Updated", item.summary.drawings_updated],
    ["Issues Created", item.summary.issues_created],
    ["Duplicate Issues", item.summary.issues_skipped_as_duplicates],
    ["Packages Created", item.summary.packages_created],
    ["Snapshots", item.summary.package_snapshots_created],
    ["Files Matched", item.summary.files_matched],
    ["Files Unmatched", item.summary.files_unmatched],
  ];
}

function formatDateTime(value: string): string {
  return new Date(value).toLocaleString();
}
