/** Types des lignes de base de données (miroir de supabase/migrations). */
import type { DesignSpec } from "@/lib/design/spec";

export type Role = "admin" | "collaborator";

export interface Member {
  user_id: string;
  email: string;
  display_name: string | null;
  role: Role;
  status: "active" | "revoked";
  can_create_projects: boolean;
  invited_by: string | null;
  created_at: string;
}

export interface ProjectBrief {
  text?: string;
  mustHave?: string;
  mustAvoid?: string;
  usage?: string;
  answers?: { question: string; answer: string }[];
  analysis?: unknown;
}

export interface Project {
  id: string;
  owner_id: string;
  name: string;
  description: string | null;
  category: string;
  season: string;
  status: string;
  is_archived: boolean;
  collection_id: string | null;
  brief: ProjectBrief;
  selected_concept_id: string | null;
  cover_path: string | null;
  created_at: string;
  updated_at: string;
}

export interface PaletteColor {
  name: string;
  hex: string;
  role: string;
}

export interface Concept {
  id: string;
  project_id: string;
  generation_id: string | null;
  parent_concept_id: string | null;
  variant_label: string | null;
  title: string;
  tagline: string | null;
  description: string | null;
  rationale: string | null;
  palette: PaletteColor[];
  construction: string[];
  materials: { zone: string; material: string; reason: string }[];
  spec: DesignSpec;
  is_selected: boolean;
  created_at: string;
}

export interface Version {
  id: string;
  project_id: string;
  concept_id: string | null;
  version_number: number;
  label: string | null;
  spec: DesignSpec;
  created_by: string | null;
  created_at: string;
}

export interface Asset {
  id: string;
  project_id: string;
  kind: "inspiration" | "sketch" | "photo" | "logo" | "render" | "export";
  storage_path: string;
  mime_type: string | null;
  caption: string | null;
  concept_id: string | null;
  version_id: string | null;
  meta: Record<string, unknown>;
  created_at: string;
}

export interface Material {
  id: string;
  slug: string;
  name: string;
  category: string;
  composition: string;
  weight_min_gsm: number | null;
  weight_max_gsm: number | null;
  weight_note: string | null;
  texture: string | null;
  properties: string[];
  pros: string[];
  cons: string[];
  uses: string[];
  seasons: string[];
  care: string | null;
  sustainability: string | null;
  swatch_color: string;
  pattern: string;
  is_builtin: boolean;
}

export interface Collection {
  id: string;
  owner_id: string;
  name: string;
  season: string;
  description: string | null;
  brief: string | null;
  identity: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface Message {
  id: string;
  project_id: string;
  role: "user" | "assistant";
  content: string;
  meta: Record<string, unknown>;
  created_at: string;
}
