"use client";

import Link from "next/link";
import { FileSearch, FileSpreadsheet, FileUp, RefreshCw, ShieldCheck } from "lucide-react";
import { use, useEffect, useMemo, useState } from "react";

import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { Toolbar } from "@/components/Toolbar";
import { getDrawing, getProject, listDrawings } from "@/services/api";
import type { Drawing, DrawingDetail, Project } from "@/types/domain";
import { t } from "@/lib/i18n";

export default function DrawingRepositoryPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId: projectIdParam } = use(params);
  const projectId = Number(projectIdParam);
  const [project, setProject] = useState<Project | null>(null);
  const [drawings, setDrawings] = useState<Drawing[]>([]);
  const [selected, setSelected] = useState<DrawingDetail | null>(null);
  const [query, setQuery] = useState("");
  const [discipline, setDiscipline] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setError(null);
    try {
      const [projectData, drawingData] = await Promise.all([getProject(projectId), listDrawings(projectId)]);
      setProject(projectData);
      setDrawings(drawingData);
      if (drawingData[0]) {
        setSelected(await getDrawing(drawingData[0].id));
      } else {
        setSelected(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t("repositoryLoadFailed"));
    }
  }

  useEffect(() => {
    void load();
  }, [projectId]);

  async function selectDrawing(drawing: Drawing) {
    setSelected(await getDrawing(drawing.id));
  }

  const disciplines = Array.from(new Set(drawings.map((drawing) => drawing.discipline).filter(Boolean) as string[]));
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return drawings.filter((drawing) => {
      const matchesText = !needle || `${drawing.drawing_no} ${drawing.title} ${drawing.area ?? ""} ${drawing.system ?? ""}`.toLowerCase().includes(needle);
      const matchesDiscipline = !discipline || drawing.discipline === discipline;
      return matchesText && matchesDiscipline;
    });
  }, [drawings, query, discipline]);

  return (
    <AppShell>
      <Toolbar
        crumbs={[
          { label: t("projects"), href: "/" },
          { label: project?.code ?? `${t("project")} ${projectId}`, href: `/projects/${projectId}` },
          { label: t("drawingRepository") },
        ]}
        actions={
          <>
            <button className="text-button" onClick={load} title={t("refresh")}>
              <RefreshCw className="h-4 w-4" />
              {t("refresh")}
            </button>
            <Link className="text-button" href={`/projects/${projectId}/register-imports`}>
              <FileSpreadsheet className="h-4 w-4" />
              {t("drawingRegister")}
            </Link>
            <Link className="text-button" href={`/projects/${projectId}/file-inventory`}>
              <FileSearch className="h-4 w-4" />
              {t("fileInventory")}
            </Link>
            <Link className="text-button" href={`/projects/${projectId}/validation`}>
              <ShieldCheck className="h-4 w-4" />
              {t("validation")}
            </Link>
            <Link className="primary-button" href={`/projects/${projectId}/upload`}>
              <FileUp className="h-4 w-4" />
              {t("upload")}
            </Link>
          </>
        }
      />
      <main className="grid h-[calc(100vh-93px)] grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)_380px]">
        <aside className="border-r border-line bg-panel p-4">
          <h2 className="text-sm font-semibold">{t("filters")}</h2>
          <input className="field mt-3" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("drawingNumberOrTitle")} />
          <select className="field mt-3" value={discipline} onChange={(event) => setDiscipline(event.target.value)}>
            <option value="">{t("allDisciplines")}</option>
            {disciplines.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
          <div className="mt-5 border-t border-line pt-4 text-xs text-slate-500">
            <div>{t("totalDrawings")}：{drawings.length}</div>
            <div>{t("filtered")}：{filtered.length}</div>
          </div>
        </aside>
        <section className="overflow-auto bg-white">
          {error ? <div className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">{error}</div> : null}
          <table className="w-full table-fixed text-left text-sm">
            <thead className="sticky top-0 bg-slate-100 text-xs uppercase text-slate-600">
              <tr>
                <th className="w-36 px-3 py-2">{t("drawingNo")}</th>
                <th className="px-3 py-2">{t("title")}</th>
                <th className="w-28 px-3 py-2">{t("discipline")}</th>
                <th className="w-28 px-3 py-2">{t("area")}</th>
                <th className="w-32 px-3 py-2">{t("current")}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((drawing) => (
                <tr
                  key={drawing.id}
                  className={`cursor-pointer border-b border-line hover:bg-slate-50 ${selected?.id === drawing.id ? "bg-slate-100" : ""}`}
                  onClick={() => void selectDrawing(drawing)}
                >
                  <td className="px-3 py-2 font-mono font-semibold">{drawing.drawing_no}</td>
                  <td className="truncate px-3 py-2">{drawing.title}</td>
                  <td className="px-3 py-2">{drawing.discipline ?? "-"}</td>
                  <td className="px-3 py-2">{drawing.area ?? "-"}</td>
                  <td className="px-3 py-2">{drawing.current_revision_id ? t("assigned") : t("none")}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 ? <div className="p-8 text-sm text-slate-500">{t("noDrawingsFound")}</div> : null}
        </section>
        <aside className="border-l border-line bg-white p-4">
          {selected ? (
            <div>
              <div className="text-xs uppercase text-slate-500">{t("selectedDrawing")}</div>
              <h2 className="mt-1 font-mono text-lg font-semibold">{selected.drawing_no}</h2>
              <p className="mt-2 text-sm text-slate-700">{selected.title}</p>
              <div className="mt-4">
                <StatusBadge status={selected.current_revision?.lifecycle_status} />
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-y-2 text-sm">
                <dt className="text-slate-500">{t("currentRevision")}</dt>
                <dd className="text-right font-mono">{selected.current_revision?.revision_no ?? "-"}</dd>
                <dt className="text-slate-500">{t("discipline")}</dt>
                <dd className="text-right">{selected.discipline ?? "-"}</dd>
                <dt className="text-slate-500">{t("area")}</dt>
                <dd className="text-right">{selected.area ?? "-"}</dd>
                <dt className="text-slate-500">{t("system")}</dt>
                <dd className="text-right">{selected.system ?? "-"}</dd>
              </dl>
              <Link className="primary-button mt-5 w-full justify-center" href={`/drawings/${selected.id}`}>
                {t("detail")}
              </Link>
            </div>
          ) : (
            <div className="text-sm text-slate-500">{t("selectDrawing")}</div>
          )}
        </aside>
      </main>
    </AppShell>
  );
}
