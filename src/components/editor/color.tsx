"use client";
import { Swatch, cx } from "@/components/ui";

const NEUTRALS = ["#0d0d0f", "#2b2b2e", "#4a4a50", "#8a8a8f", "#c9c6bf", "#ece9e2", "#ffffff"];
const CORE = ["#1f2a44", "#2e4466", "#3b5b4a", "#55613a", "#7a5c3e", "#a3542f", "#8c1d22", "#c8a24a", "#d9c7a7", "#b7c4cf", "#e05d2a", "#2fb3a6"];

/** Sélecteur de couleur : palette du concept, neutres, couleurs récentes, saisie libre. */
export function ColorPicker({ value, onChange, palette, recent, label }: {
  value: string; onChange: (hex: string) => void; palette: { hex: string; name: string }[]; recent: string[]; label?: string;
}) {
  const row = (title: string, colors: { hex: string; name?: string }[]) =>
    colors.length ? (
      <div>
        <p className="mb-1 text-[10px] uppercase tracking-[0.14em] text-dim">{title}</p>
        <div className="flex flex-wrap gap-1.5">
          {colors.map((c, i) => (
            <button key={c.hex + i} onClick={() => onChange(c.hex)} title={c.name ?? c.hex}
              className={cx("rounded-full p-0.5", value.toLowerCase() === c.hex.toLowerCase() ? "ring-2 ring-accent" : "ring-1 ring-transparent hover:ring-line-2")}>
              <Swatch color={c.hex} size={20} />
            </button>
          ))}
        </div>
      </div>
    ) : null;
  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-2">
        <label className="relative size-9 shrink-0 cursor-pointer overflow-hidden rounded-md ring-1 ring-line-2" title={label ?? "Couleur"}>
          <span className="absolute inset-0" style={{ background: value }} />
          <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 size-full cursor-pointer opacity-0" />
        </label>
        <input value={value} onChange={(e) => /^#[0-9a-fA-F]{6}$/.test(e.target.value) && onChange(e.target.value)}
          onBlur={(e) => (e.target.value = value)} defaultValue={value} key={value}
          className="h-9 w-28 rounded-md border border-line-2 bg-panel-2 px-2.5 font-mono text-xs uppercase focus:border-accent/60 focus:outline-none" />
      </div>
      {row("Palette du concept", palette)}
      {row("Récentes", recent.map((hex) => ({ hex })))}
      {row("Neutres", NEUTRALS.map((hex) => ({ hex })))}
      {row("Nuancier", CORE.map((hex) => ({ hex })))}
    </div>
  );
}
