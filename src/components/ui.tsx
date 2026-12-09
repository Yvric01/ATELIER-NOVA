"use client";
/** Primitives d'interface du studio. */
import { clsx } from "clsx";
import { Loader2, X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

export const cx = clsx;

type Variant = "primary" | "secondary" | "ghost" | "danger" | "outline";
export function Button({
  variant = "secondary", size = "md", loading, className, children, icon, ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" | "lg"; loading?: boolean; icon?: ReactNode }) {
  return (
    <button
      {...rest}
      disabled={rest.disabled || loading}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-md font-medium tracking-tight transition-all duration-200 select-none",
        "disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60",
        size === "sm" && "h-8 px-3 text-[13px]",
        size === "md" && "h-9 px-4 text-sm",
        size === "lg" && "h-11 px-5 text-[15px]",
        variant === "primary" && "bg-accent text-accent-ink hover:bg-[#e2c89f] shadow-[0_0_0_1px_rgba(214,185,140,.4),0_8px_24px_-12px_rgba(214,185,140,.6)]",
        variant === "secondary" && "bg-panel-3 text-fg hover:bg-[#26262b] border border-line-2",
        variant === "outline" && "border border-line-2 text-fg hover:border-accent/60 hover:text-accent",
        variant === "ghost" && "text-muted hover:text-fg hover:bg-panel-3",
        variant === "danger" && "bg-danger/10 text-danger border border-danger/30 hover:bg-danger/20",
        className,
      )}
    >
      {loading ? <Loader2 className="size-4 animate-spin" /> : icon}
      {children}
    </button>
  );
}

export function Label({ children, hint }: { children: ReactNode; hint?: ReactNode }) {
  return (
    <span className="mb-1.5 flex items-baseline justify-between gap-2 text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
      <span>{children}</span>
      {hint ? <span className="normal-case tracking-normal text-dim">{hint}</span> : null}
    </span>
  );
}

const field =
  "w-full rounded-md border border-line-2 bg-panel-2 px-3 text-sm text-fg placeholder:text-dim transition-colors focus:border-accent/70 focus:outline-none focus:ring-1 focus:ring-accent/40";

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx(field, "h-9", props.className)} />;
}
export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cx(field, "py-2 leading-relaxed", props.className)} />;
}
export function Select({ options, className, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { options: readonly { id: string; label: string }[] }) {
  return (
    <select {...rest} className={cx(field, "h-9 appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2210%22 height=%226%22><path d=%22M0 0l5 6 5-6z%22 fill=%22%239a978e%22/></svg>')] bg-[length:10px_6px] bg-[right_12px_center] bg-no-repeat pr-8", className)}>
      {options.map((o) => (
        <option key={o.id} value={o.id}>{o.label}</option>
      ))}
    </select>
  );
}

export function Field({ label, hint, children, className }: { label: ReactNode; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cx("block", className)}>
      <Label hint={hint}>{label}</Label>
      {children}
    </label>
  );
}

export function Badge({ children, tone = "neutral", className }: { children: ReactNode; tone?: "neutral" | "accent" | "ok" | "warn" | "danger"; className?: string }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-none tracking-wide",
        tone === "neutral" && "border-line-2 bg-panel-3 text-muted",
        tone === "accent" && "border-accent/40 bg-accent/10 text-accent",
        tone === "ok" && "border-ok/40 bg-ok/10 text-ok",
        tone === "warn" && "border-warn/40 bg-warn/10 text-warn",
        tone === "danger" && "border-danger/40 bg-danger/10 text-danger",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("rounded-xl border border-line bg-panel", className)}>{children}</div>;
}

export function SectionTitle({ eyebrow, title, children }: { eyebrow?: string; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow ? <p className="mb-1 text-[11px] font-medium uppercase tracking-[0.2em] text-accent">{eyebrow}</p> : null}
        <h1 className="font-display text-4xl leading-none tracking-tight text-fg md:text-5xl">{title}</h1>
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className={cx(
        "m-auto max-h-[90vh] w-[calc(100%-2rem)] overflow-hidden rounded-2xl border border-line-2 bg-panel p-0 text-fg shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm",
        wide ? "max-w-5xl" : "max-w-lg",
      )}
    >
      {open ? (
        <div className="flex max-h-[90vh] flex-col">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className="font-display text-2xl">{title}</h2>
            <button onClick={onClose} className="rounded-md p-1 text-muted hover:bg-panel-3 hover:text-fg" aria-label="Fermer">
              <X className="size-4" />
            </button>
          </div>
          <div className="overflow-y-auto p-5">{children}</div>
        </div>
      ) : null}
    </dialog>
  );
}

export function Empty({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line-2 px-6 py-14 text-center">
      {icon ? <div className="mb-3 text-dim">{icon}</div> : null}
      <p className="font-display text-2xl text-fg">{title}</p>
      {children ? <div className="mt-2 max-w-md text-sm text-muted">{children}</div> : null}
    </div>
  );
}

/** Indicateur d'attente IA avec chronomètre (les générations prennent du temps). */
export function Working({ label, hint }: { label: string; hint?: string }) {
  const [s, setS] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setS((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="flex items-center gap-3 rounded-lg border border-accent/30 bg-accent/5 px-4 py-3 text-sm">
      <span className="relative flex size-2.5">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent opacity-60" />
        <span className="relative inline-flex size-2.5 rounded-full bg-accent" />
      </span>
      <span className="text-fg">{label}</span>
      <span className="font-mono text-xs text-muted">{s}s</span>
      {hint ? <span className="text-xs text-dim">— {hint}</span> : null}
    </div>
  );
}

// ----------------------------------------------------------------------------- notifications
type Toast = { id: number; text: string; tone: "ok" | "danger" | "neutral" };
const ToastCtx = createContext<(text: string, tone?: Toast["tone"]) => void>(() => {});
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((text: string, tone: Toast["tone"] = "neutral") => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, text, tone }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 5200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex flex-col gap-2">
        {items.map((t) => (
          <div
            key={t.id}
            className={cx(
              "fade-up pointer-events-auto max-w-sm rounded-lg border px-4 py-3 text-sm shadow-xl backdrop-blur",
              t.tone === "ok" && "border-ok/40 bg-[#132018]/95 text-ok",
              t.tone === "danger" && "border-danger/40 bg-[#231412]/95 text-danger",
              t.tone === "neutral" && "border-line-2 bg-panel-2/95 text-fg",
            )}
          >
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

/** Appel JSON vers les routes API avec message d'erreur lisible. */
export async function api<T = unknown>(url: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const res = await fetch(url, {
    method: init?.method ?? (init?.body ? "POST" : "GET"),
    headers: init?.body ? { "content-type": "application/json" } : undefined,
    body: init?.body ? JSON.stringify(init.body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((json as { error?: string }).error ?? `Erreur ${res.status}`);
  return json as T;
}

export function Swatch({ color, size = 18, className, title }: { color: string; size?: number; className?: string; title?: string }) {
  return <span title={title ?? color} className={cx("inline-block shrink-0 rounded-full ring-1 ring-white/15", className)} style={{ background: color, width: size, height: size }} />;
}
