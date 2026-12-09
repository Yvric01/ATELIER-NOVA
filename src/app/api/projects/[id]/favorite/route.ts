import { NextResponse } from "next/server";
import { apiMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { errorResponse } from "@/lib/http";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { userId } = await apiMember();
    const supabase = await createClient();
    const { data: existing } = await supabase.from("studio_favorites").select("project_id").eq("project_id", id).eq("user_id", userId).maybeSingle();
    if (existing) {
      await supabase.from("studio_favorites").delete().eq("project_id", id).eq("user_id", userId);
      return NextResponse.json({ favorite: false });
    }
    const { error } = await supabase.from("studio_favorites").insert({ project_id: id, user_id: userId });
    if (error) return NextResponse.json({ error: "Projet inaccessible" }, { status: 403 });
    return NextResponse.json({ favorite: true });
  } catch (e) {
    return errorResponse(e);
  }
}
