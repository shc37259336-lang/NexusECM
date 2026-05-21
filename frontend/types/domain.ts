export type LifecycleStatus = "IFA" | "IFR" | "IFC" | "AS_BUILT" | "SUPERSEDED" | "VOID";

export interface Project {
  id: number;
  name: string;
  code: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface DrawingRevision {
  id: number;
  drawing_id: number;
  revision_no: string;
  lifecycle_status: LifecycleStatus;
  file_name: string;
  file_path: string;
  file_hash: string;
  issue_revision: string | null;
  issue_date: string | null;
  issue_purpose: string | null;
  issue_order: number | null;
  title_block_summary: string | null;
  change_note: string | null;
  is_current: boolean;
  is_void: boolean;
  void_reason: string | null;
  void_at: string | null;
  void_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Drawing {
  id: number;
  project_id: number;
  drawing_no: string;
  title: string;
  discipline: string | null;
  area: string | null;
  system: string | null;
  current_revision_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface DrawingDetail extends Drawing {
  current_revision: DrawingRevision | null;
  revisions: DrawingRevision[];
}

export interface DrawingCreateResponse {
  drawing: Drawing;
  revision: DrawingRevision;
}

export interface Package {
  id: number;
  project_id: number;
  name: string;
  code: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface DrawingPackage {
  drawing_id: number;
  package_id: number;
}

export interface PackageDrawing {
  id: number;
  project_id: number;
  drawing_no: string;
  title: string;
  discipline: string | null;
  area: string | null;
  system: string | null;
  current_revision_id: number | null;
  current_revision: DrawingRevision | null;
  current_revision_warning: "NO_CURRENT_REVISION" | null;
}

export interface SearchDrawing extends PackageDrawing {
  project: Project;
}

export interface RegisterImportSummary {
  total_rows: number;
  drawings_created: number;
  drawings_updated: number;
  issues_created: number;
  issues_skipped_as_duplicates: number;
  packages_created: number;
  package_snapshots_created: number;
  files_matched: number;
  files_unmatched: number;
  warnings: string[];
  errors: string[];
  drawings_processed?: number | null;
  issues_parsed?: number | null;
}

export interface RegisterImport {
  id: number;
  project_id: number;
  register_name: string;
  register_version: string | null;
  imported_at: string;
  imported_by: string | null;
  file_name: string;
  file_path: string;
  file_hash: string;
  remark: string | null;
  created_at: string;
  updated_at: string;
}

export interface RegisterImportResult extends RegisterImport {
  summary: RegisterImportSummary;
}

export interface PackageSnapshot {
  id: number;
  drawing_id: number;
  register_import_id: number;
  packages_raw: string | null;
  imported_at: string;
  created_at: string;
  updated_at: string;
}
