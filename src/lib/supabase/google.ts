/** Asks Supabase (public settings endpoint) whether the Google provider is switched on, so we never send people to a raw error page. */
let memo: { v: boolean; at: number } | null = null;
export async function googleEnabled(): Promise<boolean> {
  if (memo && Date.now() - memo.at < 60_000) return memo.v;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY; if (!url || !key) return false;
  try { const r = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key }, cache: "no-store", signal: AbortSignal.timeout(4000) }); const j = await r.json(); memo = { v: j?.external?.google === true, at: Date.now() }; }
  catch { return memo?.v ?? true; }   // if the check itself fails, let the normal flow try
  return memo.v;
}
