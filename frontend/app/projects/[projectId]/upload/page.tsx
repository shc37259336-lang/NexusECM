"use client";

import Link from "next/link";
import { FileUp, Send } from "lucide-react";
import { FormEvent, use, useEffect, useState } from "react";

import { AppShell } from "@/components/AppShell";
import { Toolbar } from "@/components/Toolbar";
import { createDrawingWithRevision, getProject } from "@/services/api";
import type { Project } from "@/types/domain";

export default function UploadDrawingPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId: projectIdParam } = use(params);
  const projectId = Number(projectIdParam);
  const [project, setProject] = useState<Project | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getProject(projectId).then(setProject).catch((err) => setError(err instanceof Error ? err.message : "Failed to load project."));
  }, [projectId]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    const form = event.currentTarget;
    const formData = new FormData(form);
    try {
      const result = await createDrawingWithRevision(projectId, formData);
      setMessage(`Uploaded ${result.drawing.drawing_no} ${result.revision.revision_no}.`);
      form.reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <Toolbar
        crumbs={[
          { label: "Projects", href: "/" },
          { label: project?.code ?? `Project ${projectId}`, href: `/projects/${projectId}` },
          { label: "Upload Drawing" },
        ]}
        actions={<Link className="text-button" href={`/projects/${projectId}/drawings`}>Repository</Link>}
      />
      <main className="grid h-[calc(100vh-93px)] grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)_360px]">
        <aside className="border-r border-line bg-panel p-4">
          <FileUp className="h-5 w-5 text-steel" />
          <h1 className="mt-2 text-lg font-semibold">Upload First Revision</h1>
          <p className="mt-2 text-sm text-slate-600">Creates a Drawing object if the drawing number does not exist. If it already exists, the backend appends a new revision to the same Drawing.</p>
        </aside>
        <section className="overflow-auto bg-white p-4">
          {error ? <div className="mb-4 rounded border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</div> : null}
          {message ? <div className="mb-4 rounded border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{message}</div> : null}
          <form className="grid max-w-5xl grid-cols-1 gap-4 md:grid-cols-2" onSubmit={handleSubmit}>
            <label className="text-sm font-medium">
              Drawing No
              <input className="field mt-1" name="drawing_no" placeholder="A101" required />
            </label>
            <label className="text-sm font-medium">
              Revision No
              <input className="field mt-1" name="revision_no" placeholder="R01" required />
            </label>
            <label className="text-sm font-medium md:col-span-2">
              Title
              <input className="field mt-1" name="title" placeholder="Cleanroom general arrangement" required />
            </label>
            <label className="text-sm font-medium">
              Discipline
              <input className="field mt-1" name="discipline" placeholder="ARCH / HVAC / ELEC" />
            </label>
            <label className="text-sm font-medium">
              Lifecycle
              <select className="field mt-1" name="lifecycle_status" defaultValue="IFA" required>
                <option value="IFA">IFA</option>
                <option value="IFR">IFR</option>
                <option value="IFC">IFC</option>
                <option value="AS_BUILT">AS BUILT</option>
              </select>
            </label>
            <label className="text-sm font-medium">
              Area
              <input className="field mt-1" name="area" placeholder="FAB / SUBFAB" />
            </label>
            <label className="text-sm font-medium">
              System
              <input className="field mt-1" name="system" placeholder="CR / HVAC / UPW" />
            </label>
            <label className="text-sm font-medium">
              Issue Date
              <input className="field mt-1" name="issue_date" type="date" />
            </label>
            <label className="text-sm font-medium">
              DWG/PDF File
              <input className="mt-1 block w-full rounded border border-line bg-white px-3 py-2 text-sm" name="file" type="file" required />
            </label>
            <label className="text-sm font-medium md:col-span-2">
              Change Note
              <textarea className="min-h-24 w-full rounded border border-line bg-white px-3 py-2 text-sm" name="change_note" />
            </label>
            <div className="md:col-span-2">
              <button className="primary-button" disabled={busy} type="submit">
                <Send className="h-4 w-4" />
                Upload
              </button>
            </div>
          </form>
        </section>
        <aside className="border-l border-line bg-white p-4">
          <h2 className="text-sm font-semibold">Storage Rule</h2>
          <p className="mt-2 text-sm text-slate-600">Files are copied to backend uploads storage. The database stores name, path, and SHA-256 hash only.</p>
        </aside>
      </main>
    </AppShell>
  );
}
