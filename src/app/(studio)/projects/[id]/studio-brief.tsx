"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { AlertTriangle, ArrowRight, ImagePlus, Lightbulb, Sparkles, Trash2, Wand2 } from "lucide-react";
import type { Asset, Project } from "@/lib/types";
import type { BriefAnalysis } from "@/lib/ai/schemas";
import { Badge, Button, Card, Field, Textarea, Working, api, cx, useToast } from "@/components/ui";
import { uploadAsset } from "@/components/project/upload";

type AssetView = Asset & { url: string | null };
const KINDS = [
  { id: "inspiration", label: "Inspirations", hint: "Ambiances, matières, couleurs" },
  { id: "sketch", label: "Croquis", hint: "Vos dessins, même rapides" },
  { id: "photo", label: "Photos", hint: "Produits ou détails de référence" },
  { id: "logo", label: "Logos", hint: "Utilisables dans l'éditeur" },
] as const;

export function StudioBrief({ project, editable, assets, analysis, conceptCount }: {
  project: Project; editable: boolean; assets: AssetView[]; analysis: BriefAnalysis | null; conceptCount: number;
}) {
  const router = useRouter();
  const toast = useToast();
  const b = project.brief ?? {};
  const [text, setText] = useState(b.text ?? "");
  const [mustHave, setMustHave] = useState(b.mustHave ?? "");
  const [mustAvoid, setMustAvoid] = useState(b.mustAvoid ?? "");
  const [usage, setUsage] = useState(b.usage ?? "");
  const [answers, setAnswers] = useState<Record<string, string>>(
    Object.fromEntries((b.answers ?? []).map((a) => [a.question, a.answer])),
  );
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState<null | "analyze" | "generate">(null);
  const [count, setCount] = useState(3);
  const [uploading, setUploading] = useState<string | null>(null);
  const dirty = text !== (b.text ?? "") || mustHave !== (b.mustHave ?? "") || mustAvoid !== (b.mustAvoid ?? "") || usage !== (b.usage ?? "")
    || JSON.stringify(answers) !== JSON.stringify(Object.fromEntries((b.answers ?? []).map((a) => [a.question, a.answer])));

  async function save(silent = false) {
    setSaving(true);
    try {
      await api(`/api/projects/${project.id}`, {
        method: "PATCH",
        body: {
          brief: {
            text, mustHave, mustAvoid, usage,
            answers: Object.entries(answers).filter(([, v]) => v.trim()).map(([question, answer]) => ({ question, answer })).slice(0, 10),
          },
        },
      });
      if (!silent) toast("Brief enregistré", "ok");
      router.refresh();
      return true;
    } catch (e) {
      toast((e as Error).message, "danger");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function analyze() {
    if (dirty && !(await save(true))) return;
    setBusy("analyze");
    try {
      await api(`/api/projects/${project.id}/analyze`, { method: "POST" });
      router.refresh();
    } catch (e) {
      toast((e as Error).message, "danger");
    } finally {
      setBusy(null);
    }
  }

  async function generate() {
    if (dirty && !(await save(true))) return;
    setBusy("generate");
    try {
      await api(`/api/projects/${project.id}/concepts`, { body: { count } });
      toast("Concepts générés", "ok");
      router.push(`/projects/${project.id}/concepts`);
      router.refresh();
    } catch (e) {
      toast((e as Error).message, "danger");
      setBusy(null);
    }
  }

  async function onFiles(kind: (typeof KINDS)[number]["id"], files: FileList | null) {
    if (!files?.length) return;
    setUploading(kind);
    try {
      for (const f of Array.from(files).slice(0, 8)) await uploadAsset(project.id, f, kind);
      toast(`${files.length > 1 ? "Fichiers ajoutés" : "Fichier ajouté"}`, "ok");
      router.refresh();
    } catch (e) {
      toast((e as Error).message, "danger");
    } finally {
      setUploading(null);
    }
  }

  async function removeAsset(a: AssetView) {
    if (!confirm("Supprimer ce fichier ?")) return;
    try {
      await api(`/api/projects/${project.id}/assets/${a.id}`, { method: "DELETE" });
      router.refresh();
    } catch (e) {
      toast((e as Error).message, "danger");
    }
  }

  return (
    <div className="mx-auto grid max-w-[1500px] gap-8 px-6 py-8 lg:px-8 xl:grid-cols-[minmax(0,1fr)_440px]">
      <div className="space-y-8">
        <section>
          <p className="text-[11px] uppercase tracking-[0.2em] text-accent">01 — Intention</p>
          <h2 className="mt-1 font-display text-3xl">Le brief créatif</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Décrivez librement le produit : l'idée, l'univers, l'usage, les sensations recherchées. Le styliste IA le lit avec vos images, pose des questions puis propose des concepts.
          </p>
          <div className="mt-5 space-y-4">
            <Field label="Description libre">
              <Textarea rows={7} value={text} disabled={!editable} onChange={(e) => setText(e.target.value)}
                placeholder="Ex. Une doudoune courte inspirée de l'alpinisme des années 90, très volumineuse, pour la ville en hiver. Look premium mais discret…" />
            </Field>
            <div className="grid gap-4 md:grid-cols-3">
              <Field label="Éléments indispensables">
                <Textarea rows={4} value={mustHave} disabled={!editable} onChange={(e) => setMustHave(e.target.value)} placeholder="Capuche amovible, poches mains zippées…" />
              </Field>
              <Field label="Éléments à éviter">
                <Textarea rows={4} value={mustAvoid} disabled={!editable} onChange={(e) => setMustAvoid(e.target.value)} placeholder="Logo visible, couleurs fluo…" />
              </Field>
              <Field label="Usage & contexte">
                <Textarea rows={4} value={usage} disabled={!editable} onChange={(e) => setUsage(e.target.value)} placeholder="Trajets urbains, vélo, pluie fréquente…" />
              </Field>
            </div>
            {editable ? (
              <div className="flex items-center gap-3">
                <Button onClick={() => save()} loading={saving} disabled={!dirty}>Enregistrer le brief</Button>
                {dirty ? <span className="text-xs text-warn">Modifications non enregistrées</span> : null}
              </div>
            ) : null}
          </div>
        </section>

        <section>
          <p className="text-[11px] uppercase tracking-[0.2em] text-accent">02 — Références</p>
          <h2 className="mt-1 font-display text-3xl">Images & croquis</h2>
          <p className="mt-1 text-sm text-muted">Les six images les plus récentes (inspirations, croquis, photos) sont analysées par l'IA. Fichiers privés, accessibles uniquement aux membres autorisés.</p>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {KINDS.map((k) => (
              <AssetBin key={k.id} kind={k} items={assets.filter((a) => a.kind === k.id)} editable={editable}
                uploading={uploading === k.id} onFiles={(f) => onFiles(k.id, f)} onRemove={removeAsset} />
            ))}
          </div>
        </section>
      </div>

      <aside className="space-y-5 xl:sticky xl:top-36 xl:self-start">
        <Card className="p-5">
          <div className="flex items-center gap-2">
            <Sparkles className="size-4 text-accent" />
            <h3 className="font-display text-2xl">Lecture du styliste</h3>
          </div>
          {busy === "analyze" ? (
            <div className="mt-4"><Working label="Analyse du brief et des images…" hint="20 à 60 s" /></div>
          ) : analysis ? (
            <AnalysisView analysis={analysis} answers={answers} setAnswers={setAnswers} editable={editable} />
          ) : (
            <p className="mt-3 text-sm text-muted">L'IA reformule votre intention, détecte les incohérences, pose les questions utiles et suggère des améliorations.</p>
          )}
          {editable ? (
            <Button className="mt-4 w-full" variant="outline" icon={<Wand2 className="size-4" />} onClick={analyze}
              disabled={!text.trim() || busy !== null}>
              {analysis ? "Relancer l'analyse" : "Analyser le brief"}
            </Button>
          ) : null}
        </Card>

        <Card className="p-5">
          <h3 className="font-display text-2xl">Générer des concepts</h3>
          <p className="mt-1 text-sm text-muted">
            Concepts réellement distincts, chacun avec dessins à plat face/dos, palette, matières, détails de construction et justification.
          </p>
          {busy === "generate" ? (
            <div className="mt-4"><Working label="Création des concepts…" hint="1 à 3 min selon la complexité" /></div>
          ) : editable ? (
            <>
              <div className="mt-4 flex gap-2">
                {[2, 3, 4].map((n) => (
                  <button key={n} onClick={() => setCount(n)}
                    className={cx("h-9 flex-1 rounded-md border text-sm", count === n ? "border-accent bg-accent/10 text-accent" : "border-line-2 text-muted hover:text-fg")}>
                    {n} concepts
                  </button>
                ))}
              </div>
              <Button className="mt-3 w-full" variant="primary" size="lg" icon={<Sparkles className="size-4" />} onClick={generate} disabled={!text.trim() || busy !== null}>
                Générer
              </Button>
            </>
          ) : null}
          {conceptCount > 0 ? (
            <Link href={`/projects/${project.id}/concepts`} className="mt-4 flex items-center justify-between rounded-md border border-line-2 px-3 py-2 text-sm text-muted hover:text-fg">
              {conceptCount} concept{conceptCount > 1 ? "s" : ""} existant{conceptCount > 1 ? "s" : ""} <ArrowRight className="size-4" />
            </Link>
          ) : null}
        </Card>
      </aside>
    </div>
  );
}

function AssetBin({ kind, items, editable, uploading, onFiles, onRemove }: {
  kind: (typeof KINDS)[number]; items: AssetView[]; editable: boolean; uploading: boolean;
  onFiles: (f: FileList | null) => void; onRemove: (a: AssetView) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="rounded-xl border border-line bg-panel p-4"
      onDragOver={(e) => editable && e.preventDefault()}
      onDrop={(e) => { if (!editable) return; e.preventDefault(); onFiles(e.dataTransfer.files); }}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-fg">{kind.label} <span className="text-dim">({items.length})</span></p>
          <p className="text-xs text-dim">{kind.hint}</p>
        </div>
        {editable ? (
          <>
            <input ref={input} type="file" hidden multiple accept={kind.id === "logo" ? "image/png,image/svg+xml,image/webp,image/jpeg" : "image/png,image/jpeg,image/webp,image/gif"}
              onChange={(e) => { onFiles(e.target.files); e.target.value = ""; }} />
            <Button size="sm" variant="ghost" loading={uploading} icon={<ImagePlus className="size-4" />} onClick={() => input.current?.click()}>Ajouter</Button>
          </>
        ) : null}
      </div>
      {items.length ? (
        <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {items.map((a) => (
            <div key={a.id} className={cx("group relative aspect-square overflow-hidden rounded-md border border-line", kind.id === "logo" ? "bg-paper" : "bg-panel-2")}>
              {a.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={a.url} alt={a.caption ?? kind.label} className={cx("size-full", kind.id === "logo" ? "object-contain p-2" : "object-cover")} />
              ) : null}
              {editable ? (
                <button onClick={() => onRemove(a)} className="absolute right-1 top-1 rounded bg-black/70 p-1 text-white opacity-0 transition-opacity group-hover:opacity-100" title="Supprimer">
                  <Trash2 className="size-3.5" />
                </button>
              ) : null}
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-3 rounded-md border border-dashed border-line-2 py-6 text-center text-xs text-dim">{editable ? "Glissez des fichiers ici" : "Aucun fichier"}</p>
      )}
    </div>
  );
}

function AnalysisView({ analysis, answers, setAnswers, editable }: {
  analysis: BriefAnalysis; answers: Record<string, string>; setAnswers: (f: (a: Record<string, string>) => Record<string, string>) => void; editable: boolean;
}) {
  return (
    <div className="mt-4 space-y-5 text-sm">
      <p className="leading-relaxed text-fg">{analysis.understanding}</p>
      {analysis.keywords.length ? (
        <div className="flex flex-wrap gap-1.5">{analysis.keywords.map((k) => <Badge key={k}>{k}</Badge>)}</div>
      ) : null}
      {analysis.inspirationNotes ? <p className="text-muted"><span className="text-dim">Images : </span>{analysis.inspirationNotes}</p> : null}
      {analysis.constraints.length ? (
        <div>
          <p className="mb-1 text-[11px] uppercase tracking-[0.14em] text-dim">Contraintes identifiées</p>
          <ul className="list-disc space-y-0.5 pl-4 text-muted">{analysis.constraints.map((c) => <li key={c}>{c}</li>)}</ul>
        </div>
      ) : null}
      {analysis.inconsistencies.map((i) => (
        <div key={i.issue} className="rounded-lg border border-warn/30 bg-warn/5 p-3">
          <p className="flex items-center gap-2 text-warn"><AlertTriangle className="size-4" /> {i.issue}</p>
          <p className="mt-1 text-muted">{i.explanation}</p>
          {i.alternatives.length ? <ul className="mt-1 list-disc pl-4 text-muted">{i.alternatives.map((a) => <li key={a}>{a}</li>)}</ul> : null}
        </div>
      ))}
      {analysis.questions.length ? (
        <div className="space-y-3">
          <p className="text-[11px] uppercase tracking-[0.14em] text-dim">Questions du styliste</p>
          {analysis.questions.map((q) => (
            <div key={q.question}>
              <p className="text-fg">{q.question}</p>
              <p className="text-xs text-dim">{q.why}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {q.suggestions.map((s) => (
                  <button key={s} disabled={!editable} onClick={() => setAnswers((a) => ({ ...a, [q.question]: s }))}
                    className={cx("rounded-full border px-2.5 py-0.5 text-xs", answers[q.question] === s ? "border-accent bg-accent/10 text-accent" : "border-line-2 text-muted hover:text-fg")}>
                    {s}
                  </button>
                ))}
              </div>
              <input disabled={!editable} value={answers[q.question] ?? ""} onChange={(e) => setAnswers((a) => ({ ...a, [q.question]: e.target.value }))}
                placeholder="Votre réponse…" className="mt-2 h-8 w-full rounded-md border border-line-2 bg-panel-2 px-2.5 text-xs focus:border-accent/60 focus:outline-none" />
            </div>
          ))}
          <p className="text-xs text-dim">Les réponses sont enregistrées avec le brief et prises en compte à la génération.</p>
        </div>
      ) : null}
      {analysis.improvements.length ? (
        <div>
          <p className="mb-1 flex items-center gap-1.5 text-[11px] uppercase tracking-[0.14em] text-dim"><Lightbulb className="size-3.5" /> Pistes d'amélioration</p>
          <ul className="list-disc space-y-0.5 pl-4 text-muted">{analysis.improvements.map((c) => <li key={c}>{c}</li>)}</ul>
        </div>
      ) : null}
      <p className={cx("text-xs", analysis.readyToGenerate ? "text-ok" : "text-warn")}>
        {analysis.readyToGenerate ? "Le brief est suffisant pour générer des concepts." : "Répondez aux questions pour des concepts plus justes (la génération reste possible)."}
      </p>
    </div>
  );
}
