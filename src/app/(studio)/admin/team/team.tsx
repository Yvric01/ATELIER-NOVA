"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Copy, KeyRound, ShieldCheck, UserMinus, UserPlus, UserCheck } from "lucide-react";
import type { Member } from "@/lib/types";
import { Badge, Button, Card, Field, Input, Modal, SectionTitle, Select, api, useToast } from "@/components/ui";

export function Team({ members, me, shared, adminReady, max }: {
  members: Member[]; me: string; shared: Record<string, { name: string; permission: string }[]>; adminReady: boolean; max: number;
}) {
  const router = useRouter();
  const toast = useToast();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [link, setLink] = useState<{ title: string; url: string | null; note: string } | null>(null);
  const activeCollabs = members.filter((m) => m.role === "collaborator" && m.status === "active").length;

  async function patch(m: Member, body: Record<string, unknown>, msg: string) {
    try { await api(`/api/admin/members/${m.user_id}`, { method: "PATCH", body }); toast(msg, "ok"); router.refresh(); }
    catch (e) { toast((e as Error).message, "danger"); }
  }
  async function reset(m: Member) {
    try {
      const r = await api<{ link: string }>(`/api/admin/members/${m.user_id}/link`, { method: "POST" });
      setLink({ title: `Lien de mot de passe — ${m.email}`, url: r.link, note: "Lien à usage unique, valable environ 24 h (selon la configuration Supabase). Transmettez-le par un canal de confiance." });
    } catch (e) { toast((e as Error).message, "danger"); }
  }

  return (
    <div className="mx-auto max-w-[1200px] px-6 py-10 lg:px-10">
      <SectionTitle eyebrow="Administration" title={<>L&apos;<em className="text-accent">équipe</em></>}>
        <Button variant="primary" icon={<UserPlus className="size-4" />} onClick={() => setInviteOpen(true)} disabled={!adminReady}>Inviter</Button>
      </SectionTitle>
      {!adminReady ? <p className="mb-6 rounded-lg border border-warn/30 bg-warn/5 p-4 text-sm text-warn">Ajoutez SUPABASE_SERVICE_ROLE_KEY aux variables serveur pour pouvoir inviter des membres.</p> : null}
      <p className="-mt-4 mb-6 text-sm text-muted">{activeCollabs}/{max} collaborateurs actifs. Un collaborateur ne voit que les projets partagés avec lui (onglet Paramètres de chaque projet) et ceux qu&apos;il crée.</p>

      <Card>
        <ul className="divide-y divide-line">
          {members.map((m) => (
            <li key={m.user_id} className="flex flex-wrap items-center gap-4 p-5">
              <div className="flex size-10 items-center justify-center rounded-full bg-panel-3 font-display text-lg text-accent">{(m.display_name || m.email)[0]?.toUpperCase()}</div>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-sm">{m.display_name || m.email.split("@")[0]}
                  {m.user_id === me ? <Badge>vous</Badge> : null}
                  {m.role === "admin" ? <Badge tone="accent"><ShieldCheck className="mr-1 inline size-3" />Administrateur</Badge> : <Badge>Collaborateur</Badge>}
                  {m.status === "revoked" ? <Badge tone="danger">Accès révoqué</Badge> : null}
                </p>
                <p className="text-xs text-dim">{m.email} · depuis le {new Date(m.created_at).toLocaleDateString("fr-FR")}</p>
                {m.role === "collaborator" ? (
                  <p className="mt-1 text-xs text-muted">{shared[m.user_id]?.length ? `Projets partagés : ${shared[m.user_id].map((s) => `${s.name} (${s.permission === "edit" ? "édition" : "lecture"})`).join(", ")}` : "Aucun projet partagé"}</p>
                ) : null}
              </div>
              {m.user_id !== me ? (
                <div className="flex flex-wrap items-center gap-2">
                  {m.role === "collaborator" ? (
                    <label className="flex items-center gap-1.5 text-xs text-muted">
                      <input type="checkbox" className="accent-[#d6b98c]" checked={m.can_create_projects} onChange={(e) => patch(m, { can_create_projects: e.target.checked }, "Droit mis à jour")} />
                      Peut créer des projets
                    </label>
                  ) : null}
                  <Select className="h-8 w-40 text-xs" value={m.role} onChange={(e) => confirm(e.target.value === "admin" ? "Donner un accès complet (administrateur) ?" : "Rétrograder en collaborateur ?") && patch(m, { role: e.target.value }, "Rôle mis à jour")}
                    options={[{ id: "collaborator", label: "Collaborateur" }, { id: "admin", label: "Administrateur" }]} />
                  {m.status === "active" ? (
                    <>
                      <Button size="sm" variant="ghost" icon={<KeyRound className="size-4" />} onClick={() => reset(m)} disabled={!adminReady}>Lien mot de passe</Button>
                      <Button size="sm" variant="danger" icon={<UserMinus className="size-4" />} onClick={() => confirm(`Révoquer l'accès de ${m.email} ? Effet immédiat.`) && patch(m, { status: "revoked" }, "Accès révoqué")}>Révoquer</Button>
                    </>
                  ) : (
                    <Button size="sm" variant="outline" icon={<UserCheck className="size-4" />} onClick={() => patch(m, { status: "active" }, "Accès réactivé")}>Réactiver</Button>
                  )}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      </Card>

      <InviteDialog open={inviteOpen} onClose={() => setInviteOpen(false)} onDone={(r, email) => {
        setInviteOpen(false);
        router.refresh();
        setLink(r.existing
          ? { title: `${email} ajouté`, url: null, note: "Ce compte existe déjà sur ce projet Supabase : la personne se connecte avec son mot de passe actuel. Si besoin, générez un lien de mot de passe depuis la liste." }
          : { title: `Invitation — ${email}`, url: r.link, note: "Aucun e-mail n'est envoyé automatiquement. Copiez ce lien (usage unique) et transmettez-le par un canal de confiance : il permet de choisir un mot de passe." });
      }} />
      <Modal open={!!link} onClose={() => setLink(null)} title={link?.title ?? ""}>
        <p className="text-sm text-muted">{link?.note}</p>
        {link?.url ? (
          <div className="mt-4 flex gap-2">
            <Input readOnly value={link.url} onFocus={(e) => e.target.select()} className="font-mono text-xs" />
            <Button icon={<Copy className="size-4" />} onClick={() => { navigator.clipboard.writeText(link.url!); toast("Lien copié", "ok"); }}>Copier</Button>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

function InviteDialog({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (r: { link: string | null; existing: boolean }, email: string) => void }) {
  const toast = useToast();
  const [f, setF] = useState({ email: "", displayName: "", role: "collaborator", canCreateProjects: true });
  const [busy, setBusy] = useState(false);
  async function go(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api<{ link: string | null; existing: boolean }>("/api/admin/invite", { body: f });
      onDone(r, f.email);
      setF({ email: "", displayName: "", role: "collaborator", canCreateProjects: true });
    } catch (err) { toast((err as Error).message, "danger"); } finally { setBusy(false); }
  }
  return (
    <Modal open={open} onClose={onClose} title="Inviter un membre">
      <form onSubmit={go} className="space-y-4">
        <Field label="E-mail"><Input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoFocus /></Field>
        <Field label="Nom affiché" hint="facultatif"><Input value={f.displayName} onChange={(e) => setF({ ...f, displayName: e.target.value })} /></Field>
        <Field label="Rôle"><Select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} options={[{ id: "collaborator", label: "Collaborateur — projets autorisés uniquement" }, { id: "admin", label: "Administrateur — accès complet" }]} /></Field>
        {f.role === "collaborator" ? (
          <label className="flex items-center gap-2 text-sm text-muted"><input type="checkbox" className="accent-[#d6b98c]" checked={f.canCreateProjects} onChange={(e) => setF({ ...f, canCreateProjects: e.target.checked })} /> Peut créer ses propres projets</label>
        ) : null}
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Annuler</Button><Button type="submit" variant="primary" loading={busy}>Générer l&apos;invitation</Button></div>
      </form>
    </Modal>
  );
}
