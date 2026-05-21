"use client";

import Link from "next/link";
import { AlertTriangle, RefreshCw, Tag } from "lucide-react";
import { use, useEffect, useMemo, useState } from "react";

import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { Toolbar } from "@/components/Toolbar";
import { getPackage, getPackageCurrentDrawingSet, listPackageDrawings } from "@/services/api";
import type { Package, PackageCurrentDrawingSetRow, PackageDrawing } from "@/types/domain";

export default function PackageViewPage({ params }: { params: Promise<{ packageId: string }> }) {
  const { packageId: packageIdParam } = use(params);
  const packageId = Number(packageIdParam);
  const [pkg, setPkg] = useState<Package | null>(null);
  const [drawings, setDrawings] = useState<PackageDrawing[]>([]);
  const [currentSet, setCurrentSet] = useState<PackageCurrentDrawingSetRow[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setError(null);
    try {
      const [packageData, drawingData] = await Promise.all([
        getPackage(packageId),
        listPackageDrawings(packageId),
      ]);
      const setData = await getPackageCurrentDrawingSet(packageData.project_id, packageId);
      setPkg(packageData);
      setDrawings(drawingData);
      setCurrentSet(setData.drawings);
      setSelectedId((current) => current ?? drawingData[0]?.id ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load package.");
    }
  }

  useEffect(() => {
    void load();
  }, [packageId]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return drawings.filter((drawing) => {
      const matchesText = !needle || `${drawing.drawing_no} ${drawing.title} ${drawing.discipline ?? ""}`.toLowerCase().includes(needle);
      const drawingStatus = drawing.current_revision?.lifecycle_status ?? "NO_CURRENT";
      const matchesStatus = !status || drawingStatus === status;
      return matchesText && matchesStatus;
    });
  }, [drawings, query, status]);

  const selected = filtered.find((drawing) => drawing.id === selectedId) ?? filtered[0] ?? null;
  const missingCurrent = drawings.filter((drawing) => drawing.current_revision_warning).length;

  return (
    <AppShell>
      <Toolbar
        crumbs={[
          { label: "Projects", href: "/" },
          { label: pkg ? `Project ${pkg.project_id}` : "Project", href: pkg ? `/projects/${pkg.project_id}` : undefined },
          { label: pkg?.code ?? `Package ${packageId}` },
        ]}
        actions={
          <button className="text-button" onClick={load} title="Refresh package view">
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        }
      />
      <main className="grid h-[calc(100vh-93px)] grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)_380px]">
        <aside className="border-r border-line bg-panel p-4">
          <Tag className="h-5 w-5 text-steel" />
          <h1 className="mt-2 text-lg font-semibold">{pkg?.name ?? "Package"}</h1>
          <div className="mt-1 font-mono text-sm text-steel">{pkg?.code ?? "-"}</div>
          <p className="mt-3 text-sm text-slate-600">{pkg?.description ?? "Package tag view."}</p>
          <div className="mt-5 border-t border-line pt-4">
            <h2 className="text-sm font-semibold">Filters</h2>
            <input className="field mt-3" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Drawing no or title" />
            <select className="field mt-3" value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">All current states</option>
              <option value="IFA">IFA</option>
              <option value="IFR">IFR</option>
              <option value="IFC">IFC</option>
              <option value="AS_BUILT">AS BUILT</option>
              <option value="NO_CURRENT">No current revision</option>
            </select>
          </div>
          {missingCurrent ? (
            <div className="mt-4 rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="h-4 w-4" />
                {missingCurrent} drawing has no current revision
              </div>
            </div>
          ) : null}
        </aside>
        <section className="overflow-auto bg-white">
          {error ? <div className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">{error}</div> : null}
          <table className="w-full table-fixed text-left text-sm">
            <thead className="sticky top-0 bg-slate-100 text-xs uppercase text-slate-600">
              <tr>
                <th className="w-36 px-3 py-2">Drawing No</th>
                <th className="px-3 py-2">Title</th>
                <th className="w-28 px-3 py-2">Current Rev</th>
                <th className="w-36 px-3 py-2">Lifecycle</th>
                <th className="w-10 px-3 py-2">Warn</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((drawing) => (
                <tr
                  key={drawing.id}
                  className={`cursor-pointer border-b border-line hover:bg-slate-50 ${selected?.id === drawing.id ? "bg-slate-100" : ""}`}
                  onClick={() => setSelectedId(drawing.id)}
                >
                  <td className="px-3 py-2 font-mono font-semibold">{drawing.drawing_no}</td>
                  <td className="truncate px-3 py-2">{drawing.title}</td>
                  <td className="px-3 py-2 font-mono">{drawing.current_revision?.revision_no ?? "-"}</td>
                  <td className="px-3 py-2"><StatusBadge status={drawing.current_revision?.lifecycle_status} /></td>
                  <td className="px-3 py-2">{drawing.current_revision_warning ? <AlertTriangle className="h-4 w-4 text-amber-600" /> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 ? <div className="p-8 text-sm text-slate-500">No drawings in this package view.</div> : null}
          <div className="border-t border-line px-4 py-3">
            <h2 className="text-sm font-semibold">Current Drawing Set Validation</h2>
          </div>
          <table className="w-full table-fixed text-left text-sm">
            <thead className="bg-slate-100 text-xs uppercase text-slate-600">
              <tr>
                <th className="w-36 px-3 py-2">Drawing No</th>
                <th className="px-3 py-2">Title</th>
                <th className="w-24 px-3 py-2">Latest</th>
                <th className="w-28 px-3 py-2">Purpose</th>
                <th className="w-36 px-3 py-2">File Status</th>
                <th className="px-3 py-2">File Path</th>
              </tr>
            </thead>
            <tbody>
              {currentSet.map((row) => (
                <tr key={row.drawing_id} className="border-b border-line">
                  <td className="px-3 py-2 font-mono font-semibold">{row.drawing_no}</td>
                  <td className="truncate px-3 py-2">{row.drawing_title}</td>
                  <td className="px-3 py-2 font-mono">{row.latest_revision ?? "-"}</td>
                  <td className="px-3 py-2">{row.issue_purpose ?? "-"}</td>
                  <td className="px-3 py-2"><MatchBadge status={row.matched_file_status} /></td>
                  <td className="truncate px-3 py-2 text-xs text-slate-600">{row.file_path ?? "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <aside className="border-l border-line bg-white p-4">
          {selected ? (
            <div>
              <div className="text-xs uppercase text-slate-500">Selected Drawing</div>
              <h2 className="mt-1 font-mono text-lg font-semibold">{selected.drawing_no}</h2>
              <p className="mt-2 text-sm text-slate-700">{selected.title}</p>
              <div className="mt-4">
                <StatusBadge status={selected.current_revision?.lifecycle_status} />
              </div>
              {selected.current_revision_warning ? (
                <div className="mt-4 rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                  This drawing has no current revision. It remains tagged to this package, but should not be issued from this view.
                </div>
              ) : null}
              <dl className="mt-4 grid grid-cols-2 gap-y-2 text-sm">
                <dt className="text-slate-500">Current Rev</dt>
                <dd className="text-right font-mono">{selected.current_revision?.revision_no ?? "-"}</dd>
                <dt className="text-slate-500">Discipline</dt>
                <dd className="text-right">{selected.discipline ?? "-"}</dd>
                <dt className="text-slate-500">Area</dt>
                <dd className="text-right">{selected.area ?? "-"}</dd>
                <dt className="text-slate-500">System</dt>
                <dd className="text-right">{selected.system ?? "-"}</dd>
              </dl>
              <Link className="primary-button mt-5 w-full justify-center" href={`/drawings/${selected.id}`}>
                Open Drawing
              </Link>
            </div>
          ) : (
            <div className="text-sm text-slate-500">Select a drawing.</div>
          )}
        </aside>
      </main>
    </AppShell>
  );
}

function MatchBadge({ status }: { status: string }) {
  const color = status === "MATCHED" ? "bg-emerald-100 text-emerald-800" : status === "MISSING" || status === "UNMATCHED" ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-800";
  return <span className={`status-pill ${color}`}>{status}</span>;
}
