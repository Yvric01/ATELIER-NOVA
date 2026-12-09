"use client";
import { Plus, X } from "lucide-react";
import { cx } from "./ui";

export type Status = "confirmed" | "estimated" | "to_confirm";
export const STATUS_META: Record<Status, { label: string; cls: string }> = {
  confirmed: { label: "Confirmé", cls: "border-ok/40 bg-ok/10 text-ok" },
  estimated: { label: "Estimé IA", cls: "border-accent/40 bg-accent/10 text-accent" },
  to_confirm: { label: "À confirmer", cls: "border-warn/40 bg-warn/10 text-warn" },
};

const cell = "w-full rounded border border-transparent bg-transparent px-1.5 py-1 text-[13px] text-fg focus:border-accent/50 focus:bg-panel-2 focus:outline-none disabled:text-muted";

export function StatusPill({ value, onChange, editable }: { value: Status; onChange?: (s: Status) => void; editable?: boolean }) {
  const next: Record<Status, Status> = { estimated: "confirmed", confirmed: "to_confirm", to_confirm: "estimated" };
  return (
    <button type="button" disabled={!editable} onClick={() => onChange?.(next[value])} title={editable ? "Cliquer pour changer le statut" : undefined}
      className={cx("whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-wider", STATUS_META[value].cls, editable && "cursor-pointer")}>
      {STATUS_META[value].label}
    </button>
  );
}

/** Tableau éditable générique (lignes d'objets à champs texte + statut éventuel). */
export function EditableTable<T extends Record<string, unknown>>({ rows, columns, onChange, editable, blank }: {
  rows: T[]; columns: { key: keyof T & string; label: string; width?: string }[]; onChange: (rows: T[]) => void; editable: boolean; blank: T;
}) {
  const hasStatus = rows.some((r) => "status" in r) || "status" in blank;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left">
        <thead>
          <tr className="border-b border-line text-[10px] uppercase tracking-[0.12em] text-dim">
            {columns.map((c) => <th key={c.key} className="px-1.5 py-2 font-normal" style={{ width: c.width }}>{c.label}</th>)}
            {hasStatus ? <th className="w-28 px-1.5 py-2 font-normal">Statut</th> : null}
            {editable ? <th className="w-8" /> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-line/60 align-top">
              {columns.map((c) => (
                <td key={c.key} className="px-0.5 py-0.5">
                  <textarea rows={1} disabled={!editable} value={String(r[c.key] ?? "")}
                    onChange={(e) => onChange(rows.map((x, j) => (j === i ? { ...x, [c.key]: e.target.value } : x)))}
                    className={cx(cell, "resize-none [field-sizing:content]")} />
                </td>
              ))}
              {hasStatus ? (
                <td className="px-1.5 py-1.5"><StatusPill value={(r.status as Status) ?? "estimated"} editable={editable} onChange={(s) => onChange(rows.map((x, j) => (j === i ? { ...x, status: s } : x)))} /></td>
              ) : null}
              {editable ? (
                <td><button type="button" onClick={() => onChange(rows.filter((_, j) => j !== i))} className="p-1.5 text-dim hover:text-danger" title="Supprimer la ligne"><X className="size-3.5" /></button></td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
      {editable ? (
        <button type="button" onClick={() => onChange([...rows, { ...blank }])} className="mt-2 flex items-center gap-1 text-xs text-muted hover:text-accent"><Plus className="size-3.5" /> Ajouter une ligne</button>
      ) : null}
    </div>
  );
}

export function EditableList({ items, onChange, editable, ordered }: { items: string[]; onChange: (v: string[]) => void; editable: boolean; ordered?: boolean }) {
  return (
    <div className="space-y-1">
      {items.map((it, i) => (
        <div key={i} className="flex items-start gap-2">
          <span className="w-5 shrink-0 pt-1.5 text-right font-mono text-[11px] text-dim">{ordered ? `${i + 1}.` : "—"}</span>
          <textarea rows={1} disabled={!editable} value={it} onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))} className={cx(cell, "flex-1 resize-none [field-sizing:content]")} />
          {editable ? <button type="button" onClick={() => onChange(items.filter((_, j) => j !== i))} className="p-1.5 text-dim hover:text-danger"><X className="size-3.5" /></button> : null}
        </div>
      ))}
      {editable ? <button type="button" onClick={() => onChange([...items, ""])} className="ml-7 flex items-center gap-1 text-xs text-muted hover:text-accent"><Plus className="size-3.5" /> Ajouter</button> : null}
    </div>
  );
}
