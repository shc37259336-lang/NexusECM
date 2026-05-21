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

export type FileMatchStatus = "MATCHED" | "UNMATCHED" | "DUPLICATE_HASH" | "AMBIGUOUS" | "IGNORED";

export interface DrawingFileInventory {
  id: number;
  project_id: number;
  scan_batch_id: number;
  file_name: string;
  file_path: string;
  file_ext: string;
  file_size: number;
  file_hash: string;
  detected_drawing_no: string | null;
  matched_drawing_id: number | null;
  matched_revision_id: number | null;
  match_status: FileMatchStatus;
}

export interface FileScanBatch {
  id: number;
  project_id: number;
  scan_name: string;
  scanned_at: string;
  scanned_by: string | null;
  root_path: string;
  file_count: number;
  matched_count: number;
  unmatched_count: number;
  duplicate_hash_count: number;
  remark: string | null;
  created_at: string;
  updated_at: string;
}

export interface FileScanBatchDetail extends FileScanBatch {
  inventory: DrawingFileInventory[];
}

export interface ValidationFileDetail {
  file_name: string;
  file_path: string;
  file_hash: string;
  match_status: FileMatchStatus;
  detected_drawing_no: string | null;
}

export interface RegisterVsFilesRow {
  drawing_no: string;
  latest_revision: string | null;
  expected_file_name: string | null;
  match_status: string;
  matched_file_name: string | null;
  matched_file_path: string | null;
  warning: string | null;
}

export interface RegisterVsFilesReport {
  registered_drawings_total: number;
  matched_files: number;
  missing_files: number;
  unregistered_files: number;
  duplicate_files: number;
  ambiguous_files: number;
  rows: RegisterVsFilesRow[];
  unregistered_file_details: ValidationFileDetail[];
  duplicate_file_details: ValidationFileDetail[];
  ambiguous_file_details: ValidationFileDetail[];
}

export interface PackageCurrentDrawingSetRow {
  drawing_id: number;
  drawing_no: string;
  drawing_title: string;
  latest_revision: string | null;
  issue_date: string | null;
  issue_purpose: string | null;
  matched_file_status: string;
  file_path: string | null;
}

export interface PackageCurrentDrawingSet {
  package: Package;
  drawings: PackageCurrentDrawingSetRow[];
}

export interface RegisterImportDiff {
  from_import_id: number;
  to_import_id: number;
  new_drawings: string[];
  removed_drawings: string[];
  title_changes: Array<{ drawing_no: string; from_title: string; to_title: string }>;
  latest_revision_changes: Array<{ drawing_no: string; from_revision: string | null; to_revision: string | null }>;
  package_ownership_changes: Array<{ drawing_no: string; from_packages: string | null; to_packages: string | null }>;
  issue_history_additions: Array<{ drawing_no: string; issue_revision: string; issue_date: string | null; issue_purpose: string | null }>;
}
