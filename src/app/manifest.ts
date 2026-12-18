import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return { name: "HanziLab - Learn Chinese Smarter", short_name: "HanziLab", description: "Interactive HSK 3.0 Chinese lessons, vocabulary, dialogues and practice.", start_url: "/student", display: "standalone", background_color: "#F4F9FF", theme_color: "#438FE8", icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }] };
}
