"use client";
/** Conversion SVG → PNG côté navigateur (exports, dossier technique, référence pour le rendu IA). */

export async function svgToPngBlob(svg: string, width = 1320, background = "#ffffff"): Promise<Blob> {
  const m = svg.match(/viewBox="([-\d.]+) ([-\d.]+) ([\d.]+) ([\d.]+)"/);
  const ratio = m ? Number(m[4]) / Number(m[3]) : 520 / 440;
  const height = Math.round(width * ratio);
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const img = new Image();
    img.decoding = "async";
    await new Promise<void>((res, rej) => {
      img.onload = () => res();
      img.onerror = () => rej(new Error("Rendu SVG impossible"));
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d")!;
    if (background) {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.drawImage(img, 0, 0, width, height);
    return await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("Export PNG impossible"))), "image/png"));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function svgToPngDataUrl(svg: string, width = 1320, background = "#ffffff"): Promise<string> {
  return blobToDataUrl(await svgToPngBlob(svg, width, background));
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = () => rej(r.error);
    r.readAsDataURL(blob);
  });
}

/** Charge des images distantes (URL signées) en data: URL pour qu'elles survivent à l'export. */
export async function toDataUrls(map: Record<string, string>): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  await Promise.all(
    Object.entries(map).map(async ([k, url]) => {
      try {
        const r = await fetch(url);
        if (r.ok) out[k] = await blobToDataUrl(await r.blob());
      } catch {
        /* image ignorée */
      }
    }),
  );
  return out;
}

export function download(blob: Blob, filename: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function slugify(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "projet";
}
