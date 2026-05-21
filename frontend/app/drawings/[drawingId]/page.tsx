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
      setError(err instanceof Error ? err.message : "Failed to load drawing.");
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
      setMessage("Drawing metadata updated.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    }
  }

  async function handleRevision(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    try {
      const result = await addRevision(drawingId, formData);
      setMessage(`Revision ${result.revision_no} uploaded.`);
      form.reset();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Revision upload failed.");
    }
  }

  async function handlePackageToggle(packageId: number, bound: boolean) {
    try {
      if (bound) {
        await removeDrawingFromPackage(packageId, drawingId);
        setMessage("Package binding removed.");
      } else {
        await bindDrawingToPackage(packageId, drawingId);
        setMessage("Drawing bound to package.");
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Package update failed.");
    }
  }

  return (
    <AppShell>
      <Toolbar
        crumbs={[
          { label: "Projects", href: "/" },
          { label: drawing ? `Project ${drawing.project_id}` : "Project", href: drawing ? `/projects/${drawing.project_id}/drawings` : undefined },
          { label: drawing?.drawing_no ?? `Drawing ${drawingId}` },
        ]}
        actions={drawing ? <Link className="text-button" href={`/projects/${drawing.project_id}/drawings`}>Repository</Link> : null}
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
                    <div className="text-xs uppercase text-slate-500">Drawing Object</div>
                    <h1 className="mt-1 font-mono text-2xl font-semibold">{drawing.drawing_no}</h1>
                    <p className="mt-1 text-sm text-slate-600">{drawing.title}</p>
                  </div>
                  <StatusBadge status={drawing.current_revision?.lifecycle_status} />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 p-4 xl:grid-cols-2">
                <form className="rounded border border-line bg-panel p-4" onSubmit={handleMetadata}>
                  <h2 className="text-sm font-semibold">Drawing Metadata</h2>
                  <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                    <label className="text-sm font-medium md:col-span-2">
                      Title
                      <input className="field mt-1" name="title" defaultValue={drawing.title} required />
                    </label>
                    <label className="text-sm font-medium">
                      Discipline
                      <input className="field mt-1" name="discipline" defaultValue={drawing.discipline ?? ""} />
                    </label>
                    <label className="text-sm font-medium">
                      Area
                      <input className="field mt-1" name="area" defaultValue={drawing.area ?? ""} />
                    </label>
                    <label className="text-sm font-medium">
                      System
                      <input className="field mt-1" name="system" defaultValue={drawing.system ?? ""} />
                    </label>
                  </div>
                  <button className="primary-button mt-4" type="submit">
                    <Save className="h-4 w-4" />
                    Save
                  </button>
                </form>
                <form className="rounded border border-line bg-panel p-4" onSubmit={handleRevision}>
                  <h2 className="text-sm font-semibold">Add New Revision</h2>
                  <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                    <label className="text-sm font-medium">
                      Revision No
                      <input className="field mt-1" name="revision_no" placeholder="R02" required />
                    </label>
                    <label className="text-sm font-medium">
                      Lifecycle
                      <select className="field mt-1" name="lifecycle_status" defaultValue="IFC" required>
                        <option value="IFA">IFA</option>
                        <option value="IFR">IFR</option>
                        <option value="IFC">IFC</option>
                        <option value="AS_BUILT">AS BUILT</option>
                      </select>
                    </label>
                    <label className="text-sm font-medium">
                      Issue Date
                      <input className="field mt-1" name="issue_date" type="date" />
                    </label>
                    <label className="text-sm font-medium">
                      File
                      <input className="mt-1 block w-full rounded border border-line bg-white px-3 py-2 text-sm" name="file" type="file" required />
                    </label>
                    <label className="text-sm font-medium md:col-span-2">
                      Change Note
                      <textarea className="min-h-20 w-full rounded border border-line bg-white px-3 py-2 text-sm" name="change_note" />
                    </label>
                  </div>
                  <button className="primary-button mt-4" type="submit">
                    <FilePlus2 className="h-4 w-4" />
                    Add Revision
                  </button>
                </form>
                <section className="rounded border border-line bg-panel p-4 xl:col-span-2">
                  <h2 className="text-sm font-semibold">Package Tags</h2>
                  <p className="mt-1 text-xs text-slate-500">Packages are tag/view relationships. No files are copied.</p>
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
                            {bound ? "Remove" : "Bind"}
                          </button>
                        </div>
                      );
                    })}
                    {packages.length === 0 ? <div className="text-sm text-slate-500">No packages in this project.</div> : null}
                  </div>
                </section>
                <section className="rounded border border-line bg-panel p-4 xl:col-span-2">
                  <h2 className="text-sm font-semibold">Issue Timeline from Excel Register</h2>
                  <div className="mt-3 overflow-auto border border-line bg-white">
                    <table className="w-full table-fixed text-left text-sm">
                      <thead className="bg-slate-100 text-xs uppercase text-slate-600">
                        <tr>
                          <th className="w-20 px-3 py-2">Order</th>
                          <th className="w-24 px-3 py-2">Issue</th>
                          <th className="w-32 px-3 py-2">Date</th>
                          <th className="w-28 px-3 py-2">Purpose</th>
                          <th className="px-3 py-2">Summary</th>
                          <th className="w-28 px-3 py-2">Current</th>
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
                            <td className="px-3 py-2">{issue.is_current ? "Current" : "-"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {issueHistory.length === 0 ? <div className="p-4 text-sm text-slate-500">No Excel issue history parsed for this drawing.</div> : null}
                  </div>
                </section>
                <section className="rounded border border-line bg-panel p-4">
                  <h2 className="text-sm font-semibold">Current Package Ownership</h2>
                  <p className="mt-1 text-xs text-slate-500">Current tags derived from the latest processed register import.</p>
                  <div className="mt-3 space-y-2">
                    {currentPackages.map((pkg) => (
                      <Link key={pkg.id} className="flex items-center justify-between rounded border border-line bg-white px-3 py-2 text-sm hover:bg-slate-50" href={`/packages/${pkg.id}`}>
                        <span className="font-mono font-semibold">{pkg.code}</span>
                        <span className="truncate text-slate-600">{pkg.name}</span>
                      </Link>
                    ))}
                    {currentPackages.length === 0 ? <div className="text-sm text-slate-500">No current package ownership.</div> : null}
                  </div>
                </section>
                <section className="rounded border border-line bg-panel p-4">
                  <h2 className="text-sm font-semibold">Package Snapshot History</h2>
                  <div className="mt-3 max-h-72 overflow-auto border border-line bg-white">
                    <table className="w-full table-fixed text-left text-sm">
                      <thead className="bg-slate-100 text-xs uppercase text-slate-600">
                        <tr>
                          <th className="w-40 px-3 py-2">Imported At</th>
                          <th className="w-24 px-3 py-2">Import</th>
                          <th className="px-3 py-2">Packages</th>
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
                    {packageHistory.length === 0 ? <div className="p-4 text-sm text-slate-500">No package snapshots yet.</div> : null}
                  </div>
                </section>
              </div>
              <div className="px-4 pb-4">
                <table className="w-full table-fixed text-left text-sm">
                  <thead className="bg-slate-100 text-xs uppercase text-slate-600">
                    <tr>
                      <th className="w-28 px-3 py-2">Revision</th>
                      <th className="w-32 px-3 py-2">Status</th>
                      <th className="px-3 py-2">File</th>
                      <th className="w-36 px-3 py-2">Current</th>
                    </tr>
                  </thead>
                  <tbody>
                    {drawing.revisions.map((revision) => (
                      <tr key={revision.id} className="border-b border-line">
                        <td className="px-3 py-2 font-mono font-semibold">{revision.revision_no}</td>
                        <td className="px-3 py-2"><StatusBadge status={revision.lifecycle_status} /></td>
                        <td className="truncate px-3 py-2">{revision.file_name}</td>
                        <td className="px-3 py-2">{revision.is_current ? "Current" : "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="p-8 text-sm text-slate-500">Loading drawing.</div>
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
