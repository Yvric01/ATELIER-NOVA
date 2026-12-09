"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { PROJECT_CATEGORIES, PROJECT_STATUSES, SEASONS } from "@/lib/constants";
import { Button, Field, Input, Modal, Select, Textarea, api, useToast } from "./ui";

export function NewProjectDialog({ open, onClose, collections, defaultCollection = "", defaultSeason = "autumn" }: {
  open: boolean; onClose: () => void; collections: { id: string; name: string }[]; defaultCollection?: string; defaultSeason?: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = useState({ name: "", description: "", category: "hoodie", season: defaultSeason, status: "idea", collectionId: defaultCollection });
  const [loading, setLoading] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const r = await api<{ id: string }>("/api/projects", { body: { ...form, collectionId: form.collectionId || null } });
      router.push(`/projects/${r.id}`);
    } catch (err) {
      toast((err as Error).message, "danger");
      setLoading(false);
    }
  }
  return (
    <Modal open={open} onClose={onClose} title="Nouveau projet">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Nom"><Input required value={form.name} onChange={set("name")} placeholder="Ex. Veste Nightshift" autoFocus /></Field>
        <Field label="Description" hint="facultatif"><Textarea rows={3} value={form.description} onChange={set("description")} placeholder="L'idée en quelques mots…" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Catégorie"><Select value={form.category} onChange={set("category")} options={PROJECT_CATEGORIES} /></Field>
          <Field label="Saison"><Select value={form.season} onChange={set("season")} options={SEASONS} /></Field>
          <Field label="Statut"><Select value={form.status} onChange={set("status")} options={PROJECT_STATUSES} /></Field>
          <Field label="Collection"><Select value={form.collectionId} onChange={set("collectionId")} options={[{ id: "", label: "Aucune" }, ...collections.map((c) => ({ id: c.id, label: c.name }))]} /></Field>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>Annuler</Button>
          <Button type="submit" variant="primary" loading={loading}>Créer et ouvrir le studio</Button>
        </div>
      </form>
    </Modal>
  );
}
