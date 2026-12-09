import { z } from "zod";
import { PROJECT_CATEGORIES, PROJECT_STATUSES, SEASONS } from "@/lib/constants";

const ids = <T extends { id: string }>(arr: readonly T[]) => arr.map((x) => x.id) as [string, ...string[]];

export const ProjectCreate = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000).optional().default(""),
  category: z.enum(ids(PROJECT_CATEGORIES)),
  season: z.enum(ids(SEASONS)),
  status: z.enum(ids(PROJECT_STATUSES)).optional().default("idea"),
  collectionId: z.string().uuid().nullable().optional(),
});

export const BriefSchema = z.object({
  text: z.string().max(8000).optional(),
  mustHave: z.string().max(2000).optional(),
  mustAvoid: z.string().max(2000).optional(),
  usage: z.string().max(2000).optional(),
  answers: z.array(z.object({ question: z.string().max(500), answer: z.string().max(1000) })).max(10).optional(),
  analysis: z.unknown().optional(),
});

export const ProjectUpdate = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  category: z.enum(ids(PROJECT_CATEGORIES)).optional(),
  season: z.enum(ids(SEASONS)).optional(),
  status: z.enum(ids(PROJECT_STATUSES)).optional(),
  is_archived: z.boolean().optional(),
  collection_id: z.string().uuid().nullable().optional(),
  brief: BriefSchema.optional(),
});

export const uuid = z.string().uuid();

const list = z.array(z.string().trim().max(200)).max(20).default([]);
const gsm = z.number().int().min(10).max(2000).nullable().optional();
export const MaterialInput = z.object({
  name: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(60),
  composition: z.string().trim().min(2).max(300),
  weight_min_gsm: gsm,
  weight_max_gsm: gsm,
  weight_note: z.string().max(500).nullable().optional(),
  texture: z.string().max(300).nullable().optional(),
  properties: list, pros: list, cons: list, uses: list,
  seasons: z.array(z.enum(["spring", "summer", "autumn", "winter", "mid_season", "permanent"])).default([]),
  care: z.string().max(500).nullable().optional(),
  sustainability: z.string().max(500).nullable().optional(),
  swatch_color: z.string().max(7).default("#777777"),
  pattern: z.string().max(20).default("solid"),
});

