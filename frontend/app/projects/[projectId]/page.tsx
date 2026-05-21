"use client";

import Link from "next/link";
import { FileSearch, FileSpreadsheet, FileUp, PackagePlus, ShieldCheck, Table2 } from "lucide-react";
import { FormEvent, use, useEffect, useState } from "react";

import { AppShell } from "@/components/AppShell";
import { Toolbar } from "@/components/Toolbar";
import { createPackage, getProject, listDrawings, listPackages } from "@/services/api";
import type { Drawing, Package, Project } from "@/types/domain";
import { t } from "@/lib/i18n";

export default function ProjectDetailPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId: projectIdParam } = use(params);
  const projectId = Number(projectIdParam);
  const [project, setProject] = useState<Project | null>(null);
  const [drawings, setDrawings] = useState<Drawing[]>([]);
  const [packages, setPackages] = useState<Package[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    try {
      const [projectData, drawingData, packageData] = await Promise.all([
        getProject(projectId),
        listDrawings(projectId),
        listPackages(projectId),
      ]);
      setProject(projectData);
      setDrawings(drawingData);
      setPackages(packageData);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("projectLoadFailed"));
    }
  }

  useEffect(() => {
    void load();
  }, [projectId]);

  async function handleCreatePackage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    try {
      await createPackage(projectId, {
        code: String(formData.get("code") ?? ""),
        name: String(formData.get("name") ?? ""),
        description: String(formData.get("description") ?? ""),
      });
      form.reset();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("failed"));
    }
  }

  return (
    <AppShell>
      <Toolbar
        crumbs={[{ label: t("projects"), href: "/" }, { label: project?.code ?? `${t("project")} ${projectId}` }]}
        actions={
          <>
            <Link className="text-button" href={`/projects/${projectId}/drawings`}>
              <Table2 className="h-4 w-4" />
              {t("drawingRepository")}
            </Link>
            <Link className="text-button" href={`/projects/${projectId}/register-imports`}>
              <FileSpreadsheet className="h-4 w-4" />
              {t("drawingRegister")}
            </Link>
            <Link className="text-button" href={`/projects/${projectId}/file-inventory`}>
              <FileSearch className="h-4 w-4" />
              {t("fileInventory")}
            </Link>
            <Link className="primary-button" href={`/projects/${projectId}/upload`}>
              <FileUp className="h-4 w-4" />
              {t("upload")}
            </Link>
          </>
        }
      />
      <main className="grid h-[calc(100vh-93px)] grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)_360px]">
        <aside className="border-r border-line bg-panel p-4">
          <div className="text-xs uppercase text-slate-500">{t("project")}</div>
          <h1 className="mt-1 text-lg font-semibold">{project?.name ?? t("loading")}</h1>
          <dl className="mt-4 space-y-2 text-sm">
            <div>
              <dt className="text-xs text-slate-500">{t("code")}</dt>
              <dd className="font-mono">{project?.code ?? "-"}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">{t("description")}</dt>
              <dd>{project?.description ?? "-"}</dd>
            </div>
          </dl>
        </aside>
        <section className="overflow-auto bg-white">
          {error ? <div className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">{error}</div> : null}
          <div className="border-b border-line px-4 py-3">
            <h2 className="text-sm font-semibold">{t("drawingRegister")}</h2>
            <p className="mt-1 text-xs text-slate-500">{t("totalDrawings")}：{drawings.length}</p>
          </div>
          <table className="w-full table-fixed text-left text-sm">
            <thead className="bg-slate-100 text-xs uppercase text-slate-600">
              <tr>
                <th className="w-36 px-3 py-2">{t("drawingNo")}</th>
                <th className="px-3 py-2">{t("title")}</th>
                <th className="w-28 px-3 py-2">{t("discipline")}</th>
                <th className="w-28 px-3 py-2">{t("area")}</th>
              </tr>
            </thead>
            <tbody>
              {drawings.slice(0, 20).map((drawing) => (
                <tr key={drawing.id} className="border-b border-line hover:bg-slate-50">
                  <td className="px-3 py-2 font-mono font-semibold">
                    <Link href={`/drawings/${drawing.id}`}>{drawing.drawing_no}</Link>
                  </td>
                  <td className="truncate px-3 py-2">{drawing.title}</td>
                  <td className="px-3 py-2">{drawing.discipline ?? "-"}</td>
                  <td className="px-3 py-2">{drawing.area ?? "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <aside className="border-l border-line bg-white p-4">
          <h2 className="text-sm font-semibold">{t("projectDashboardNav")}</h2>
          <div className="mt-3 space-y-2">
            <Link className="primary-button w-full justify-center" href={`/projects/${projectId}/drawings`}>
              {t("drawings")}
            </Link>
            <Link className="text-button w-full justify-center" href={`/projects/${projectId}/upload`}>
              {t("uploadDrawing")}
            </Link>
            <Link className="text-button w-full justify-center" href={`/projects/${projectId}/register-imports`}>
              {t("drawingRegister")}
            </Link>
            <Link className="text-button w-full justify-center" href={`/projects/${projectId}/file-inventory`}>
              {t("fileInventory")}
            </Link>
            <Link className="text-button w-full justify-center" href={`/projects/${projectId}/validation`}>
              <ShieldCheck className="h-4 w-4" />
              {t("validation")}
            </Link>
            <Link className="text-button w-full justify-center" href={`/projects/${projectId}/register-imports/diff`}>
              {t("importDiff")}
            </Link>
          </div>
          <div className="mt-6 border-t border-line pt-4">
            <h2 className="text-sm font-semibold">{t("packageManagement")}</h2>
            <div className="mt-3 max-h-52 overflow-auto border border-line">
              {packages.map((pkg) => (
                <Link key={pkg.id} className="block border-b border-line px-3 py-2 text-sm hover:bg-slate-50" href={`/packages/${pkg.id}`}>
                  <span className="font-mono font-semibold">{pkg.code}</span>
                  <span className="ml-2 text-slate-600">{pkg.name}</span>
                </Link>
              ))}
              {packages.length === 0 ? <div className="px-3 py-6 text-sm text-slate-500">{t("noPackages")}</div> : null}
            </div>
            <form className="mt-3 space-y-2" onSubmit={handleCreatePackage}>
              <input className="field" name="code" placeholder={t("packageCode")} required />
              <input className="field" name="name" placeholder={t("packageName")} required />
              <textarea className="min-h-16 w-full rounded border border-line bg-white px-3 py-2 text-sm" name="description" placeholder={t("description")} />
              <button className="primary-button w-full justify-center" type="submit">
                <PackagePlus className="h-4 w-4" />
                {t("createPackage")}
              </button>
            </form>
          </div>
        </aside>
      </main>
    </AppShell>
  );
}
