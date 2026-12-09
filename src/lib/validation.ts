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
