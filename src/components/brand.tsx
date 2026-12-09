import { clsx as cx } from "clsx";

/** Monogramme Atelier Nova : étoile à quatre branches dans un cadre. */
export function Monogram({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cx("size-8", className)} aria-hidden>
      <rect x="1" y="1" width="30" height="30" rx="7" fill="none" stroke="currentColor" strokeOpacity=".35" />
      <path d="M16 5 L18 14 L27 16 L18 18 L16 27 L14 18 L5 16 L14 14 Z" fill="currentColor" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cx("font-display text-xl leading-none tracking-tight", className)}>
      Atelier <em className="text-accent">Nova</em>
    </span>
  );
}
