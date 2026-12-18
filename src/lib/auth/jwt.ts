import { createRemoteJWKSet, decodeProtectedHeader, jwtVerify, type JWTVerifyGetKey } from "jose";

let remote: JWTVerifyGetKey | null = null;
/** Verifies a Supabase access token on the server without calling Supabase (no network round trip).
 *  New projects sign with an asymmetric key (public keys are fetched once and cached); legacy projects use HS256 and need SUPABASE_JWT_SECRET.
 *  Returns null when the token cannot be verified here; callers then fall back to supabase.auth.getUser(). */
export async function verifyAccessToken(token: string, opts: { url: string; secret?: string; jwks?: JWTVerifyGetKey }): Promise<{ sub: string; email?: string } | null> {
  try {
    const issuer = `${opts.url.replace(/\/$/, "")}/auth/v1`;
    const alg = decodeProtectedHeader(token).alg;
    const key = alg === "HS256" ? (opts.secret ? new TextEncoder().encode(opts.secret) : null) : (opts.jwks ?? (remote ??= createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`))));
    if (!key) return null;
    const { payload } = await jwtVerify(token, key as never, { issuer, audience: "authenticated" });
    return typeof payload.sub === "string" ? { sub: payload.sub, email: typeof payload.email === "string" ? payload.email : undefined } : null;
  } catch { return null; }
}
