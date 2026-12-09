"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowUp, Check, Eraser, PenTool, Sparkles } from "lucide-react";
import type { Message } from "@/lib/types";
import type { DesignSpec } from "@/lib/design/spec";
import { seasonLabel } from "@/lib/constants";
import { Flat } from "@/components/flat";
import { Markdown } from "@/components/markdown";
import { Button, Working, api, cx, useToast } from "@/components/ui";

type Meta = { warnings?: string[]; proposedSpec?: DesignSpec | null; changeSummary?: string; appliedVersionId?: string };

const STARTERS = [
  "Ce produit est-il adapté à la saison prévue ? Que changerais-tu ?",
  "Quelles matières recommandes-tu pour le corps et les doublures ?",
  "Propose une version plus premium sans perdre l'identité.",
  "Vois-tu des incohérences techniques ou de fabrication ?",
];

export function StylistChat({ projectId, season, editable, messages, context }: {
  projectId: string; season: string; editable: boolean; messages: Message[]; context: { spec: DesignSpec | null; label: string | null };
}) {
  const router = useRouter();
  const toast = useToast();
  const [list, setList] = useState(messages);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => setList(messages), [messages]);
  useEffect(() => end.current?.scrollIntoView({ behavior: "smooth" }), [list.length, busy]);

  async function send(msg = text) {
    if (!msg.trim() || busy) return;
    const optimistic: Message = { id: `tmp-${Date.now()}`, project_id: projectId, role: "user", content: msg, meta: {}, created_at: new Date().toISOString() };
    setList((l) => [...l, optimistic]);
    setText("");
    setBusy(true);
    try {
      const r = await api<{ message: Message }>(`/api/projects/${projectId}/stylist`, { body: { message: msg } });
      setList((l) => [...l, r.message]);
      router.refresh();
    } catch (e) {
      setList((l) => l.filter((m) => m.id !== optimistic.id));
      setText(msg);
      toast((e as Error).message, "danger");
    } finally {
      setBusy(false);
    }
  }
  async function apply(m: Message) {
    try {
      const r = await api<{ id: string }>(`/api/projects/${projectId}/stylist/apply`, { body: { messageId: m.id } });
      toast("Proposition appliquée : nouvelle version créée", "ok");
      router.push(`/projects/${projectId}/editor?version=${r.id}`);
    } catch (e) {
      toast((e as Error).message, "danger");
    }
  }
  async function clear() {
    if (!confirm("Effacer toute la conversation de ce projet ?")) return;
    await api(`/api/projects/${projectId}/stylist`, { method: "DELETE" }).catch(() => null);
    setList([]);
    router.refresh();
  }

  return (
    <div className="mx-auto grid h-[calc(100vh-118px)] max-w-[1400px] gap-0 lg:grid-cols-[1fr_340px]">
      <section className="flex min-h-0 flex-col border-r border-line">
        <div className="flex-1 overflow-y-auto px-6 py-6 lg:px-10">
          {!list.length ? (
            <div className="mx-auto max-w-xl pt-10 text-center">
              <Sparkles className="mx-auto size-6 text-accent" />
              <h2 className="mt-3 font-display text-3xl">Le styliste conseil</h2>
              <p className="mt-2 text-sm text-muted">
                Discutez du produit comme avec un styliste expérimenté : saison ({seasonLabel(season).toLowerCase()}), usage, confort, matières, finitions, fabrication.
                Il argumente, signale les incohérences et peut proposer une modification applicable en un clic.
              </p>
              {editable ? (
                <div className="mt-6 grid gap-2 sm:grid-cols-2">
                  {STARTERS.map((s) => <button key={s} onClick={() => send(s)} className="rounded-lg border border-line-2 p-3 text-left text-sm text-muted hover:border-accent/50 hover:text-fg">{s}</button>)}
                </div>
              ) : null}
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-6">
              {list.map((m) => {
                const meta = m.meta as Meta;
                return m.role === "user" ? (
                  <div key={m.id} className="flex justify-end">
                    <p className="max-w-[80%] whitespace-pre-line rounded-2xl rounded-br-sm bg-panel-3 px-4 py-2.5 text-sm">{m.content}</p>
                  </div>
                ) : (
                  <div key={m.id} className="fade-up">
                    <p className="mb-1 text-[10px] uppercase tracking-[0.2em] text-accent">Styliste</p>
                    <Markdown text={m.content} className="prose-nv text-[15px] leading-relaxed text-[#d9d6ce]" />
                    {meta.warnings?.length ? (
                      <div className="mt-3 rounded-lg border border-warn/30 bg-warn/5 p-3 text-sm">
                        {meta.warnings.map((w) => <p key={w} className="flex gap-2 text-warn"><AlertTriangle className="mt-0.5 size-4 shrink-0" />{w}</p>)}
                      </div>
                    ) : null}
                    {meta.proposedSpec ? (
                      <div className="mt-3 flex items-center gap-4 rounded-xl border border-accent/30 bg-accent/5 p-3">
                        <div className="board grid w-40 shrink-0 grid-cols-2 gap-1 rounded-md p-1.5">
                          <Flat spec={meta.proposedSpec} view="front" idPrefix={`s${m.id.slice(0, 6)}f`} />
                          <Flat spec={meta.proposedSpec} view="back" idPrefix={`s${m.id.slice(0, 6)}b`} />
                        </div>
                        <div className="min-w-0 flex-1 text-sm">
                          <p className="text-fg">Proposition de modification</p>
                          <p className="text-muted">{meta.changeSummary}</p>
                          <div className="mt-2">
                            {meta.appliedVersionId ? (
                              <Link href={`/projects/${projectId}/editor?version=${meta.appliedVersionId}`}><Button size="sm" variant="outline" icon={<PenTool className="size-3.5" />}>Appliquée — ouvrir</Button></Link>
                            ) : editable ? (
                              <Button size="sm" variant="primary" icon={<Check className="size-3.5" />} onClick={() => apply(m)}>Appliquer (nouvelle version)</Button>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })}
              {busy ? <Working label="Le styliste réfléchit…" hint="10 à 60 s" /> : null}
              <div ref={end} />
            </div>
          )}
        </div>
        {editable ? (
          <div className="border-t border-line bg-panel/60 px-6 py-4 lg:px-10">
            <div className="mx-auto flex max-w-3xl items-end gap-2">
              <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} placeholder="Posez une question, demandez une modification…"
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
                className="min-h-[44px] flex-1 resize-none rounded-xl border border-line-2 bg-panel-2 px-4 py-2.5 text-sm focus:border-accent/60 focus:outline-none" />
              <Button variant="primary" className="h-11 w-11 !px-0" onClick={() => send()} disabled={!text.trim() || busy} icon={<ArrowUp className="size-4" />} title="Envoyer (Entrée)" />
            </div>
          </div>
        ) : null}
      </section>
      <aside className="hidden overflow-y-auto p-5 lg:block">
        <p className="text-[10px] uppercase tracking-[0.16em] text-dim">Contexte transmis au styliste</p>
        {context.spec ? (
          <>
            <p className="mt-1 text-sm text-fg">{context.label}</p>
            <div className="board mt-3 grid grid-cols-2 gap-1 rounded-lg p-2">
              <Flat spec={context.spec} view="front" idPrefix="ctxf" />
              <Flat spec={context.spec} view="back" idPrefix="ctxb" />
            </div>
          </>
        ) : <p className="mt-1 text-sm text-muted">Aucun prototype : le styliste s'appuie sur le brief.</p>}
        <p className="mt-4 text-xs text-dim">Le brief, la saison, la bibliothèque de matières et les 16 derniers messages sont aussi transmis.</p>
        {editable && list.length ? <Button size="sm" variant="ghost" className={cx("mt-6")} icon={<Eraser className="size-4" />} onClick={clear}>Effacer la conversation</Button> : null}
      </aside>
    </div>
  );
}
