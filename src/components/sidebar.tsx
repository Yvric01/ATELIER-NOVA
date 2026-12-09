"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGrid, Layers, Library, LogOut, Settings2, Users } from "lucide-react";
import { Monogram } from "./brand";
import { cx } from "./ui";

const NAV = [
  { href: "/", label: "Projets", icon: LayoutGrid },
  { href: "/collections", label: "Collections", icon: Layers },
  { href: "/materials", label: "Matières", icon: Library },
];
const ADMIN = [
  { href: "/admin/team", label: "Équipe", icon: Users },
  { href: "/admin/settings", label: "Réglages", icon: Settings2 },
];

export function Sidebar({ email, role, name }: { email: string; role: string; name: string | null }) {
  const path = usePathname();
  const active = (href: string) => (href === "/" ? path === "/" || path.startsWith("/projects") : path.startsWith(href));
  const item = (n: (typeof NAV)[number]) => (
    <Link
      key={n.href}
      href={n.href}
      title={n.label}
      className={cx(
        "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
        active(n.href) ? "bg-panel-3 text-fg" : "text-muted hover:bg-panel-2 hover:text-fg",
      )}
    >
      <n.icon className={cx("size-[18px] shrink-0", active(n.href) ? "text-accent" : "text-dim group-hover:text-muted")} />
      <span className="hidden lg:inline">{n.label}</span>
    </Link>
  );
  return (
    <aside className="sticky top-0 flex h-screen w-16 shrink-0 flex-col border-r border-line bg-[#0c0c0e] px-2 py-4 lg:w-56 lg:px-3">
      <Link href="/" className="mb-8 flex items-center gap-2.5 px-1.5 text-accent">
        <Monogram className="size-7" />
        <span className="hidden font-display text-lg leading-none text-fg lg:inline">
          Atelier <em className="text-accent">Nova</em>
        </span>
      </Link>
      <nav className="flex flex-col gap-1">{NAV.map(item)}</nav>
      {role === "admin" ? (
        <>
          <p className="mb-2 mt-8 hidden px-3 text-[10px] uppercase tracking-[0.2em] text-dim lg:block">Administration</p>
          <div className="mt-6 flex flex-col gap-1 lg:mt-0">{ADMIN.map(item)}</div>
        </>
      ) : null}
      <div className="mt-auto border-t border-line pt-4">
        <div className="hidden px-2 lg:block">
          <p className="truncate text-sm text-fg">{name || email.split("@")[0]}</p>
          <p className="truncate text-xs text-dim">{role === "admin" ? "Administrateur" : "Collaborateur"}</p>
        </div>
        <form action="/auth/signout" method="post" className="mt-2">
          <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted hover:bg-panel-2 hover:text-fg" title="Déconnexion">
            <LogOut className="size-[18px] text-dim" />
            <span className="hidden lg:inline">Déconnexion</span>
          </button>
        </form>
      </div>
    </aside>
  );
}
