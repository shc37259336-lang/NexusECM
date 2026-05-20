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
  issue_date: string | null;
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
