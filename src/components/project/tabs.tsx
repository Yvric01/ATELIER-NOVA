"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/components/ui";

const TABS = [
  { seg: "", label: "Studio" },
  { seg: "concepts", label: "Concepts" },
  { seg: "editor", label: "Éditeur" },
  { seg: "stylist", label: "Styliste IA" },
  { seg: "techpack", label: "Dossier technique" },
  { seg: "gallery", label: "Galerie & versions" },
  { seg: "history", label: "Historique" },
  { seg: "settings", label: "Paramètres" },
];

export function ProjectTabs({ id }: { id: string }) {
  const path = usePathname();
  const base = `/projects/${id}`;
  return (
    <nav className="mt-3 flex gap-1 overflow-x-auto px-4 lg:px-6">
      {TABS.map((t) => {
        const href = t.seg ? `${base}/${t.seg}` : base;
        const active = t.seg ? path.startsWith(href) : path === base;
        return (
          <Link
            key={t.seg}
            href={href}
            className={cx(
              "relative whitespace-nowrap px-3 pb-3 pt-1 text-[13px] transition-colors",
              active ? "text-fg" : "text-muted hover:text-fg",
            )}
          >
            {t.label}
            {active ? <span className="absolute inset-x-3 bottom-0 h-px bg-accent" /> : null}
          </Link>
        );
      })}
    </nav>
  );
}
