const BRANDS: Record<string, { bg: string; fg?: string; text: string; sub?: string }> = {
  bkash: { bg: "linear-gradient(135deg,#E2136E,#B80E58)", text: "bKash" }, nagad: { bg: "linear-gradient(135deg,#F7A234,#E8731C)", text: "Nagad" }, rocket: { bg: "linear-gradient(135deg,#9B3BA3,#6E2A76)", text: "Rocket" },
  bank: { bg: "linear-gradient(135deg,#0F766E,#115E59)", text: "BANK", sub: "transfer" }, alipay: { bg: "linear-gradient(135deg,#2B86FF,#1260D8)", text: "Alipay" }, wechat: { bg: "linear-gradient(135deg,#17CF72,#06A650)", text: "WeChat", sub: "Pay" },
  card: { bg: "linear-gradient(135deg,#1E3A8A,#3B82F6)", text: "CARD", sub: "Visa / Mastercard" },
  paypal: { bg: "linear-gradient(135deg,#0B3D91,#001F5C)", text: "PayPal" }, generic: { bg: "linear-gradient(135deg,#64748B,#475569)", text: "PAY" },
};
/** A payment system's logo: the admin's uploaded image when there is one, otherwise a clean branded badge. */
export default function PayLogo({ brand, name, url, size = "md" }: { brand: string; name: string; url?: string | null; size?: "sm" | "md" | "lg" }) {
  const dim = size === "lg" ? "h-16 w-36 text-2xl" : size === "sm" ? "h-9 w-20 text-sm" : "h-12 w-28 text-lg";
  if (url) return <span className={`grid ${dim} place-items-center overflow-hidden rounded-xl border border-line bg-white p-1.5`}><img src={url} alt={`${name} logo`} className="max-h-full max-w-full object-contain" /></span>;
  const b = BRANDS[brand] ?? { ...BRANDS.generic, text: name.slice(0, 8) };
  return <span role="img" aria-label={`${name} logo`} className={`grid ${dim} place-items-center rounded-xl font-extrabold tracking-tight text-white shadow-sm`} style={{ background: b.bg }}><span className="text-center leading-none">{b.text}{b.sub && <span className="block text-[0.5em] font-semibold opacity-90">{b.sub}</span>}</span></span>;
}
