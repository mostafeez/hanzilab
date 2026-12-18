/** Small in-memory limiter. On serverless hosts each instance has its own counters, so treat it as a speed bump;
 *  use an edge or database-backed limiter (e.g. Upstash, Supabase) for strict limits. */
const hits = new Map<string, number[]>();
export function rateLimit(key: string, max = 8, windowMs = 60_000) {
  const now = Date.now(); const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  list.push(now); hits.set(key, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  return list.length <= max;
}
