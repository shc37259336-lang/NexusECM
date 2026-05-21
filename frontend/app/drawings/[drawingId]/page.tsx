"use client";

import Link from "next/link";
import { FilePlus2, Link2, Save, Unlink } from "lucide-react";
import { FormEvent, use, useEffect, useState } from "react";

import { AppShell } from "@/components/AppShell";
import { RevisionHistoryPanel } from "@/components/RevisionHistoryPanel";
import { StatusBadge } from "@/components/StatusBadge";
import { Toolbar } from "@/components/Toolbar";
import {
  addRevision,
  bindDrawingToPackage,
  getCurrentPackages,
  getDrawing,
  getIssueHistory,
  getPackageHistory,
  listPackageDrawings,
  listPackages,
  removeDrawingFromPackage,
  updateDrawing,
} from "@/services/api";
import type { DrawingDetail, DrawingRevision, Package, PackageSnapshot } from "@/types/domain";
import { t } from "@/lib/i18n";

export default function DrawingDetailPage({ params }: { params: Promise<{ drawingId: string }> }) {
  const { drawingId: drawingIdParam } = use(params);
  const drawingId = Number(drawingIdParam);
  const [drawing, setDrawing] = useState<DrawingDetail | null>(null);
  const [packages, setPackages] = useState<Package[]>([]);
  const [currentPackages, setCurrentPackages] = useState<Package[]>([]);
  const [issueHistory, setIssueHistory] = useState<DrawingRevision[]>([]);
  const [packageHistory, setPackageHistory] = useState<PackageSnapshot[]>([]);
  const [boundPackageIds, setBoundPackageIds] = useState<Set<number>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function load() {
    setError(null);
    try {
      const drawingData = await getDrawing(drawingId);
      setDrawing(drawingData);
      const [packageData, issueData, currentPackageData, packageSnapshotData] = await Promise.all([
        listPackages(drawingData.project_id),
        getIssueHistory(drawingId),
        getCurrentPackages(drawingId),
        getPackageHistory(drawingId),
      ]);
      setPackages(packageData);
      setIssueHistory(issueData);
      setCurrentPackages(currentPackageData);
      setPackageHistory(packageSnapshotData);
      const packageDrawings = await Promise.all(
        packageData.map(async (pkg) => ({
          packageId: pkg.id,
          drawings: await listPackageDrawings(pkg.id),
        })),
      );
      setBoundPackageIds(
        new Set(
          packageDrawings
            .filter((entry) => entry.drawings.some((item) => item.id === drawingId))
            .map((entry) => entry.packageId),
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : t("drawingLoadFailed"));
    }
  }

  useEffect(() => {
    void load();
  }, [drawingId]);

  async function handleMetadata(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await updateDrawing(drawingId, {
        title: String(form.get("title") ?? ""),
        discipline: String(form.get("discipline") ?? ""),
        area: String(form.get("area") ?? ""),
        system: String(form.get("system") ?? ""),
      });
      setMessage(t("metadataUpdated"));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("updateFailed"));
    }
  }

  async function handleRevision(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    try {
      const result = await addRevision(drawingId, formData);
      setMessage(`${t("revisionUploaded")}：${result.revision_no}`);
      form.reset();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("drawingUploadFailed"));
    }
  }

  async function handlePackageToggle(packageId: number, bound: boolean) {
    try {
      if (bound) {
        await removeDrawingFromPackage(packageId, drawingId);
        setMessage(t("packageBindingRemoved"));
      } else {
        await bindDrawingToPackage(packageId, drawingId);
        setMessage(t("drawingBoundToPackage"));
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("packageUpdateFailed"));
    }
  }

  return (
    <AppShell>
      <Toolbar
        crumbs={[
          { label: t("projects"), href: "/" },
          { label: drawing ? `${t("project")} ${drawing.project_id}` : t("project"), href: drawing ? `/projects/${drawing.project_id}/drawings` : undefined },
          { label: drawing?.drawing_no ?? `${t("drawing")} ${drawingId}` },
        ]}
        actions={drawing ? <Link className="text-button" href={`/projects/${drawing.project_id}/drawings`}>{t("drawingRepository")}</Link> : null}
      />
      <main className="flex min-h-[calc(100vh-93px)] flex-col lg:flex-row">
        <section className="flex-1 overflow-auto bg-white">
          {error ? <div className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">{error}</div> : null}
          {message ? <div className="border-b border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{message}</div> : null}
          {drawing ? (
            <div>
              <div className="border-b border-line px-4 py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-xs uppercase text-slate-500">{t("drawingObject")}</div>
                    <h1 className="mt-1 font-mono text-2xl font-semibold">{drawing.drawing_no}</h1>
                    <p className="mt-1 text-sm text-slate-600">{drawing.title}</p>
                  </div>
                  <StatusBadge status={drawing.current_revision?.lifecycle_status} />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 p-4 xl:grid-cols-2">
                <form className="rounded border border-line bg-panel p-4" onSubmit={handleMetadata}>
                  <h2 className="text-sm font-semibold">{t("drawingMetadata")}</h2>
                  <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                    <label className="text-sm font-medium md:col-span-2">
                      {t("title")}
                      <input className="field mt-1" name="title" defaultValue={drawing.title} required />
                    </label>
                    <label className="text-sm font-medium">
                      {t("discipline")}
                      <input className="field mt-1" name="discipline" defaultValue={drawing.discipline ?? ""} />
                    </label>
                    <label className="text-sm font-medium">
                      {t("area")}
                      <input className="field mt-1" name="area" defaultValue={drawing.area ?? ""} />
                    </label>
                    <label className="text-sm font-medium">
                      {t("system")}
                      <input className="field mt-1" name="system" defaultValue={drawing.system ?? ""} />
                    </label>
                  </div>
                  <button className="primary-button mt-4" type="submit">
                    <Save className="h-4 w-4" />
                    {t("submit")}
                  </button>
                </form>
                <form className="rounded border border-line bg-panel p-4" onSubmit={handleRevision}>
                  <h2 className="text-sm font-semibold">{t("addNewRevision")}</h2>
                  <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                    <label className="text-sm font-medium">
                      {t("revisionNo")}
                      <input className="field mt-1" name="revision_no" placeholder="R02" required />
                    </label>
                    <label className="text-sm font-medium">
                      {t("lifecycle")}
                      <select className="field mt-1" name="lifecycle_status" defaultValue="IFC" required>
                        <option value="IFA">IFA</option>
                        <option value="IFR">IFR</option>
                        <option value="IFC">IFC</option>
                        <option value="AS_BUILT">AS_BUILT</option>
                      </select>
                    </label>
                    <label className="text-sm font-medium">
                      {t("issueDate")}
                      <input className="field mt-1" name="issue_date" type="date" />
                    </label>
                    <label className="text-sm font-medium">
                      {t("file")}
                      <input className="mt-1 block w-full rounded border border-line bg-white px-3 py-2 text-sm" name="file" type="file" required />
                    </label>
                    <label className="text-sm font-medium md:col-span-2">
                      {t("changeNote")}
                      <textarea className="min-h-20 w-full rounded border border-line bg-white px-3 py-2 text-sm" name="change_note" />
                    </label>
                  </div>
                  <button className="primary-button mt-4" type="submit">
                    <FilePlus2 className="h-4 w-4" />
                    {t("addNewRevision")}
                  </button>
                </form>
                <section className="rounded border border-line bg-panel p-4 xl:col-span-2">
                  <h2 className="text-sm font-semibold">{t("packageTags")}</h2>
                  <p className="mt-1 text-xs text-slate-500">{t("packageTagsHint")}</p>
                  <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2">
                    {packages.map((pkg) => {
                      const bound = boundPackageIds.has(pkg.id);
                      return (
                        <div key={pkg.id} className="flex items-center justify-between gap-3 rounded border border-line bg-white px-3 py-2">
                          <div className="min-w-0">
                            <Link className="font-mono text-sm font-semibold hover:underline" href={`/packages/${pkg.id}`}>{pkg.code}</Link>
                            <div className="truncate text-xs text-slate-500">{pkg.name}</div>
                          </div>
                          <button className="text-button" type="button" onClick={() => void handlePackageToggle(pkg.id, bound)}>
                            {bound ? <Unlink className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
                            {bound ? t("delete") : t("confirm")}
                          </button>
                        </div>
                      );
                    })}
                    {packages.length === 0 ? <div className="text-sm text-slate-500">{t("noPackages")}</div> : null}
                  </div>
                </section>
                <section className="rounded border border-line bg-panel p-4 xl:col-span-2">
                  <h2 className="text-sm font-semibold">{t("issueTimelineFromRegister")}</h2>
                  <div className="mt-3 overflow-auto border border-line bg-white">
                    <table className="w-full table-fixed text-left text-sm">
                      <thead className="bg-slate-100 text-xs uppercase text-slate-600">
                        <tr>
                          <th className="w-20 px-3 py-2">{t("order")}</th>
                          <th className="w-24 px-3 py-2">{t("issue")}</th>
                          <th className="w-32 px-3 py-2">{t("date")}</th>
                          <th className="w-28 px-3 py-2">{t("purpose")}</th>
                          <th className="px-3 py-2">{t("summary")}</th>
                          <th className="w-28 px-3 py-2">{t("current")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {issueHistory.map((issue) => (
                          <tr key={issue.id} className="border-b border-line">
                            <td className="px-3 py-2 font-mono">{issue.issue_order ?? "-"}</td>
                            <td className="px-3 py-2 font-mono font-semibold">{issue.issue_revision ?? issue.revision_no}</td>
                            <td className="px-3 py-2">{issue.issue_date ?? "-"}</td>
                            <td className="px-3 py-2">
                              <PurposeBadge purpose={issue.issue_purpose} />
                            </td>
                            <td className="truncate px-3 py-2">{issue.title_block_summary ?? issue.change_note ?? "-"}</td>
                            <td className="px-3 py-2">{issue.is_current ? t("current") : "-"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {issueHistory.length === 0 ? <div className="p-4 text-sm text-slate-500">{t("noIssueHistory")}</div> : null}
                  </div>
                </section>
                <section className="rounded border border-line bg-panel p-4">
                  <h2 className="text-sm font-semibold">{t("currentPackageOwnership")}</h2>
                  <p className="mt-1 text-xs text-slate-500">{t("currentPackageOwnershipHint")}</p>
                  <div className="mt-3 space-y-2">
                    {currentPackages.map((pkg) => (
                      <Link key={pkg.id} className="flex items-center justify-between rounded border border-line bg-white px-3 py-2 text-sm hover:bg-slate-50" href={`/packages/${pkg.id}`}>
                        <span className="font-mono font-semibold">{pkg.code}</span>
                        <span className="truncate text-slate-600">{pkg.name}</span>
                      </Link>
                    ))}
                    {currentPackages.length === 0 ? <div className="text-sm text-slate-500">{t("noCurrentPackageOwnership")}</div> : null}
                  </div>
                </section>
                <section className="rounded border border-line bg-panel p-4">
                  <h2 className="text-sm font-semibold">{t("packageSnapshotHistory")}</h2>
                  <div className="mt-3 max-h-72 overflow-auto border border-line bg-white">
                    <table className="w-full table-fixed text-left text-sm">
                      <thead className="bg-slate-100 text-xs uppercase text-slate-600">
                        <tr>
                          <th className="w-40 px-3 py-2">{t("importedAt")}</th>
                          <th className="w-24 px-3 py-2">{t("import")}</th>
                          <th className="px-3 py-2">{t("packages")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {packageHistory.map((snapshot) => (
                          <tr key={snapshot.id} className="border-b border-line">
                            <td className="px-3 py-2">{formatDateTime(snapshot.imported_at)}</td>
                            <td className="px-3 py-2">
                              <Link className="font-mono hover:underline" href={`/register-imports/${snapshot.register_import_id}`}>
                                #{snapshot.register_import_id}
                              </Link>
                            </td>
                            <td className="truncate px-3 py-2">{snapshot.packages_raw ?? "-"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {packageHistory.length === 0 ? <div className="p-4 text-sm text-slate-500">{t("noPackageSnapshots")}</div> : null}
                  </div>
                </section>
              </div>
              <div className="px-4 pb-4">
                <table className="w-full table-fixed text-left text-sm">
                  <thead className="bg-slate-100 text-xs uppercase text-slate-600">
                    <tr>
                      <th className="w-28 px-3 py-2">{t("revision")}</th>
                      <th className="w-32 px-3 py-2">{t("fileStatus")}</th>
                      <th className="px-3 py-2">{t("file")}</th>
                      <th className="w-36 px-3 py-2">{t("current")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {drawing.revisions.map((revision) => (
                      <tr key={revision.id} className="border-b border-line">
                        <td className="px-3 py-2 font-mono font-semibold">{revision.revision_no}</td>
                        <td className="px-3 py-2"><StatusBadge status={revision.lifecycle_status} /></td>
                        <td className="truncate px-3 py-2">{revision.file_name}</td>
                        <td className="px-3 py-2">{revision.is_current ? t("current") : "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="p-8 text-sm text-slate-500">{t("loadingDrawing")}</div>
          )}
        </section>
        <RevisionHistoryPanel revisions={drawing?.revisions ?? []} onChanged={load} />
      </main>
    </AppShell>
  );
}

function PurposeBadge({ purpose }: { purpose: string | null }) {
  const normalized = (purpose ?? "-").toUpperCase();
  const className = normalized === "IFC"
    ? "bg-emerald-100 text-emerald-800"
    : normalized === "IFB"
      ? "bg-sky-100 text-sky-800"
      : "bg-slate-100 text-slate-700";
  return <span className={`status-pill ${className}`}>{normalized}</span>;
}

function formatDateTime(value: string): string {
  return new Date(value).toLocaleString();
}
