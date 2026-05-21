"use client";

import Link from "next/link";
import { FileUp, Send } from "lucide-react";
import { FormEvent, use, useEffect, useState } from "react";

import { AppShell } from "@/components/AppShell";
import { Toolbar } from "@/components/Toolbar";
import { createDrawingWithRevision, getProject } from "@/services/api";
import type { Project } from "@/types/domain";
import { t } from "@/lib/i18n";

export default function UploadDrawingPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId: projectIdParam } = use(params);
  const projectId = Number(projectIdParam);
  const [project, setProject] = useState<Project | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getProject(projectId).then(setProject).catch((err) => setError(err instanceof Error ? err.message : t("projectLoadFailed")));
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
      setMessage(`${t("drawingUploaded")}：${result.drawing.drawing_no} ${result.revision.revision_no}`);
      form.reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("drawingUploadFailed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <Toolbar
        crumbs={[
          { label: t("projects"), href: "/" },
          { label: project?.code ?? `${t("project")} ${projectId}`, href: `/projects/${projectId}` },
          { label: t("uploadDrawing") },
        ]}
        actions={<Link className="text-button" href={`/projects/${projectId}/drawings`}>{t("drawingRepository")}</Link>}
      />
      <main className="grid h-[calc(100vh-93px)] grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)_360px]">
        <aside className="border-r border-line bg-panel p-4">
          <FileUp className="h-5 w-5 text-steel" />
          <h1 className="mt-2 text-lg font-semibold">{t("uploadFirstRevision")}</h1>
          <p className="mt-2 text-sm text-slate-600">{t("uploadDrawingHint")}</p>
        </aside>
        <section className="overflow-auto bg-white p-4">
          {error ? <div className="mb-4 rounded border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</div> : null}
          {message ? <div className="mb-4 rounded border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{message}</div> : null}
          <form className="grid max-w-5xl grid-cols-1 gap-4 md:grid-cols-2" onSubmit={handleSubmit}>
            <label className="text-sm font-medium">
              {t("drawingNo")}
              <input className="field mt-1" name="drawing_no" placeholder="A101" required />
            </label>
            <label className="text-sm font-medium">
              {t("revisionNo")}
              <input className="field mt-1" name="revision_no" placeholder="R01" required />
            </label>
            <label className="text-sm font-medium md:col-span-2">
              {t("title")}
              <input className="field mt-1" name="title" placeholder="洁净室总平面" required />
            </label>
            <label className="text-sm font-medium">
              {t("discipline")}
              <input className="field mt-1" name="discipline" placeholder="建筑 / 暖通 / 电气" />
            </label>
            <label className="text-sm font-medium">
              {t("lifecycle")}
              <select className="field mt-1" name="lifecycle_status" defaultValue="IFA" required>
                <option value="IFA">IFA</option>
                <option value="IFR">IFR</option>
                <option value="IFC">IFC</option>
                <option value="AS_BUILT">AS_BUILT</option>
              </select>
            </label>
            <label className="text-sm font-medium">
              {t("area")}
              <input className="field mt-1" name="area" placeholder="主厂房 / 下夹层" />
            </label>
            <label className="text-sm font-medium">
              {t("system")}
              <input className="field mt-1" name="system" placeholder="洁净室 / 暖通 / 超纯水" />
            </label>
            <label className="text-sm font-medium">
              {t("issueDate")}
              <input className="field mt-1" name="issue_date" type="date" />
            </label>
            <label className="text-sm font-medium">
              DWG/PDF {t("file")}
              <input className="mt-1 block w-full rounded border border-line bg-white px-3 py-2 text-sm" name="file" type="file" required />
            </label>
            <label className="text-sm font-medium md:col-span-2">
              {t("changeNote")}
              <textarea className="min-h-24 w-full rounded border border-line bg-white px-3 py-2 text-sm" name="change_note" />
            </label>
            <div className="md:col-span-2">
              <button className="primary-button" disabled={busy} type="submit">
                <Send className="h-4 w-4" />
                {t("upload")}
              </button>
            </div>
          </form>
        </section>
        <aside className="border-l border-line bg-white p-4">
          <h2 className="text-sm font-semibold">{t("storageRule")}</h2>
          <p className="mt-2 text-sm text-slate-600">{t("storageRuleHint")}</p>
        </aside>
      </main>
    </AppShell>
  );
}
