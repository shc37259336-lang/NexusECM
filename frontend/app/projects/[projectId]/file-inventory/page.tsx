"use client";

import Link from "next/link";
import { FolderSearch, RefreshCw } from "lucide-react";
import { FormEvent, use, useEffect, useState } from "react";

import { AppShell } from "@/components/AppShell";
import { Toolbar } from "@/components/Toolbar";
import { createFileScan, getFileScan, getProject, listFileScans } from "@/services/api";
import type { FileScanBatch, FileScanBatchDetail, Project } from "@/types/domain";

export default function FileInventoryPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId: projectIdParam } = use(params);
  const projectId = Number(projectIdParam);
  const [project, setProject] = useState<Project | null>(null);
  const [scans, setScans] = useState<FileScanBatch[]>([]);
  const [selected, setSelected] = useState<FileScanBatchDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);

  async function load() {
    setError(null);
    try {
      const [projectData, scanData] = await Promise.all([getProject(projectId), listFileScans(projectId)]);
      setProject(projectData);
      setScans(scanData);
      if (scanData[0]) setSelected(await getFileScan(scanData[0].id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load file inventory.");
    }
  }

  useEffect(() => {
    void load();
  }, [projectId]);

  async function handleScan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setScanning(true);
    setError(null);
    try {
      const result = await createFileScan(projectId, {
        scan_name: String(formData.get("scan_name") ?? "Repository Scan"),
        root_path: String(formData.get("root_path") ?? ""),
        scanned_by: String(formData.get("scanned_by") ?? ""),
        remark: String(formData.get("remark") ?? ""),
      });
      setSelected(result);
      form.reset();
      setScans(await listFileScans(projectId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Scan failed.");
    } finally {
      setScanning(false);
    }
  }

  async function openScan(scanId: number) {
    setSelected(await getFileScan(scanId));
  }

  return (
    <AppShell>
      <Toolbar
        crumbs={[
          { label: "Projects", href: "/" },
          { label: project?.code ?? `Project ${projectId}`, href: `/projects/${projectId}` },
          { label: "File Inventory" },
        ]}
        actions={
          <>
            <button className="text-button" onClick={load} title="Refresh inventory">
              <RefreshCw className="h-4 w-4" />
              Refresh
            </button>
            <Link className="text-button" href={`/projects/${projectId}/validation`}>Validation</Link>
          </>
        }
      />
      <main className="grid min-h-[calc(100vh-93px)] grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)_360px]">
        <aside className="border-r border-line bg-panel p-4">
          <FolderSearch className="h-5 w-5 text-steel" />
          <h1 className="mt-2 text-lg font-semibold">Repository Scan</h1>
          <p className="mt-2 text-sm text-slate-600">Scan DWG/PDF/DXF files recursively. Files are not copied; only metadata and SHA-256 are recorded.</p>
          <form className="mt-4 space-y-3" onSubmit={handleScan}>
            <input className="field" name="scan_name" placeholder="Scan name" defaultValue="Repository Scan" required />
            <input className="field" name="root_path" placeholder="/path/to/project/files" required />
            <input className="field" name="scanned_by" placeholder="Scanned by" />
            <textarea className="min-h-16 w-full rounded border border-line bg-white px-3 py-2 text-sm" name="remark" placeholder="Remark" />
            <button className="primary-button w-full justify-center" disabled={scanning} type="submit">
              <FolderSearch className="h-4 w-4" />
              {scanning ? "Scanning" : "Start Scan"}
            </button>
          </form>
        </aside>
        <section className="overflow-auto bg-white">
          {error ? <div className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">{error}</div> : null}
          <div className="grid grid-cols-2 gap-3 border-b border-line p-4 md:grid-cols-4">
            <Metric label="Files" value={selected?.file_count ?? 0} />
            <Metric label="Matched Drawings" value={selected?.matched_count ?? 0} />
            <Metric label="Unmatched" value={selected?.unmatched_count ?? 0} />
            <Metric label="Duplicate Hash" value={selected?.duplicate_hash_count ?? 0} />
          </div>
          <table className="w-full table-fixed text-left text-sm">
            <thead className="sticky top-0 bg-slate-100 text-xs uppercase text-slate-600">
              <tr>
                <th className="w-64 px-3 py-2">File</th>
                <th className="w-28 px-3 py-2">Status</th>
                <th className="w-36 px-3 py-2">Drawing No</th>
                <th className="w-24 px-3 py-2">Ext</th>
                <th className="px-3 py-2">Path</th>
              </tr>
            </thead>
            <tbody>
              {selected?.inventory.map((item) => (
                <tr key={item.id} className="border-b border-line">
                  <td className="truncate px-3 py-2 font-medium">{item.file_name}</td>
                  <td className="px-3 py-2"><MatchBadge status={item.match_status} /></td>
                  <td className="px-3 py-2 font-mono">{item.detected_drawing_no ?? "-"}</td>
                  <td className="px-3 py-2">{item.file_ext}</td>
                  <td className="truncate px-3 py-2 text-xs text-slate-600">{item.file_path}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!selected ? <div className="p-8 text-sm text-slate-500">No scan selected.</div> : null}
        </section>
        <aside className="border-l border-line bg-white p-4">
          <h2 className="text-sm font-semibold">Scan History</h2>
          <div className="mt-3 max-h-[calc(100vh-160px)] overflow-auto border border-line">
            {scans.map((scan) => (
              <button key={scan.id} className="block w-full border-b border-line px-3 py-2 text-left text-sm hover:bg-slate-50" onClick={() => void openScan(scan.id)}>
                <div className="font-semibold">{scan.scan_name}</div>
                <div className="mt-1 text-xs text-slate-500">{new Date(scan.scanned_at).toLocaleString()}</div>
                <div className="mt-1 font-mono text-xs">{scan.file_count} files</div>
              </button>
            ))}
            {scans.length === 0 ? <div className="px-3 py-6 text-sm text-slate-500">No file scans yet.</div> : null}
          </div>
        </aside>
      </main>
    </AppShell>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return <div className="rounded border border-line bg-panel px-3 py-2"><div className="text-xs text-slate-500">{label}</div><div className="mt-1 font-mono text-lg font-semibold">{value}</div></div>;
}

function MatchBadge({ status }: { status: string }) {
  const color = status === "MATCHED" ? "bg-emerald-100 text-emerald-800" : status === "UNMATCHED" ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-800";
  return <span className={`status-pill ${color}`}>{status}</span>;
}
