"use client";

import Link from "next/link";
import { FolderPlus, RefreshCw } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";

import { AppShell } from "@/components/AppShell";
import { Toolbar } from "@/components/Toolbar";
import { ApiError, createProject, listProjects } from "@/services/api";
import type { Project } from "@/types/domain";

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
      setError(err instanceof Error ? err.message : "Failed to load projects.");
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
      setMessage(`Project ${project.code} created.`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setError("Project code already exists.");
      } else {
        setError(err instanceof Error ? err.message : "Failed to create project.");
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
        crumbs={[{ label: "Projects" }]}
        actions={
          <button className="text-button" onClick={() => void loadProjects()} title="Refresh projects">
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        }
      />
      <main className="grid h-[calc(100vh-93px)] grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)_360px]">
        <aside className="border-r border-line bg-panel p-4">
          <h2 className="text-sm font-semibold">Filters</h2>
          <input className="field mt-3" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search project" />
          <form className="mt-5 space-y-2 border-t border-line pt-4" onSubmit={handleCreate}>
            <h3 className="text-sm font-semibold">New Project</h3>
            <input className="field" name="code" placeholder="Project code" required />
            <input className="field" name="name" placeholder="Project name" required />
            <textarea className="min-h-20 w-full rounded border border-line bg-white px-3 py-2 text-sm" name="description" placeholder="Description" />
            <button className="primary-button w-full justify-center" disabled={submitting} type="submit">
              <FolderPlus className="h-4 w-4" />
              {submitting ? "Creating" : "Create"}
            </button>
          </form>
        </aside>
        <section className="overflow-auto bg-white">
          {error ? <div className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">{error}</div> : null}
          {message ? <div className="border-b border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{message}</div> : null}
          <table className="w-full table-fixed text-left text-sm">
            <thead className="sticky top-0 bg-slate-100 text-xs uppercase text-slate-600">
              <tr>
                <th className="w-32 px-3 py-2">Code</th>
                <th className="px-3 py-2">Name</th>
                <th className="px-3 py-2">Description</th>
                <th className="w-40 px-3 py-2">Updated</th>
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
          {!loading && filtered.length === 0 ? <div className="p-8 text-sm text-slate-500">No projects found.</div> : null}
        </section>
        <aside className="border-l border-line bg-white p-4">
          {selected ? (
            <div>
              <div className="text-xs uppercase text-slate-500">Selected Project</div>
              <h1 className="mt-1 text-xl font-semibold">{selected.name}</h1>
              <div className="mt-2 font-mono text-sm text-steel">{selected.code}</div>
              <p className="mt-4 text-sm text-slate-600">{selected.description ?? "No description."}</p>
              <div className="mt-5 flex gap-2">
                <Link className="primary-button" href={`/projects/${selected.id}`}>
                  Open
                </Link>
                <Link className="text-button" href={`/projects/${selected.id}/upload`}>
                  Upload
                </Link>
              </div>
            </div>
          ) : (
            <div className="text-sm text-slate-500">Select a project.</div>
          )}
        </aside>
      </main>
    </AppShell>
  );
}
