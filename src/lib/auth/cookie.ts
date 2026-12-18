/** Is there a signed-in session cookie that has not expired? Works in the browser and in middleware (no network). */
export function hasValidAuthCookie(cookies: { name: string; value: string }[], nowMs = Date.now()): boolean {
  const parts = cookies.filter((c) => /^sb-.+-auth-token(\.\d+)?$/.test(c.name)).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  if (!parts.length) return false;
  try {
    let raw = parts.map((c) => c.value).join("");
    if (raw.startsWith("base64-")) raw = atob(raw.slice(7).replace(/-/g, "+").replace(/_/g, "/"));
    const s = JSON.parse(raw); return typeof s.expires_at === "number" ? s.expires_at * 1000 > nowMs : Boolean(s.access_token);
  } catch { return false; }
}
