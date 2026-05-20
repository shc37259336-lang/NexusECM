import type { Drawing, DrawingCreateResponse, DrawingDetail, DrawingRevision, Project } from "@/types/domain";

const API_ROOT = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_ROOT}${path}`, {
    ...init,
    headers: init?.body instanceof FormData ? init.headers : {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

  if (!response.ok) {
    let message = `Request failed with ${response.status}`;
    try {
      const body = await response.json();
      message = body.detail ?? message;
    } catch {
      // Keep the HTTP status fallback.
    }
    throw new Error(message);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export function listProjects(): Promise<Project[]> {
  return request<Project[]>("/projects", { cache: "no-store" });
}

export function createProject(payload: { name: string; code: string; description?: string }): Promise<Project> {
  return request<Project>("/projects", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function getProject(projectId: number): Promise<Project> {
  return request<Project>(`/projects/${projectId}`, { cache: "no-store" });
}

export function listDrawings(projectId: number): Promise<Drawing[]> {
  return request<Drawing[]>(`/projects/${projectId}/drawings`, { cache: "no-store" });
}

export function getDrawing(drawingId: number): Promise<DrawingDetail> {
  return request<DrawingDetail>(`/drawings/${drawingId}`, { cache: "no-store" });
}

export function updateDrawing(drawingId: number, payload: Partial<Pick<Drawing, "title" | "discipline" | "area" | "system">>): Promise<Drawing> {
  return request<Drawing>(`/drawings/${drawingId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function createDrawingWithRevision(projectId: number, formData: FormData): Promise<DrawingCreateResponse> {
  removeEmptyFields(formData);
  return request<DrawingCreateResponse>(`/projects/${projectId}/drawings`, {
    method: "POST",
    body: formData,
  });
}

export function addRevision(drawingId: number, formData: FormData): Promise<DrawingRevision> {
  removeEmptyFields(formData);
  return request<DrawingRevision>(`/drawings/${drawingId}/revisions`, {
    method: "POST",
    body: formData,
  });
}

export function listRevisions(drawingId: number): Promise<DrawingRevision[]> {
  return request<DrawingRevision[]>(`/drawings/${drawingId}/revisions`, { cache: "no-store" });
}

export function voidRevision(revisionId: number, payload: { reason?: string; void_by?: string }): Promise<DrawingRevision> {
  return request<DrawingRevision>(`/revisions/${revisionId}/void`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function revisionDownloadUrl(revisionId: number): string {
  return `${API_ROOT}/revisions/${revisionId}/download`;
}

function removeEmptyFields(formData: FormData): void {
  for (const [key, value] of Array.from(formData.entries())) {
    if (typeof value === "string" && value.trim() === "") {
      formData.delete(key);
    }
  }
}
