"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Archive, ArchiveRestore, Copy, ShieldCheck, Trash2 } from "lucide-react";
import type { Member, Project } from "@/lib/types";
import { PROJECT_CATEGORIES, SEASONS } from "@/lib/constants";
import { Badge, Button, Card, Field, Input, Select, Textarea, api, cx, useToast } from "@/components/ui";

export function ProjectSettings({ project, editable, canManage, isAdmin, owner, members, access, collections }: {
  project: Project; editable: boolean; canManage: boolean; isAdmin: boolean; owner: Member | null; members: Member[];
  access: Record<string, "view" | "edit">; collections: { id: string; name: string }[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = useState({
    name: project.name, description: project.description ?? "", category: project.category, season: project.season, collection_id: project.collection_id ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [acc, setAcc] = useState(access);

  async function save() {
    setSaving(true);
    try {
      await api(`/api/projects/${project.id}`, { method: "PATCH", body: { ...form, collection_id: form.collection_id || null } });
      toast("Projet mis à jour", "ok");
      router.refresh();
    } catch (e) { toast((e as Error).message, "danger"); } finally { setSaving(false); }
  }
  async function setAccess(userId: string, permission: "view" | "edit" | null) {
    const prev = acc[userId];
    setAcc((a) => { const n = { ...a }; if (permission) n[userId] = permission; else delete n[userId]; return n; });
    try { await api(`/api/projects/${project.id}/access`, { method: "PUT", body: { userId, permission } }); }
    catch (e) { setAcc((a) => ({ ...a, [userId]: prev })); toast((e as Error).message, "danger"); }
  }
  async function act(kind: "archive" | "duplicate" | "delete") {
    try {
      if (kind === "duplicate") {
        const r = await api<{ id: string }>(`/api/projects/${project.id}/duplicate`, { method: "POST" });
        router.push(`/projects/${r.id}`);
      } else if (kind === "archive") {
        await api(`/api/projects/${project.id}`, { method: "PATCH", body: { is_archived: !project.is_archived } });
        router.refresh();
      } else {
        if (prompt(`Pour confirmer la suppression définitive, tapez le nom du projet : ${project.name}`) !== project.name) return;
        await api(`/api/projects/${project.id}`, { method: "DELETE" });
        router.push("/");
        router.refresh();
      }
    } catch (e) { toast((e as Error).message, "danger"); }
  }

  return (
    <div className="mx-auto grid max-w-[1200px] gap-6 px-6 py-8 lg:grid-cols-2 lg:px-8">
      <Card className="p-6">
        <h2 className="font-display text-2xl">Informations</h2>
        <fieldset disabled={!editable} className="mt-4 space-y-4">
          <Field label="Nom"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={120} /></Field>
          <Field label="Description"><Textarea rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Catégorie"><Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} options={PROJECT_CATEGORIES} /></Field>
            <Field label="Saison"><Select value={form.season} onChange={(e) => setForm({ ...form, season: e.target.value })} options={SEASONS} /></Field>
          </div>
          <Field label="Collection"><Select value={form.collection_id} onChange={(e) => setForm({ ...form, collection_id: e.target.value })} options={[{ id: "", label: "Aucune" }, ...collections.map((c) => ({ id: c.id, label: c.name }))]} /></Field>
          {editable ? <Button variant="primary" loading={saving} onClick={save}>Enregistrer</Button> : null}
        </fieldset>
      </Card>

      <Card className="p-6">
        <h2 className="flex items-center gap-2 font-display text-2xl"><ShieldCheck className="size-5 text-accent" /> Accès au projet</h2>
        <p className="mt-1 text-sm text-muted">L'administrateur voit tous les projets. Les collaborateurs ne voient que les projets partagés avec eux.</p>
        <div className="mt-4 rounded-lg border border-line p-3 text-sm">
          <span className="text-muted">Propriétaire : </span>{owner ? owner.display_name || owner.email : "—"} <Badge tone="accent" className="ml-1">tous droits</Badge>
        </div>
        <ul className="mt-3 divide-y divide-line">
          {members.map((m) => (
            <li key={m.user_id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm">{m.display_name || m.email}</p>
                <p className="truncate text-xs text-dim">{m.email}</p>
              </div>
              <div className="flex rounded-md border border-line-2 p-0.5">
                {([[null, "Aucun"], ["view", "Lecture"], ["edit", "Édition"]] as const).map(([p, l]) => (
                  <button key={l} disabled={!canManage} onClick={() => setAccess(m.user_id, p)}
                    className={cx("rounded px-2.5 py-1 text-xs disabled:cursor-not-allowed", (acc[m.user_id] ?? null) === p ? "bg-panel-3 text-fg" : "text-muted hover:text-fg")}>{l}</button>
                ))}
              </div>
            </li>
          ))}
          {!members.length ? <li className="py-3 text-sm text-muted">Aucun collaborateur actif. {isAdmin ? "Invitez-en depuis Administration › Équipe." : ""}</li> : null}
        </ul>
        <p className="mt-3 text-xs text-dim">Lecture : consulter le projet. Édition : proposer des concepts, modifier, enregistrer des versions, générer.</p>
      </Card>

      {canManage ? (
        <Card className="p-6 lg:col-span-2">
          <h2 className="font-display text-2xl">Actions</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button icon={<Copy className="size-4" />} onClick={() => act("duplicate")}>Dupliquer</Button>
            <Button icon={project.is_archived ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />} onClick={() => act("archive")}>{project.is_archived ? "Restaurer" : "Archiver"}</Button>
            <Button variant="danger" icon={<Trash2 className="size-4" />} onClick={() => act("delete")}>Supprimer définitivement</Button>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
