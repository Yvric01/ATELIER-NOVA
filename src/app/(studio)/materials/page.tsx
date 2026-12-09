import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getMaterials } from "@/lib/data";
import { MaterialsLibrary } from "./library";

export const metadata = { title: "Matières — Atelier Nova" };

export default async function MaterialsPage() {
  const { userId, member } = await requireMember();
  const supabase = await createClient();
  const materials = await getMaterials(supabase);
  return <MaterialsLibrary materials={materials} userId={userId} isAdmin={member.role === "admin"} />;
}
