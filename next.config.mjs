const headers = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];
/** @type {import('next').NextConfig} */
export default {
  poweredByHeader: false,
  // Browser keeps pages it has already fetched, so going back or re-opening a sidebar page is instant.
  experimental: { staleTimes: { dynamic: 30, static: 180 } },
  async headers() { return [{ source: "/(.*)", headers }]; },
};
