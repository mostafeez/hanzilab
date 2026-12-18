/** Orders texts the way the textbook does: by the number in the title ("课文 3 Text 3"), otherwise conversations before readings. */
export function sortPassages<T extends { title: string | null; kind: string; sort_order?: number }>(list: T[]): T[] {
  const num = (t: string | null) => { const m = t?.match(/(?:Text|课文)\s*(\d+)/i); return m ? Number(m[1]) : null; };
  return [...list].sort((a, b) => { const x = num(a.title), y = num(b.title);
    if (x !== null && y !== null && x !== y) return x - y;
    if (a.kind !== b.kind) return a.kind === "dialogue" ? -1 : 1;
    return (a.sort_order ?? 0) - (b.sort_order ?? 0); });
}
