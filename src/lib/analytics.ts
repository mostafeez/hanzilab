export function track(name: string, params: Record<string, string | number> = {}) {
  try { (window as any).gtag?.("event", name, params); } catch { /* analytics must never break the page */ }
}
