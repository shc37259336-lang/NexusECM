import type {
  Drawing,
  FileScanBatch,
  FileScanBatchDetail,
  DrawingCreateResponse,
  DrawingDetail,
  DrawingPackage,
  DrawingRevision,
  PackageSnapshot,
  Package,
  PackageDrawing,
  Project,
  PackageCurrentDrawingSet,
  RegisterImport,
  RegisterImportDiff,
  RegisterImportResult,
  RegisterVsFilesReport,
  SearchDrawing,
} from "@/types/domain";

const API_ROOT = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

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
    throw new ApiError(message, response.status);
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

export function listPackages(projectId: number): Promise<Package[]> {
  return request<Package[]>(`/projects/${projectId}/packages`, { cache: "no-store" });
}

export function createPackage(projectId: number, payload: { name: string; code: string; description?: string }): Promise<Package> {
  return request<Package>(`/projects/${projectId}/packages`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function getPackage(packageId: number): Promise<Package> {
  return request<Package>(`/packages/${packageId}`, { cache: "no-store" });
}

export function updatePackage(packageId: number, payload: Partial<Pick<Package, "name" | "code" | "description">>): Promise<Package> {
  return request<Package>(`/packages/${packageId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deletePackage(packageId: number): Promise<void> {
  return request<void>(`/packages/${packageId}`, { method: "DELETE" });
}

export function bindDrawingToPackage(packageId: number, drawingId: number): Promise<DrawingPackage> {
  return request<DrawingPackage>(`/packages/${packageId}/drawings/${drawingId}`, { method: "POST" });
}

export function removeDrawingFromPackage(packageId: number, drawingId: number): Promise<void> {
  return request<void>(`/packages/${packageId}/drawings/${drawingId}`, { method: "DELETE" });
}

export function listPackageDrawings(packageId: number): Promise<PackageDrawing[]> {
  return request<PackageDrawing[]>(`/packages/${packageId}/drawings`, { cache: "no-store" });
}

export function searchDrawings(drawingNo: string): Promise<SearchDrawing[]> {
  return request<SearchDrawing[]>(`/search/drawings?drawing_no=${encodeURIComponent(drawingNo)}`, { cache: "no-store" });
}

export function registerTemplateUrl(): string {
  return `${API_ROOT}/register-imports/template`;
}

export function uploadRegisterImport(projectId: number, formData: FormData): Promise<RegisterImportResult> {
  removeEmptyFields(formData);
  return request<RegisterImportResult>(`/projects/${projectId}/register-imports`, {
    method: "POST",
    body: formData,
  });
}

export function listRegisterImports(projectId: number): Promise<RegisterImport[]> {
  return request<RegisterImport[]>(`/projects/${projectId}/register-imports`, { cache: "no-store" });
}

export function getRegisterImport(importId: number): Promise<RegisterImportResult> {
  return request<RegisterImportResult>(`/register-imports/${importId}`, { cache: "no-store" });
}

export function reprocessRegisterImport(importId: number): Promise<RegisterImportResult> {
  return request<RegisterImportResult>(`/register-imports/${importId}/process`, { method: "POST" });
}

export function createFileScan(projectId: number, payload: { scan_name: string; root_path: string; scanned_by?: string; remark?: string }): Promise<FileScanBatchDetail> {
  return request<FileScanBatchDetail>(`/projects/${projectId}/file-scans`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function listFileScans(projectId: number): Promise<FileScanBatch[]> {
  return request<FileScanBatch[]>(`/projects/${projectId}/file-scans`, { cache: "no-store" });
}

export function getFileScan(scanId: number): Promise<FileScanBatchDetail> {
  return request<FileScanBatchDetail>(`/file-scans/${scanId}`, { cache: "no-store" });
}

export function getRegisterVsFilesReport(projectId: number): Promise<RegisterVsFilesReport> {
  return request<RegisterVsFilesReport>(`/projects/${projectId}/validation/register-vs-files`, { cache: "no-store" });
}

export function getPackageCurrentDrawingSet(projectId: number, packageId: number): Promise<PackageCurrentDrawingSet> {
  return request<PackageCurrentDrawingSet>(`/projects/${projectId}/packages/${packageId}/current-drawing-set`, { cache: "no-store" });
}

export function getRegisterImportDiff(projectId: number, fromImportId: number, toImportId: number): Promise<RegisterImportDiff> {
  return request<RegisterImportDiff>(`/projects/${projectId}/register-imports/diff?from_import_id=${fromImportId}&to_import_id=${toImportId}`, { cache: "no-store" });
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

export function getIssueHistory(drawingId: number): Promise<DrawingRevision[]> {
  return request<DrawingRevision[]>(`/drawings/${drawingId}/issue-history`, { cache: "no-store" });
}

export function getPackageHistory(drawingId: number): Promise<PackageSnapshot[]> {
  return request<PackageSnapshot[]>(`/drawings/${drawingId}/package-history`, { cache: "no-store" });
}

export function getCurrentPackages(drawingId: number): Promise<Package[]> {
  return request<Package[]>(`/drawings/${drawingId}/current-packages`, { cache: "no-store" });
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
