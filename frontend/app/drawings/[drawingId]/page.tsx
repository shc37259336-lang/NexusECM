"use client";

import Link from "next/link";
import { FilePlus2, Save } from "lucide-react";
import { FormEvent, use, useEffect, useState } from "react";

import { AppShell } from "@/components/AppShell";
import { RevisionHistoryPanel } from "@/components/RevisionHistoryPanel";
import { StatusBadge } from "@/components/StatusBadge";
import { Toolbar } from "@/components/Toolbar";
import { addRevision, getDrawing, updateDrawing } from "@/services/api";
import type { DrawingDetail } from "@/types/domain";

export default function DrawingDetailPage({ params }: { params: Promise<{ drawingId: string }> }) {
  const { drawingId: drawingIdParam } = use(params);
  const drawingId = Number(drawingIdParam);
  const [drawing, setDrawing] = useState<DrawingDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function load() {
    setError(null);
    try {
      setDrawing(await getDrawing(drawingId));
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
