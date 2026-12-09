import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { loadProject } from "@/lib/project-context";
import { categoryLabel, seasonLabel, statusLabel } from "@/lib/constants";
import { ProjectTabs } from "@/components/project/tabs";
import { StatusSelect } from "@/components/project/status-select";

export default async function ProjectLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { project, editable } = await loadProject(id);
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-line bg-ink/85 backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-6 pt-4 lg:px-8">
          <Link href="/" className="flex items-center gap-1 text-xs text-muted hover:text-fg">
            <ChevronLeft className="size-3.5" /> Projets
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-display text-[28px] leading-tight text-fg">{project.name}</h1>
            <p className="text-xs text-muted">
              {categoryLabel(project.category)} · {seasonLabel(project.season)}
              {project.is_archived ? " · archivé" : ""}
              {!editable ? " · lecture seule" : ""}
            </p>
          </div>
          <StatusSelect projectId={project.id} status={project.status} editable={editable} label={statusLabel(project.status)} />
        </div>
        <ProjectTabs id={project.id} />
      </header>
      <div className="flex-1">{children}</div>
    </div>
  );
}
