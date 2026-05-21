"use client";

import Link from "next/link";
import { FolderPlus, RefreshCw } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";

import { AppShell } from "@/components/AppShell";
import { Toolbar } from "@/components/Toolbar";
import { ApiError, createProject, listProjects } from "@/services/api";
import type { Project } from "@/types/domain";
import { t } from "@/lib/i18n";

export default function ProjectListPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function loadProjects(preferredProjectId?: number) {
    setLoading(true);
    setError(null);
    try {
      const data = await listProjects();
      setProjects(data);
      setSelectedId((current) => preferredProjectId ?? current ?? data[0]?.id ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("projectsLoadFailed"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadProjects();
  }, []);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setSubmitting(true);
    setError(null);
    setMessage(null);
    try {
      const project = await createProject({
        name: String(form.get("name") ?? ""),
        code: String(form.get("code") ?? ""),
        description: String(form.get("description") ?? ""),
      });
      formElement.reset();
      await loadProjects(project.id);
      setMessage(`${t("projectCreated")}：${project.code}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setError(t("projectCodeExists"));
      } else {
        setError(err instanceof Error ? err.message : t("failed"));
      }
    } finally {
      setSubmitting(false);
    }
  }

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return projects;
    return projects.filter((project) =>
      `${project.code} ${project.name} ${project.description ?? ""}`.toLowerCase().includes(needle),
    );
  }, [projects, query]);

  const selected = projects.find((project) => project.id === selectedId) ?? filtered[0] ?? null;

  return (
    <AppShell>
      <Toolbar
        crumbs={[{ label: t("projects") }]}
        actions={
          <button className="text-button" onClick={() => void loadProjects()} title={t("refresh")}>
            <RefreshCw className="h-4 w-4" />
            {t("refresh")}
          </button>
        }
      />
      <main className="grid h-[calc(100vh-93px)] grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)_360px]">
        <aside className="border-r border-line bg-panel p-4">
          <h2 className="text-sm font-semibold">{t("filters")}</h2>
          <input className="field mt-3" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("searchProject")} />
          <form className="mt-5 space-y-2 border-t border-line pt-4" onSubmit={handleCreate}>
            <h3 className="text-sm font-semibold">{t("newProject")}</h3>
            <input className="field" name="code" placeholder={t("projectCode")} required />
            <input className="field" name="name" placeholder={t("projectName")} required />
            <textarea className="min-h-20 w-full rounded border border-line bg-white px-3 py-2 text-sm" name="description" placeholder={t("description")} />
            <button className="primary-button w-full justify-center" disabled={submitting} type="submit">
              <FolderPlus className="h-4 w-4" />
              {submitting ? t("creating") : t("create")}
            </button>
          </form>
        </aside>
        <section className="overflow-auto bg-white">
          {error ? <div className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">{error}</div> : null}
          {message ? <div className="border-b border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{message}</div> : null}
          <table className="w-full table-fixed text-left text-sm">
            <thead className="sticky top-0 bg-slate-100 text-xs uppercase text-slate-600">
              <tr>
                <th className="w-32 px-3 py-2">{t("code")}</th>
                <th className="px-3 py-2">{t("name")}</th>
                <th className="px-3 py-2">{t("description")}</th>
                <th className="w-40 px-3 py-2">{t("updated")}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((project) => (
                <tr
                  key={project.id}
                  className={`cursor-pointer border-b border-line hover:bg-slate-50 ${selected?.id === project.id ? "bg-slate-100" : ""}`}
                  onClick={() => setSelectedId(project.id)}
                >
                  <td className="px-3 py-2 font-mono font-semibold">{project.code}</td>
                  <td className="truncate px-3 py-2">{project.name}</td>
                  <td className="truncate px-3 py-2 text-slate-600">{project.description ?? "-"}</td>
                  <td className="px-3 py-2 text-xs text-slate-500">{new Date(project.updated_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && filtered.length === 0 ? <div className="p-8 text-sm text-slate-500">{t("noProjectsFound")}</div> : null}
        </section>
        <aside className="border-l border-line bg-white p-4">
          {selected ? (
            <div>
              <div className="text-xs uppercase text-slate-500">{t("selectedProject")}</div>
              <h1 className="mt-1 text-xl font-semibold">{selected.name}</h1>
              <div className="mt-2 font-mono text-sm text-steel">{selected.code}</div>
              <p className="mt-4 text-sm text-slate-600">{selected.description ?? t("noDescription")}</p>
              <div className="mt-5 border-t border-line pt-4">
                <h2 className="text-sm font-semibold">{t("projectDashboardNav")}</h2>
                <div className="mt-3 grid grid-cols-1 gap-2">
                  <Link className="primary-button w-full justify-center" href={`/projects/${selected.id}`}>
                    {t("projectOverview")}
                  </Link>
                  <Link className="text-button w-full justify-center" href={`/projects/${selected.id}/drawings`}>
                    {t("drawings")}
                  </Link>
                  <Link className="text-button w-full justify-center" href={`/projects/${selected.id}/register-imports`}>
                    {t("drawingRegister")}
                  </Link>
                  <Link className="text-button w-full justify-center" href={`/projects/${selected.id}/file-inventory`}>
                    {t("fileInventory")}
                  </Link>
                  <Link className="text-button w-full justify-center" href={`/projects/${selected.id}`}>
                    {t("packageManagement")}
                  </Link>
                  <Link className="text-button w-full justify-center" href={`/projects/${selected.id}/validation`}>
                    {t("validation")}
                  </Link>
                  <Link className="text-button w-full justify-center" href={`/projects/${selected.id}/register-imports/diff`}>
                    {t("importDiff")}
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-sm text-slate-500">{t("selectProject")}</div>
          )}
        </aside>
      </main>
    </AppShell>
  );
}
