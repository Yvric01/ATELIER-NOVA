"use client";
import { memo, useMemo } from "react";
import type { DesignSpec } from "@/lib/design/spec";
import { renderSpecSvg, type RenderOptions, type View } from "@/lib/design/renderer";
import { cx } from "./ui";

/** Affiche un dessin à plat (SVG généré à partir de la spec). */
export const Flat = memo(function Flat({
  spec, view = "front", className, idPrefix, opts,
}: { spec: DesignSpec; view?: View; className?: string; idPrefix: string; opts?: RenderOptions }) {
  const svg = useMemo(() => renderSpecSvg(spec, view, { idPrefix, ...opts }), [spec, view, idPrefix, opts]);
  return <div className={cx("nv-flat", className)} dangerouslySetInnerHTML={{ __html: svg }} />;
});
