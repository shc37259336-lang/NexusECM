"use client";

import Link from "next/link";
import { Search } from "lucide-react";
import { FormEvent, useState } from "react";

import { searchDrawings } from "@/services/api";
import type { SearchDrawing } from "@/types/domain";
import { StatusBadge } from "@/components/StatusBadge";
import { t } from "@/lib/i18n";

export function GlobalSearch() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchDrawing[]>([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setError(null);
    try {
      setResults(await searchDrawings(trimmed));
      setOpen(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("searchFailed"));
      setOpen(true);
    }
  }

  return (
    <div className="relative w-full max-w-md">
      <form onSubmit={handleSubmit}>
        <div className="flex h-8 items-center rounded border border-line bg-white px-2">
          <Search className="h-4 w-4 shrink-0 text-slate-400" />
          <input
            className="h-7 min-w-0 flex-1 border-0 bg-transparent px-2 text-sm outline-none"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("searchDrawingNo")}
          />
        </div>
      </form>
      {open ? (
        <div className="absolute right-0 z-20 mt-2 w-[520px] max-w-[calc(100vw-2rem)] border border-line bg-white shadow-lg">
          <div className="flex items-center justify-between border-b border-line px-3 py-2">
            <div className="text-xs font-semibold uppercase text-slate-500">{t("globalDrawingSearch")}</div>
            <button className="text-xs text-slate-500 hover:text-ink" onClick={() => setOpen(false)}>{t("close")}</button>
          </div>
          {error ? <div className="px-3 py-2 text-sm text-rose-700">{error}</div> : null}
          {!error && results.length === 0 ? <div className="px-3 py-6 text-sm text-slate-500">{t("noDrawingsFound")}</div> : null}
          {results.map((drawing) => (
            <Link
              key={drawing.id}
              className="grid grid-cols-[110px_minmax(0,1fr)_110px] gap-2 border-b border-line px-3 py-2 text-sm hover:bg-slate-50"
              href={`/drawings/${drawing.id}`}
              onClick={() => setOpen(false)}
            >
              <span className="font-mono font-semibold">{drawing.drawing_no}</span>
              <span className="truncate">{drawing.title}</span>
              <span><StatusBadge status={drawing.current_revision?.lifecycle_status} /></span>
              <span className="col-span-3 text-xs text-slate-500">{drawing.project.code} / {drawing.discipline ?? "-"}</span>
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}
