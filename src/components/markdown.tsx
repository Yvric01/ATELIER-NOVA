import { Fragment, type ReactNode } from "react";

/** Rendu Markdown minimal et sûr (paragraphes, listes, gras, italique) — pas de HTML brut. */
function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let last = 0, m: RegExpExecArray | null, i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const t = m[0];
    if (t.startsWith("**")) out.push(<strong key={i++} className="font-semibold text-fg">{t.slice(2, -2)}</strong>);
    else if (t.startsWith("`")) out.push(<code key={i++} className="rounded bg-panel-3 px-1 font-mono text-[0.9em]">{t.slice(1, -1)}</code>);
    else out.push(<em key={i++}>{t.slice(1, -1)}</em>);
    last = m.index + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ text, className }: { text: string; className?: string }) {
  const blocks = text.replace(/\r/g, "").split(/\n{2,}/);
  return (
    <div className={className}>
      {blocks.map((b, bi) => {
        const lines = b.split("\n");
        if (lines.every((l) => /^\s*([-*•]|\d+[.)])\s+/.test(l))) {
          const ordered = /^\s*\d/.test(lines[0]);
          const items = lines.map((l, li) => <li key={li}>{inline(l.replace(/^\s*([-*•]|\d+[.)])\s+/, ""))}</li>);
          return ordered ? <ol key={bi} className="my-2 list-decimal space-y-1 pl-5">{items}</ol> : <ul key={bi} className="my-2 list-disc space-y-1 pl-5">{items}</ul>;
        }
        const h = b.match(/^#{1,4}\s+(.*)$/);
        if (h && lines.length === 1) return <p key={bi} className="mb-1 mt-3 font-semibold text-fg">{inline(h[1])}</p>;
        return (
          <p key={bi} className="my-2">
            {lines.map((l, li) => <Fragment key={li}>{li ? <br /> : null}{inline(l.replace(/^#{1,4}\s+/, ""))}</Fragment>)}
          </p>
        );
      })}
    </div>
  );
}
