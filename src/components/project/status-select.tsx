"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PROJECT_STATUSES } from "@/lib/constants";
import { Badge, api, cx, useToast } from "@/components/ui";

export function StatusSelect({ projectId, status, editable, label }: { projectId: string; status: string; editable: boolean; label: string }) {
  const router = useRouter();
  const toast = useToast();
  const [value, setValue] = useState(status);
  if (!editable) return <Badge tone="accent">{label}</Badge>;
  const idx = PROJECT_STATUSES.findIndex((s) => s.id === value);
  return (
    <div className="flex items-center gap-1" title="Avancement du projet">
      {PROJECT_STATUSES.map((s, i) => (
        <button
          key={s.id}
          onClick={async () => {
            const prev = value;
            setValue(s.id);
            try {
              await api(`/api/projects/${projectId}`, { method: "PATCH", body: { status: s.id } });
              router.refresh();
            } catch (e) {
              setValue(prev);
              toast((e as Error).message, "danger");
            }
          }}
          className={cx(
            "group flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] transition-colors",
            i === idx ? "bg-accent/15 text-accent ring-1 ring-accent/40" : i < idx ? "text-muted hover:text-fg" : "text-dim hover:text-muted",
          )}
        >
          <span className={cx("size-1.5 rounded-full", i <= idx ? "bg-accent" : "bg-line-2")} />
          <span className={cx(i === idx ? "inline" : "hidden xl:inline")}>{s.label}</span>
        </button>
      ))}
    </div>
  );
}
